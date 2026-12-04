import { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router';
import Link from '@shared/components/PortalLink';
import { Icon } from '@shared/components/Icon';
import { useAuth } from '@shared/features/auth/context';
import { getTalentDemandCapabilities } from '@shared/features/auth/talentDemandRoles';
import {
  useGetCandidatesQuery,
  useGetDemandsQuery,
  useGetAllApplicationsQuery,
  useAdvanceApplicationStageMutation,
} from '@shared/services/api/recruitment';
import ScheduleInterviewModal from '../components/ScheduleInterviewModal';
import AddApplicantModal from '../components/AddApplicantModal';
import CandidateDetailsDrawer from '../components/CandidateDetailsDrawer';
import '../talentdemand.scss';

const STAGE_LABELS = {
  Applied: 'Applied',
  Screening: 'Screening',
  TechnicalInterview: 'Tech Interview',
  ManagerialInterview: 'Managerial',
  Offer: 'Offer Released',
  Hired: 'Hired',
  Rejected: 'Rejected',
};

const NEXT_STAGE = {
  Applied: 'Screening',
  Screening: 'TechnicalInterview',
  TechnicalInterview: 'ManagerialInterview',
  ManagerialInterview: 'Offer',
  Offer: 'Hired',
};

export default function HiringPipeline() {
  const { session, can } = useAuth();
  const capabilities = useMemo(() => getTalentDemandCapabilities(session, can), [session, can]);

  const [searchParams] = useSearchParams();
  const initialDemandId = searchParams.get('demandId') || 'All';

  const [activeStep, setActiveStep] = useState('All');
  const [selectedDemandId, setSelectedDemandId] = useState(initialDemandId);
  const [candidateActionMessage, setCandidateActionMessage] = useState(null);
  const [candidateErrorMessage, setCandidateErrorMessage] = useState(null);
  const [schedulingCandidate, setSchedulingCandidate] = useState(null);
  const [detailApplicationId, setDetailApplicationId] = useState(null);
  const [intakeOpen, setIntakeOpen] = useState(false);

  useEffect(() => {
    const paramId = searchParams.get('demandId');
    if (paramId) setSelectedDemandId(paramId);
  }, [searchParams]);

  const { data: candidates, isLoading: candidatesLoading } = useGetCandidatesQuery();
  const { data: demands, isLoading: demandsLoading } = useGetDemandsQuery();
  const externalDemands = useMemo(
    () => (Array.isArray(demands) ? demands.filter((d) => d.status === 'OpenExternal') : []),
    [demands]
  );
  const demandIds = useMemo(
    () => externalDemands.map((d) => d.id),
    [externalDemands]
  );
  const selectedExternalDemand = useMemo(() => {
    if (selectedDemandId !== 'All') {
      return externalDemands.find((d) => String(d.id) === String(selectedDemandId)) || null;
    }
    return externalDemands.length === 1 ? externalDemands[0] : null;
  }, [externalDemands, selectedDemandId]);
  const modalDemand = useMemo(() => {
    if (!selectedExternalDemand) return null;
    const skills = (selectedExternalDemand.skills || []).map((s) => s.skillName || s).filter(Boolean);
    return {
      rawId: selectedExternalDemand.id,
      id: `D-${selectedExternalDemand.id}`,
      title: selectedExternalDemand.title,
      jobTitle: selectedExternalDemand.title,
      projectLabel: selectedExternalDemand.projectId ? `Project #${selectedExternalDemand.projectId}` : '',
      skills,
      requiredSkills: skills,
    };
  }, [selectedExternalDemand]);
  const {
    data: applications = [],
    isLoading: applicationsLoading,
    refetch: refetchApplications,
  } = useGetAllApplicationsQuery(demandIds, { skip: demandIds.length === 0 });
  const [advanceStage, { isLoading: advancing }] = useAdvanceApplicationStageMutation();

  const candidateList = useMemo(() => {
    if (!Array.isArray(applications) || applications.length === 0) return [];
    const candidateById = new Map(
      (Array.isArray(candidates) ? candidates : []).map((c) => [c.id, c])
    );
    const demandById = new Map(
      (Array.isArray(demands) ? demands : []).map((d) => [d.id, d])
    );

    return applications.map((app) => {
      const c = candidateById.get(app.candidateId);
      const demand = demandById.get(app.demandId);
      const skills = (c?.extractedSkills || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const stage = app.stage || 'Applied';
      const name = c
        ? `${c.firstName || ''} ${c.lastName || ''}`.trim()
        : app.candidateName || `Candidate #${app.candidateId}`;

      return {
        id: app.id,
        applicationId: app.id,
        candidateId: app.candidateId,
        name,
        email: c?.email || app.candidateEmail || '',
        phone: c?.phone || '',
        role: c?.currentDesignation || '',
        company: c?.currentCompany || '',
        experience:
          c?.totalExperienceYears != null ? `${c.totalExperienceYears} yrs exp` : '',
        skills,
        stage,
        stageDisplay: STAGE_LABELS[stage] || stage,
        statusColor:
          stage === 'Offer' || stage === 'Hired'
            ? 'success'
            : stage === 'Rejected'
            ? 'danger'
            : stage === 'Screening' || stage === 'Applied'
            ? 'warning'
            : 'info',
        demandId: app.demandId,
        demandTitle: demand?.title || `D-${app.demandId}`,
        notes: app.notes || '',
        rejectionReason: app.rejectionReason || '',
      };
    });
  }, [applications, candidates, demands]);

  const detailCandidate = useMemo(
    () => candidateList.find((c) => c.applicationId === detailApplicationId) || null,
    [candidateList, detailApplicationId]
  );

  const steps = useMemo(() => {
    const countOf = (stage) => candidateList.filter((c) => c.stage === stage).length;
    return [
      { id: 'All', label: 'All Applications', count: candidateList.length },
      { id: 'Applied', label: 'Applied', count: countOf('Applied') },
      { id: 'Screening', label: 'Screening', count: countOf('Screening') },
      { id: 'TechnicalInterview', label: 'Tech Interview', count: countOf('TechnicalInterview') },
      { id: 'ManagerialInterview', label: 'Managerial', count: countOf('ManagerialInterview') },
      { id: 'Offer', label: 'Offer', count: countOf('Offer') },
      { id: 'Hired', label: 'Hired', count: countOf('Hired') },
      { id: 'Rejected', label: 'Rejected', count: countOf('Rejected') },
    ];
  }, [candidateList]);

  const filteredCandidates = useMemo(() => {
    return candidateList.filter((c) => {
      const matchStep = activeStep === 'All' || c.stage === activeStep;
      const matchDemand =
        selectedDemandId === 'All' || String(c.demandId) === String(selectedDemandId);
      return matchStep && matchDemand;
    });
  }, [candidateList, activeStep, selectedDemandId]);

  const handleAdvance = async (cand) => {
    const nextStage = NEXT_STAGE[cand.stage];
    if (!nextStage) return;
    setCandidateErrorMessage(null);
    try {
      await advanceStage({
        id: cand.applicationId,
        nextStage,
        notes: `Advanced to ${STAGE_LABELS[nextStage] || nextStage}`,
      }).unwrap();
      setCandidateActionMessage(
        `${cand.name} promoted to ${STAGE_LABELS[nextStage] || nextStage}.`
      );
      setTimeout(() => setCandidateActionMessage(null), 3500);
      refetchApplications();
    } catch (err) {
      setCandidateErrorMessage(
        err?.data?.message || err?.message || 'Failed to advance application stage.'
      );
    }
  };

  const isLoading = candidatesLoading || demandsLoading || applicationsLoading;

  return (
    <div className="talentdemand-container">
      {/* Header */}
      <div className="tg-page-header">
        <div className="tg-title-group">
          <span className="tg-badge-tag">External Hiring & Interview Pipeline</span>
          <h1>External Hiring Pipeline</h1>
          <p>Stage-by-stage external applicant progression & interview evaluations (internal bench hiring allocates directly)</p>
        </div>
        <div className="tg-header-actions">
          {capabilities.canViewJobs && (
            <Link to="/talent-demand/jobs" className="tg-btn-outline">
              <Icon name="folder" /> Job Postings
            </Link>
          )}
          {capabilities.canViewDemands && (
            <Link to="/talent-demand/demands" className="tg-btn-outline">
              <Icon name="folder" /> View All Demands
            </Link>
          )}
          <Link to="/talent-demand" className="tg-btn-outline">
            <Icon name="dashboard" /> {capabilities.meta.workspaceTitle}
          </Link>
          {capabilities.canAddApplicant && (
            <button
              type="button"
              className="tg-btn-primary"
              style={{ background: '#ea580c', borderColor: '#ea580c' }}
              disabled={!modalDemand}
              onClick={() => setIntakeOpen(true)}
              title={modalDemand ? 'Intake external applicant into this requisition' : 'Select a specific Open External requisition to add an applicant'}
            >
              <Icon name="plus" /> Add Applicant
            </button>
          )}
        </div>
      </div>

      {candidateErrorMessage && (
        <div
          style={{
            padding: '12px 16px',
            background: '#fef2f2',
            border: '1.5px solid #fecaca',
            borderRadius: '10px',
            color: '#b91c1c',
            fontSize: '0.9rem',
            fontWeight: 600,
            marginBottom: '16px',
          }}
        >
          ⚠️ {candidateErrorMessage}
        </div>
      )}

      {candidateActionMessage && (
        <div
          style={{
            padding: '12px 16px',
            background: '#ecfdf5',
            border: '1.5px solid #a7f3d0',
            borderRadius: '10px',
            color: '#065f46',
            fontSize: '0.9rem',
            fontWeight: 600,
            marginBottom: '16px',
          }}
        >
          ✓ {candidateActionMessage}
        </div>
      )}

      {/* Stepper Navigation */}
      <div className="tg-stepper" style={{ marginBottom: '24px' }}>
        {steps.map((st, i) => (
          <div key={st.id} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              className={`tg-step-item ${activeStep === st.id ? 'active' : ''}`}
              onClick={() => setActiveStep(st.id)}
            >
              <span>{st.label}</span>
              <span
                style={{
                  fontSize: '11px',
                  background: activeStep === st.id ? '#ea580c' : 'rgba(0,0,0,0.06)',
                  color: activeStep === st.id ? '#ffffff' : 'inherit',
                  padding: '2px 7px',
                  borderRadius: '999px',
                  fontWeight: 700,
                }}
              >
                {st.count}
              </span>
            </button>
            {i < steps.length - 1 && <span className="tg-step-arrow">→</span>}
          </div>
        ))}
      </div>

      {/* Applications List Grid */}
      <div className="tg-panel" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <div>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 700, margin: '0 0 4px', color: '#0f172a' }}>
              Active Applications ({filteredCandidates.length})
            </h2>
            <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b' }}>
              Live candidate applications synchronized from PostgreSQL
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#64748b' }}>Filter by External Requisition:</span>
            <select
              value={selectedDemandId}
              onChange={(e) => setSelectedDemandId(e.target.value)}
              style={{
                padding: '7px 12px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                fontSize: '0.85rem',
                background: '#ffffff',
                fontWeight: 500,
              }}
            >
              <option value="All">All Open External Requisitions</option>
              {externalDemands.map((d) => (
                <option key={d.id} value={d.id}>
                  D-{d.id}: {d.title}
                </option>
              ))}
            </select>
            {modalDemand && (
              <button
                type="button"
                onClick={() => setIntakeOpen(true)}
                style={{
                  padding: '7px 12px',
                  borderRadius: '8px',
                  border: '1px solid #fed7aa',
                  background: '#fff7ed',
                  color: '#c2410c',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                + Add Applicant
              </button>
            )}
          </div>
        </div>

        {isLoading ? (
          <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>Loading pipeline applications…</div>
        ) : filteredCandidates.length === 0 ? (
          <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>No applications found in this stage.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {filteredCandidates.map((cand) => {
              const nextStage = NEXT_STAGE[cand.stage];
              const subtitleParts = [
                cand.role,
                cand.company && cand.experience
                  ? `${cand.company} (${cand.experience})`
                  : cand.company || cand.experience,
                cand.demandTitle,
                cand.email,
              ].filter(Boolean);

              return (
                <div
                  key={cand.applicationId}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '16px 20px',
                    borderRadius: '12px',
                    border: '1.5px solid #e2e8f0',
                    background: '#ffffff',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                    <div
                      style={{
                        width: '42px',
                        height: '42px',
                        borderRadius: '50%',
                        background: '#ea580c',
                        color: '#ffffff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 700,
                        fontSize: '0.95rem',
                        flexShrink: 0,
                      }}
                    >
                      {cand.name.charAt(0)}
                    </div>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <button
                          type="button"
                          onClick={() => setDetailApplicationId(cand.applicationId)}
                          style={{
                            border: 'none',
                            background: 'transparent',
                            padding: 0,
                            cursor: 'pointer',
                            textAlign: 'left',
                          }}
                        >
                          <strong style={{ fontSize: '0.98rem', color: '#0f172a', textDecoration: 'underline', textDecorationColor: '#cbd5e1' }}>
                            {cand.name}
                          </strong>
                        </button>
                        <span className={`tg-status-badge ${cand.statusColor}`}>{cand.stageDisplay}</span>
                      </div>
                      <div style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '3px' }}>
                        {subtitleParts.join(' · ')}
                      </div>
                      {cand.skills.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '6px' }}>
                          {cand.skills.map((sk) => (
                            <span key={sk} className="tg-skill-badge">
                              {sk}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => setDetailApplicationId(cand.applicationId)}
                      style={{
                        padding: '7px 14px',
                        background: '#eff6ff',
                        border: '1px solid #bfdbfe',
                        borderRadius: '8px',
                        color: '#1d4ed8',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      📋 Scorecards & Offer
                    </button>
                    {capabilities.canAdvancePipeline && nextStage && (
                      <button
                        type="button"
                        disabled={advancing}
                        onClick={() => handleAdvance(cand)}
                        style={{
                          padding: '7px 14px',
                          background: '#ea580c',
                          border: 'none',
                          borderRadius: '8px',
                          color: '#ffffff',
                          fontSize: '0.82rem',
                          fontWeight: 600,
                          cursor: advancing ? 'not-allowed' : 'pointer',
                        }}
                      >
                        Advance to {STAGE_LABELS[nextStage]} →
                      </button>
                    )}
                    {capabilities.canScheduleInterview && cand.stage !== 'Rejected' && cand.stage !== 'Hired' && (
                      <button
                        type="button"
                        onClick={() => setSchedulingCandidate(cand)}
                        style={{
                          padding: '7px 14px',
                          background: '#f8fafc',
                          border: '1px solid #cbd5e1',
                          borderRadius: '8px',
                          color: '#0f172a',
                          fontSize: '0.82rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                        }}
                      >
                        <span>📅</span> Schedule Round
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ScheduleInterviewModal
        isOpen={Boolean(schedulingCandidate)}
        candidate={schedulingCandidate}
        onClose={() => setSchedulingCandidate(null)}
        onScheduled={(result) => {
          setCandidateActionMessage(
            `Interview scheduled for ${schedulingCandidate?.name} (${result.roundName}) on ${new Date(result.scheduledAt).toLocaleDateString()}!${result.meetingLink ? ` Meet: ${result.meetingLink}` : ''}`
          );
          setTimeout(() => setCandidateActionMessage(null), 5000);
        }}
      />

      <AddApplicantModal
        open={intakeOpen}
        onClose={() => setIntakeOpen(false)}
        demand={modalDemand}
        onApplied={() => {
          setCandidateActionMessage(
            `Applicant added to external pipeline for ${modalDemand?.id || 'requisition'}.`
          );
          setTimeout(() => setCandidateActionMessage(null), 4000);
          refetchApplications();
        }}
      />

      <CandidateDetailsDrawer
        key={detailCandidate?.applicationId || 'closed'}
        open={Boolean(detailCandidate)}
        candidate={detailCandidate}
        capabilities={capabilities}
        onClose={() => setDetailApplicationId(null)}
        onScheduleInterview={(c) => setSchedulingCandidate(c)}
        onChanged={(msg) => {
          setCandidateActionMessage(msg);
          setTimeout(() => setCandidateActionMessage(null), 4000);
          refetchApplications();
        }}
      />
    </div>
  );
}
