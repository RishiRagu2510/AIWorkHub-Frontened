import { useState, useEffect } from 'react';
import {
  useGetCandidatesQuery,
  useUploadCandidateResumeMutation,
  useCreateCandidateMutation,
  useApplyCandidateMutation,
} from '@shared/services/api/recruitment';

export default function AddApplicantModal({ open, onClose, demand, onApplied }) {
  const [mode, setMode] = useState('new'); // 'new' | 'existing'
  const [selectedCandidateId, setSelectedCandidateId] = useState('');

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [currentCompany, setCurrentCompany] = useState('');
  const [currentDesignation, setCurrentDesignation] = useState('');
  const [experienceYears, setExperienceYears] = useState('4');
  const [skillsInput, setSkillsInput] = useState('');
  const [resumeUrl, setResumeUrl] = useState('');
  const [resumeFileName, setResumeFileName] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState(null);

  const { data: existingCandidates = [] } = useGetCandidatesQuery(undefined, { skip: !open });
  const [uploadResume, { isLoading: uploading }] = useUploadCandidateResumeMutation();
  const [createCandidate, { isLoading: creating }] = useCreateCandidateMutation();
  const [applyCandidate, { isLoading: applying }] = useApplyCandidateMutation();

  useEffect(() => {
    if (open && demand) {
      setError(null);
      const defaultSkills = Array.isArray(demand.skills)
        ? demand.skills.map((s) => s.skillName || s).join(', ')
        : demand.requiredSkills || '';
      setSkillsInput(defaultSkills);
    }
  }, [open, demand]);

  if (!open || !demand) return null;

  const busy = uploading || creating || applying;

  const handleResumeChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const res = await uploadResume(file).unwrap();
      setResumeUrl(res?.resumeUrl || '');
      setResumeFileName(res?.fileName || file.name);
    } catch (err) {
      setError(err?.data?.message || err?.message || 'Resume upload failed (check MinIO storage).');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    try {
      let candidateIdToApply = selectedCandidateId ? Number(selectedCandidateId) : null;

      if (mode === 'new') {
        if (!firstName.trim() || !lastName.trim() || !email.trim()) {
          setError('First name, last name, and email are required.');
          return;
        }
        const created = await createCandidate({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email: email.trim(),
          phone: phone.trim() || null,
          resumeUrl: resumeUrl || null,
          currentCompany: currentCompany.trim() || null,
          currentDesignation: currentDesignation.trim() || null,
          totalExperienceYears: Number(experienceYears) || 0,
          extractedSkills: skillsInput.trim() || null,
        }).unwrap();
        candidateIdToApply = created.id;
      } else if (!candidateIdToApply) {
        setError('Please select an existing candidate.');
        return;
      }

      const appRes = await applyCandidate({
        candidateId: candidateIdToApply,
        demandId: Number(demand.rawId || demand.id),
        notes: notes.trim() || 'Submitted via External Careers Intake',
      }).unwrap();

      setFirstName('');
      setLastName('');
      setEmail('');
      setPhone('');
      setCurrentCompany('');
      setCurrentDesignation('');
      setResumeUrl('');
      setResumeFileName('');
      setNotes('');
      setSelectedCandidateId('');

      if (onApplied) onApplied(appRes);
      onClose();
    } catch (err) {
      setError(err?.data?.message || err?.data?.title || err?.message || 'Failed to add external applicant.');
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.65)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: '20px',
      }}
    >
      <div
        style={{
          background: '#ffffff',
          borderRadius: '16px',
          width: '100%',
          maxWidth: '640px',
          maxHeight: '90vh',
          overflowY: 'auto',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          padding: '24px 28px',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <span style={{ fontSize: '11px', fontWeight: 700, color: '#ea580c', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              External Careers Intake · Pipeline Entry
            </span>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0f172a', margin: '2px 0 0' }}>
              Add External Applicant
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: '#64748b' }}>
              Requisition D-{demand.rawId || demand.id}: <strong>{demand.title || demand.jobTitle}</strong>
              {demand.projectLabel ? ` · ${demand.projectLabel}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              fontSize: '1.5rem',
              color: '#94a3b8',
              cursor: 'pointer',
              lineHeight: 1,
            }}
          >
            ×
          </button>
        </div>

        {/* Single New Candidate Profile mode */}

        {error && (
          <div
            style={{
              padding: '10px 14px',
              backgroundColor: '#fef2f2',
              border: '1px solid #fecaca',
              borderRadius: '8px',
              color: '#b91c1c',
              fontSize: '0.85rem',
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {mode === 'existing' ? (
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                Select Candidate *
              </label>
              <select
                value={selectedCandidateId}
                onChange={(e) => setSelectedCandidateId(e.target.value)}
                required
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  fontSize: '0.9rem',
                  background: '#ffffff',
                }}
              >
                <option value="">Choose candidate from talent pool…</option>
                {existingCandidates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.firstName} {c.lastName} ({c.email}) · {c.currentDesignation || 'Engineer'} · {c.totalExperienceYears} yrs
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <>
              {/* Resume upload */}
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: '10px',
                  border: '1.5px dashed #cbd5e1',
                  background: '#f8fafc',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                }}
              >
                <div>
                  <div style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>
                    Resume / CV (PDF or DOCX · optional)
                  </div>
                  <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
                    {uploading
                      ? 'Uploading to MinIO object store…'
                      : resumeFileName
                      ? `✓ Uploaded: ${resumeFileName}`
                      : 'Stored securely in recruitment-resumes bucket'}
                  </div>
                </div>
                <label
                  style={{
                    padding: '6px 12px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    color: '#0f172a',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {uploading ? 'Uploading…' : 'Choose File'}
                  <input type="file" accept=".pdf,.doc,.docx" onChange={handleResumeChange} style={{ display: 'none' }} />
                </label>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#334155', marginBottom: '5px' }}>
                    First Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="e.g. Meera"
                    style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '0.88rem', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#334155', marginBottom: '5px' }}>
                    Last Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="e.g. Iyer"
                    style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '0.88rem', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#334155', marginBottom: '5px' }}>
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="meera.iyer@external.com"
                    style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '0.88rem', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#334155', marginBottom: '5px' }}>
                    Phone
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 00001"
                    style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '0.88rem', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 110px', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#334155', marginBottom: '5px' }}>
                    Current Company
                  </label>
                  <input
                    type="text"
                    value={currentCompany}
                    onChange={(e) => setCurrentCompany(e.target.value)}
                    placeholder="e.g. Razorpay"
                    style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '0.88rem', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#334155', marginBottom: '5px' }}>
                    Current Designation
                  </label>
                  <input
                    type="text"
                    value={currentDesignation}
                    onChange={(e) => setCurrentDesignation(e.target.value)}
                    placeholder="e.g. Senior .NET Engineer"
                    style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '0.88rem', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#334155', marginBottom: '5px' }}>
                    Exp (yrs)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="50"
                    step="0.5"
                    value={experienceYears}
                    onChange={(e) => setExperienceYears(e.target.value)}
                    style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '0.88rem', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#334155', marginBottom: '5px' }}>
                  Candidate Skills (comma separated)
                </label>
                <input
                  type="text"
                  value={skillsInput}
                  onChange={(e) => setSkillsInput(e.target.value)}
                  placeholder="e.g. C#, .NET 8, React, PostgreSQL"
                  style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '0.88rem', boxSizing: 'border-box' }}
                />
              </div>
            </>
          )}

          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#334155', marginBottom: '5px' }}>
              Source / Recruiter Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Sourced via LinkedIn / Careers portal application"
              style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '0.88rem', fontFamily: 'inherit', boxSizing: 'border-box' }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              style={{
                padding: '9px 18px',
                background: '#f8fafc',
                border: '1px solid #cbd5e1',
                borderRadius: '8px',
                fontSize: '0.88rem',
                fontWeight: 600,
                color: '#475569',
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              style={{
                padding: '9px 20px',
                background: '#ea580c',
                border: 'none',
                borderRadius: '8px',
                fontSize: '0.88rem',
                fontWeight: 600,
                color: '#ffffff',
                cursor: busy ? 'not-allowed' : 'pointer',
              }}
            >
              {busy ? 'Submitting Intake…' : 'Submit to External Pipeline →'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
