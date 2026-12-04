import { useState, useMemo, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router';
import Link from '@shared/components/PortalLink';
import { Icon } from '@shared/components/Icon';
import {
  useGetDemandsQuery,
  useGetPublishedJobsQuery,
  useGetCandidatesQuery,
  useGetAllApplicationsQuery,
  useCreateJobPostingMutation,
  usePublishJobPostingMutation,
  useOpenDemandExternalMutation,
} from '@shared/services/api/recruitment';
import { useAccountsQuery, useProjectsQuery } from '@shared/services/api/api';
import AddApplicantModal from '../components/AddApplicantModal';
import '../talentdemand.scss';

export default function JobPostings() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryDemandId = searchParams.get('demandId');

  const { data: demands = [], isLoading: demandsLoading, refetch: refetchDemands } = useGetDemandsQuery();
  const { data: publishedJobs = [], isLoading: jobsLoading, refetch: refetchJobs } = useGetPublishedJobsQuery();
  const { data: candidates = [] } = useGetCandidatesQuery();
  const publishedDemandIds = useMemo(
    () => Array.from(new Set((publishedJobs || []).map((j) => j.demandId).filter(Boolean))),
    [publishedJobs]
  );
  const { data: applications = [] } = useGetAllApplicationsQuery(publishedDemandIds, {
    skip: publishedDemandIds.length === 0,
  });
  const applicantsByDemand = useMemo(() => {
    const candMap = new Map((Array.isArray(candidates) ? candidates : []).map((c) => [c.id, c]));
    const map = new Map();
    for (const app of Array.isArray(applications) ? applications : []) {
      const c = candMap.get(app.candidateId);
      const name = c ? `${c.firstName || ''} ${c.lastName || ''}`.trim() : app.candidateName || `Candidate #${app.candidateId}`;
      const email = c?.email || app.candidateEmail || '';
      const list = map.get(Number(app.demandId)) || [];
      list.push({ id: app.id, name, email, stage: app.stage || 'Applied' });
      map.set(Number(app.demandId), list);
    }
    return map;
  }, [applications, candidates]);
  const [showComposer, setShowComposer] = useState(Boolean(queryDemandId));
  const { data: gridhubAccounts = [] } = useAccountsQuery();
  const { data: gridhubProjects = [] } = useProjectsQuery();

  const [createJobPosting, { isLoading: creatingJob }] = useCreateJobPostingMutation();
  const [publishJobPosting, { isLoading: publishingJob }] = usePublishJobPostingMutation();
  const [openDemandExternal, { isLoading: openingExternal }] = useOpenDemandExternalMutation();

  const externalDemands = useMemo(
    () => (demands || []).filter((d) => d.status === 'OpenExternal'),
    [demands]
  );

  const internalDemands = useMemo(
    () => (demands || []).filter((d) => d.status === 'InternalSearch' || d.status === 'Approved'),
    [demands]
  );

  const projectInfoById = useMemo(() => {
    const accountById = new Map();
    if (Array.isArray(gridhubAccounts)) {
      for (const a of gridhubAccounts) accountById.set(String(a.id), a.name);
    }
    const map = new Map();
    if (Array.isArray(gridhubProjects)) {
      for (const p of gridhubProjects) {
        const accountName = accountById.get(String(p.accountId)) || p.accountName || p.name || '';
        const projectName = p.projectName || p.displayName || p.key || `Project #${p.id}`;
        map.set(Number(p.id), {
          accountName,
          projectName,
          label: accountName && accountName !== projectName ? `${accountName} · ${projectName}` : projectName,
        });
      }
    }
    return map;
  }, [gridhubAccounts, gridhubProjects]);

  const [selectedDemandId, setSelectedDemandId] = useState(queryDemandId || '');
  const [jobTitle, setJobTitle] = useState('');
  const [location, setLocation] = useState('Remote');
  const [employmentType, setEmploymentType] = useState('FullTime');
  const [description, setDescription] = useState('');
  const [skills, setSkills] = useState([]);
  const [skillInput, setSkillInput] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [error, setError] = useState(null);
  const [draftedPosting, setDraftedPosting] = useState(null);
  const [intakeDemand, setIntakeDemand] = useState(null);

  useEffect(() => {
    if (queryDemandId) {
      setSelectedDemandId(String(queryDemandId));
    } else if (!selectedDemandId && externalDemands.length > 0) {
      setSelectedDemandId(String(externalDemands[0].id));
    }
  }, [queryDemandId, externalDemands, selectedDemandId]);

  const selectedDemand = useMemo(
    () => (demands || []).find((d) => String(d.id) === String(selectedDemandId)),
    [demands, selectedDemandId]
  );

  // Sync composer fields whenever selectedDemand changes
  useEffect(() => {
    if (selectedDemand) {
      setJobTitle(selectedDemand.title || '');
      setLocation(selectedDemand.location || 'Remote');
      setEmploymentType(selectedDemand.employmentType || 'FullTime');
      setDescription(selectedDemand.description || '');
      const demandSkills = (selectedDemand.skills || []).map((s) => s.skillName || s).filter(Boolean);
      setSkills(demandSkills);
      setDraftedPosting(null);
    }
  }, [selectedDemand]);

  const selectedProjectLabel = selectedDemand?.projectId
    ? projectInfoById.get(Number(selectedDemand.projectId))?.label || `Project #${selectedDemand.projectId}`
    : null;

  const handleDemandSelect = (id) => {
    setSelectedDemandId(id);
    if (id) setSearchParams({ demandId: id });
    else setSearchParams({});
  };

  const handleAddSkill = (e) => {
    if (e.key === 'Enter' || e.type === 'click') {
      if (e.preventDefault) e.preventDefault();
      const val = skillInput.trim();
      if (val && !skills.some((s) => s.toLowerCase() === val.toLowerCase())) {
        setSkills((prev) => [...prev, val]);
      }
      setSkillInput('');
    }
  };

  const handleRemoveSkill = (sk) => {
    setSkills((prev) => prev.filter((item) => item !== sk));
  };

  const handleAutoDraft = () => {
    if (!selectedDemand) return;
    const skillText = skills.length > 0 ? skills.join(', ') : 'relevant modern technologies';
    const projContext = selectedProjectLabel ? ` for our ${selectedProjectLabel} initiative` : '';
    setDescription(
      `We are looking for a ${selectedDemand.experienceLevel || 'Mid-Senior'} ${selectedDemand.title}${projContext}.\n\n` +
        `Core Responsibilities:\n` +
        `• Design, build, and maintain production systems using ${skillText}.\n` +
        `• Collaborate with engineering leads and product stakeholders in ${selectedDemand.location || 'Remote'} (${selectedDemand.employmentType || 'FullTime'}).\n` +
        `• Uphold high standards of code quality, automated testing, and reliability.\n\n` +
        `Requirements:\n` +
        `• Proven hands-on expertise across ${skillText}.\n` +
        `• Experience level: ${selectedDemand.experienceLevel || 'Mid-Senior'}.`
    );
  };

  const handleCreate = async (publishImmediately) => {
    setError(null);
    setFeedback(null);

    if (!selectedDemand || selectedDemand.status !== 'OpenExternal') {
      setError('Please select a demand in OpenExternal status to create an external job posting.');
      return;
    }

    if (!jobTitle.trim() || !description.trim()) {
      setError('Job Title and Job Description are required.');
      return;
    }

    if (skills.length === 0) {
      setError('Please add at least one required skill.');
      return;
    }

    try {
      const created = await createJobPosting({
        demandId: Number(selectedDemand.id),
        jobTitle: jobTitle.trim(),
        description: description.trim(),
        location: location.trim() || 'Remote',
        employmentType,
        requiredSkills: skills.join(', '),
      }).unwrap();

      if (publishImmediately) {
        await publishJobPosting(created.id).unwrap();
        setDraftedPosting(null);
        refetchJobs();
        navigate('/talent-demand/careers');
      } else {
        setDraftedPosting(created);
        setFeedback(`Draft job posting "${created.jobTitle}" saved. Click "Publish Draft Now" when ready.`);
      }
    } catch (err) {
      setError(err?.data?.message || err?.message || 'Failed to save job posting.');
    }
  };

  const handlePublishDraft = async () => {
    if (!draftedPosting) return;
    setError(null);
    try {
      await publishJobPosting(draftedPosting.id).unwrap();
      setDraftedPosting(null);
      refetchJobs();
      navigate('/careers');
    } catch (err) {
      setError(err?.data?.message || err?.message || 'Failed to publish draft posting.');
    }
  };

  const handleMoveToExternal = async (id) => {
    setError(null);
    try {
      await openDemandExternal(id).unwrap();
      setFeedback(`Demand D-${id} moved to OpenExternal. You can now compose and publish its external job posting below.`);
      setSelectedDemandId(String(id));
      setSearchParams({ demandId: String(id) });
      refetchDemands();
    } catch (err) {
      setError(err?.data?.message || err?.message || 'Failed to move demand to OpenExternal.');
    }
  };

  const busy = creatingJob || publishingJob || openingExternal;

  return (
    <div className="talentdemand-container">
      {/* Header */}
      <div className="tg-page-header">
        <div className="tg-title-group">
          <span className="tg-badge-tag">External Acquisition · Stitch Job Postings</span>
          <h1>Job Postings & Careers Intake</h1>
          <p>Publish external job requisitions from OpenExternal demands and intake external applicants</p>
        </div>
        <div className="tg-header-actions">
          <button
            type="button"
            className="tg-btn-primary"
            style={{ background: '#ea580c', borderColor: '#ea580c' }}
            onClick={() => setShowComposer((prev) => !prev)}
          >
            <Icon name="plus" /> {showComposer ? 'Hide New Posting Form' : 'New Job Posting'}
          </button>
          <Link to="/talent-demand/careers" className="tg-btn-outline">
            <Icon name="file" /> View Careers Page
          </Link>
          <Link to="/talent-demand/demands" className="tg-btn-outline">
            <Icon name="folder" /> Open Demands
          </Link>
          <Link to="/talent-demand/pipeline" className="tg-btn-primary">
            <Icon name="user" /> External Pipeline
          </Link>
        </div>
      </div>

      {feedback && (
        <div
          style={{
            padding: '12px 16px',
            background: '#ecfdf5',
            border: '1.5px solid #a7f3d0',
            borderRadius: '10px',
            color: '#065f46',
            fontSize: '0.88rem',
            fontWeight: 600,
            marginBottom: '16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>✓ {feedback}</span>
          {draftedPosting && (
            <button
              type="button"
              onClick={handlePublishDraft}
              disabled={busy}
              style={{
                padding: '6px 14px',
                borderRadius: '8px',
                border: 'none',
                background: '#059669',
                color: '#ffffff',
                fontSize: '0.82rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Publish Draft Now →
            </button>
          )}
        </div>
      )}

      {error && (
        <div
          style={{
            padding: '12px 16px',
            background: '#fef2f2',
            border: '1.5px solid #fecaca',
            borderRadius: '10px',
            color: '#b91c1c',
            fontSize: '0.88rem',
            fontWeight: 600,
            marginBottom: '16px',
          }}
        >
          ⚠️ {error}
        </div>
      )}

      {/* Create Job Posting Form Card (toggled via + New Job Posting or ?demandId=...) */}
      {showComposer && (
      <section className="tg-panel" style={{ padding: '24px', marginBottom: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '16px', borderBottom: '1px solid #e2e8f0', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: '#0f172a' }}>
                New Job Posting
              </h2>
              {selectedDemand && (
                <span
                  style={{
                    padding: '3px 10px',
                    borderRadius: '999px',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    background: selectedDemand.status === 'OpenExternal' ? '#eff6ff' : '#fef3c7',
                    color: selectedDemand.status === 'OpenExternal' ? '#1d4ed8' : '#92400e',
                    border: `1px solid ${selectedDemand.status === 'OpenExternal' ? '#bfdbfe' : '#fde68a'}`,
                  }}
                >
                  {selectedDemand.status === 'OpenExternal' ? 'Open External' : selectedDemand.status}
                </span>
              )}
            </div>
            <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: '#64748b' }}>
              {selectedDemand
                ? `D-${selectedDemand.id} · ${selectedDemand.title}${selectedProjectLabel ? ` · GridHub: ${selectedProjectLabel}` : ''}`
                : 'Select an OpenExternal demand to compose a public posting'}
            </p>
          </div>

          <button
            type="button"
            onClick={handleAutoDraft}
            disabled={!selectedDemand}
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              border: 'none',
              background: '#1e293b',
              color: '#ffffff',
              fontSize: '0.84rem',
              fontWeight: 600,
              cursor: selectedDemand ? 'pointer' : 'not-allowed',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <span style={{ color: '#f59e0b' }}>✨</span> Auto-Draft JD from Demand
          </button>
        </div>

        {/* Demand Selector / Escalation Helper */}
        {externalDemands.length === 0 && !demandsLoading && (
          <div
            style={{
              padding: '14px 16px',
              background: '#fffbeb',
              border: '1px solid #fde68a',
              borderRadius: '10px',
              marginBottom: '18px',
              fontSize: '0.85rem',
              color: '#92400e',
            }}
          >
            <strong>No OpenExternal demands yet.</strong> External job postings require a demand in <code>OpenExternal</code> status.
            {internalDemands.length > 0 && (
              <div style={{ marginTop: '10px', display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                <span>Escalatable Internal demands:</span>
                {internalDemands.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    disabled={busy}
                    onClick={() => handleMoveToExternal(d.id)}
                    style={{
                      padding: '5px 12px',
                      borderRadius: '8px',
                      border: '1px solid #f59e0b',
                      background: '#ffffff',
                      color: '#b45309',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Open D-{d.id} ({d.title}) Externally →
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#64748b', marginBottom: '6px' }}>
              Linked OpenExternal Demand *
            </label>
            <select
              value={selectedDemandId}
              onChange={(e) => handleDemandSelect(e.target.value)}
              style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.9rem', background: '#ffffff' }}
            >
              <option value="">Select OpenExternal requisition…</option>
              {externalDemands.map((d) => {
                const pLabel = d.projectId ? projectInfoById.get(Number(d.projectId))?.label : '';
                return (
                  <option key={d.id} value={d.id}>
                    D-{d.id}: {d.title} {pLabel ? `(${pLabel})` : ''}
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#64748b', marginBottom: '6px' }}>
              Public Job Title *
            </label>
            <input
              type="text"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="e.g. Senior .NET Full Stack Developer"
              style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.9rem', boxSizing: 'border-box' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#64748b', marginBottom: '6px' }}>
              Work Location *
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Bengaluru / Hybrid or Remote"
              style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.9rem', boxSizing: 'border-box' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#64748b', marginBottom: '6px' }}>
              Employment Type *
            </label>
            <select
              value={employmentType}
              onChange={(e) => setEmploymentType(e.target.value)}
              style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.9rem', background: '#ffffff' }}
            >
              <option value="FullTime">Full-Time</option>
              <option value="Contract">Contract</option>
              <option value="PartTime">Part-Time</option>
              <option value="Intern">Intern</option>
            </select>
          </div>
        </div>

        {/* Required Skills Chip Editor */}
        <div style={{ marginBottom: '16px' }}>
          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#64748b', marginBottom: '6px' }}>
            Required Skills *
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', background: '#ffffff', alignItems: 'center' }}>
            {skills.map((sk) => (
              <span
                key={sk}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '4px 10px',
                  borderRadius: '999px',
                  background: '#fef3c7',
                  color: '#92400e',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                }}
              >
                {sk}
                <button
                  type="button"
                  onClick={() => handleRemoveSkill(sk)}
                  style={{ background: 'none', border: 'none', color: '#92400e', fontWeight: 700, cursor: 'pointer', padding: 0 }}
                >
                  ×
                </button>
              </span>
            ))}
            <input
              type="text"
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddSkill(e)}
              placeholder="Add skill and press Enter..."
              style={{ border: 'none', outline: 'none', fontSize: '0.88rem', flex: 1, minWidth: '160px' }}
            />
            {skillInput.trim() && (
              <button
                type="button"
                onClick={handleAddSkill}
                style={{ padding: '4px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f8fafc', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer' }}
              >
                + Add
              </button>
            )}
          </div>
        </div>

        {/* Job Description */}
        <div style={{ marginBottom: '18px' }}>
          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#64748b', marginBottom: '6px' }}>
            Job Description & Role Scope *
          </label>
          <textarea
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe responsibilities, tech stack, and client/project impact..."
            style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontFamily: 'inherit', boxSizing: 'border-box' }}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', paddingTop: '14px', borderTop: '1px solid #e2e8f0' }}>
          <button
            type="button"
            disabled={busy || !selectedDemand}
            onClick={() => handleCreate(false)}
            style={{
              padding: '9px 18px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#334155',
              fontSize: '0.88rem',
              fontWeight: 600,
              cursor: busy || !selectedDemand ? 'not-allowed' : 'pointer',
            }}
          >
            Save Draft
          </button>
          <button
            type="button"
            disabled={busy || !selectedDemand}
            onClick={() => handleCreate(true)}
            style={{
              padding: '9px 20px',
              borderRadius: '8px',
              border: 'none',
              background: '#ea580c',
              color: '#ffffff',
              fontSize: '0.88rem',
              fontWeight: 600,
              cursor: busy || !selectedDemand ? 'not-allowed' : 'pointer',
            }}
          >
            {busy ? 'Publishing…' : 'Create & Publish Job →'}
          </button>
        </div>
      </section>
      )}

      {/* Published Jobs Directory & External Careers Intake */}
      <section className="tg-panel" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: '#0f172a' }}>
              Published Careers Postings ({publishedJobs.length})
            </h2>
            <p style={{ margin: '3px 0 0', fontSize: '0.84rem', color: '#64748b' }}>
              Live external openings ready for candidate intake into the External Hiring Pipeline
            </p>
          </div>
        </div>

        {jobsLoading ? (
          <div style={{ padding: '32px', textAlign: 'center', color: '#64748b' }}>Loading published job postings…</div>
        ) : publishedJobs.length === 0 ? (
          <div style={{ padding: '32px', textAlign: 'center', color: '#64748b', background: '#f8fafc', borderRadius: '10px' }}>
            No published job postings yet. Select an OpenExternal demand above and publish your first posting.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {publishedJobs.map((job) => {
              const linkedDemand = (demands || []).find((d) => Number(d.id) === Number(job.demandId));
              const projLabel = linkedDemand?.projectId
                ? projectInfoById.get(Number(linkedDemand.projectId))?.label
                : null;
              const skillTags = (job.requiredSkills || '').split(',').map((s) => s.trim()).filter(Boolean);
              const jobApplicants = applicantsByDemand.get(Number(job.demandId)) || [];

              return (
                <div
                  key={job.id}
                  style={{
                    padding: '16px 20px',
                    borderRadius: '12px',
                    border: '1.5px solid #e2e8f0',
                    background: '#ffffff',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: '280px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '1rem', color: '#0f172a' }}>{job.jobTitle}</strong>
                      <span className="tg-status-badge success">{job.status}</span>
                      <span className="tg-status-badge info">{jobApplicants.length} applied</span>
                      <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b', fontFamily: 'monospace' }}>
                        D-{job.demandId}
                      </span>
                      {projLabel && (
                        <span style={{ fontSize: '11px', fontWeight: 600, background: '#eff6ff', color: '#1d4ed8', padding: '2px 8px', borderRadius: '6px', border: '1px solid #bfdbfe' }}>
                          {projLabel}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '4px' }}>
                      {job.location} · {job.employmentType} ·{' '}
                      <a
                        href={job.publicUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: '#ea580c', fontWeight: 600, textDecoration: 'underline' }}
                      >
                        {job.publicUrl}
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(`${window.location.origin}${job.publicUrl}`);
                          setFeedback(`Copied public link for ${job.title}`);
                          setTimeout(() => setFeedback(null), 2500);
                        }}
                        style={{
                          marginLeft: '8px',
                          padding: '2px 8px',
                          fontSize: '0.72rem',
                          fontWeight: 600,
                          borderRadius: '6px',
                          border: '1px solid #cbd5e1',
                          background: '#ffffff',
                          color: '#334155',
                          cursor: 'pointer',
                        }}
                      >
                        Copy Link
                      </button>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '8px' }}>
                      {skillTags.map((sk) => (
                        <span key={sk} className="tg-skill-badge">{sk}</span>
                      ))}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <Link
                      to={`/talent-demand/pipeline?demandId=${job.demandId}`}
                      className="tg-btn-outline"
                      style={{ padding: '7px 14px', fontSize: '0.82rem' }}
                    >
                      External Pipeline →
                    </Link>
                  </div>
                  </div>

                  {jobApplicants.length > 0 && (
                    <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '10px' }}>
                      <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#475569', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                        Applicants ({jobApplicants.length})
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                        {jobApplicants.map((app) => (
                          <span
                            key={app.id}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              padding: '4px 10px',
                              borderRadius: '999px',
                              background: '#f8fafc',
                              border: '1px solid #e2e8f0',
                              fontSize: '0.8rem',
                              color: '#0f172a',
                            }}
                          >
                            <strong>{app.name}</strong>
                            {app.email && <span style={{ color: '#64748b' }}>({app.email})</span>}
                            <span className="tg-status-badge medium">{app.stage}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <AddApplicantModal
        open={Boolean(intakeDemand)}
        demand={intakeDemand}
        onClose={() => setIntakeDemand(null)}
        onApplied={(app) => {
          setFeedback(`External applicant ${app.candidateName || ''} submitted to External Pipeline (D-${app.demandId})!`);
        }}
      />
    </div>
  );
}
