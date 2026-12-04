import { useState, useEffect, useMemo } from 'react';
import {
  useSearchBenchMutation,
  useNominateBenchCandidateMutation,
  useGetBenchNominationsByDemandQuery,
  useReviewBenchNominationMutation,
} from '@shared/services/api/recruitment';
import {
  useEmployeeQuery,
  useEmployeeReferencesQuery,
  useEmployeeSectionQuery,
} from '@shared/services/api/employees';
import { Icon } from '@shared/components/Icon';
import Link from '@shared/components/PortalLink';
import { useAuth } from '@shared/features/auth/context';
import { getTalentDemandCapabilities } from '@shared/features/auth/talentDemandRoles';

export default function BenchMatcherModal({ open, onClose, demand, initialTab = 'search', onNominated }) {
  const { session, can } = useAuth();
  const capabilities = useMemo(() => getTalentDemandCapabilities(session, can), [session, can]);
  const [searchBench, { isLoading: searching }] = useSearchBenchMutation();
  const [nominateBenchCandidate, { isLoading: nominating }] = useNominateBenchCandidateMutation();
  const [reviewBenchNomination, { isLoading: reviewing }] = useReviewBenchNominationMutation();

  const demandId = demand?.rawId;
  const {
    data: nominations = [],
    isLoading: nominationsLoading,
    refetch: refetchNominations,
  } = useGetBenchNominationsByDemandQuery(demandId, { skip: !open || !demandId });

  const [activeTab, setActiveTab] = useState(initialTab);
  const [matches, setMatches] = useState([]);
  const [minMatch, setMinMatch] = useState(50);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [previewCandidate, setPreviewCandidate] = useState(null);
  const [reviewNotes, setReviewNotes] = useState('');

  const previewEmployeeId = previewCandidate?.employeeId;
  const { data: personaProfile } = useEmployeeQuery(previewEmployeeId, {
    skip: !open || !previewEmployeeId,
  });
  const { data: employeeRefs = [] } = useEmployeeReferencesQuery(undefined, {
    skip: !open || !previewEmployeeId,
  });
  const { data: employeeSkills = [] } = useEmployeeSectionQuery(
    { id: previewEmployeeId, section: 'skills' },
    { skip: !open || !previewEmployeeId }
  );
  const { data: employeeCerts = [] } = useEmployeeSectionQuery(
    { id: previewEmployeeId, section: 'certifications' },
    { skip: !open || !previewEmployeeId }
  );
  const { data: employeeExperience = [] } = useEmployeeSectionQuery(
    { id: previewEmployeeId, section: 'experience' },
    { skip: !open || !previewEmployeeId }
  );

  const refLookup = useMemo(() => {
    const map = new Map();
    if (Array.isArray(employeeRefs)) {
      for (const r of employeeRefs) map.set(r.id, r.name);
    }
    return map;
  }, [employeeRefs]);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab || 'search');
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (open && demandId) {
      setError(null);
      setSuccessMessage(null);
      setPreviewCandidate(null);

      searchBench({ demandId, minMatchScore: minMatch, maxResults: 10 })
        .unwrap()
        .then((res) => {
          const list = Array.isArray(res) ? res : [];
          const NON_EMPLOYEE_PATTERN = /(ta\s*manager|portfolio\s*manager|recruiter|interviewer|admin)/i;
          const benchEmployees = list.filter((c) => {
            const isOnBench =
              (c.activeProjectsCount ?? 0) === 0 &&
              (!c.availabilityStatus || c.availabilityStatus === 'AVAILABLE');
            if (!isOnBench) return false;
            const identity = `${c.employeeName || ''} ${c.employeeEmail || ''} ${c.name || ''} ${c.fullName || ''} ${c.role || ''} ${c.designation || ''} ${c.email || ''}`;
            return !NON_EMPLOYEE_PATTERN.test(identity);
          });
          setMatches(benchEmployees);
        })
        .catch((err) => {
          setMatches([]);
          setError(err?.data?.message || err?.message || 'Unable to query bench pool right now.');
        });
    }
  }, [open, demandId, minMatch, searchBench]);

  if (!open || !demand) return null;

  const nominatedIds = new Set((nominations || []).map((n) => n.employeeId));
  const pendingNominations = (nominations || []).filter((n) => n.status === 'Nominated');

  const handleNominate = async (candidate) => {
    try {
      setError(null);
      setSuccessMessage(null);
      await nominateBenchCandidate({
        demandId: demand.rawId,
        employeeId: candidate.employeeId,
        employeeName: candidate.employeeName,
        employeeEmail: candidate.workEmail,
        matchScore: candidate.matchScore,
        matchedSkills: (candidate.matchedSkills || []).join(', '),
      }).unwrap();

      setSuccessMessage(
        `Nominated ${candidate.employeeName} for ${demand.title}. Review & Accept under Nominations to allocate directly (no interview needed).`
      );
      refetchNominations();
      if (onNominated) onNominated();
    } catch (err) {
      setError(err?.data?.message || err?.message || 'Failed to submit bench nomination.');
    }
  };

  const handleReview = async (nomination, accept) => {
    try {
      setError(null);
      setSuccessMessage(null);
      await reviewBenchNomination({
        id: nomination.id,
        accept,
        notes: reviewNotes.trim() || (accept ? 'Accepted for direct internal project allocation.' : 'Bench profile did not match requisition scope.'),
      }).unwrap();

      setReviewNotes('');
      setSuccessMessage(
        accept
          ? `${nomination.employeeName} allocated to ${demand.projectLabel || 'linked GridHub project'}! Demand ${demand.id} is now Filled internally (no interviews required).`
          : `Nomination for ${nomination.employeeName} rejected. The demand remains in Internal Search.`
      );
      refetchNominations();
      if (onNominated) onNominated();
    } catch (err) {
      setError(err?.data?.message || err?.message || 'Failed to review nomination.');
    }
  };

  return (
    <>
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
            maxWidth: '780px',
            maxHeight: '90vh',
            overflowY: 'auto',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            padding: '24px 28px',
            display: 'flex',
            flexDirection: 'column',
            gap: '18px',
          }}
        >
          {/* Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#2563eb', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Internal Bench Fulfillment · Direct Allocation
                </span>
                <span style={{ fontSize: '11px', background: '#dbeafe', color: '#1d4ed8', padding: '2px 8px', borderRadius: '4px', fontWeight: 600 }}>
                  {demand.status}
                </span>
              </div>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0f172a', margin: '4px 0 0' }}>
                {demand.id}: {demand.title}
              </h2>
              {demand.projectLabel && (
                <div style={{ fontSize: '0.8rem', color: '#475569', marginTop: '2px' }}>
                  Target GridHub Project: <strong>{demand.projectLabel}</strong>
                </div>
              )}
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

          {/* Policy callout */}
          <div
            style={{
              padding: '10px 14px',
              background: '#eff6ff',
              border: '1px solid #bfdbfe',
              borderRadius: '10px',
              fontSize: '0.82rem',
              color: '#1e40af',
            }}
          >
            <strong>Internal Hiring Workflow:</strong> Internal bench employees do not go through the external interview pipeline. Nominate matching employees below, then review & accept to mark the demand <strong>Filled</strong> directly.
          </div>

          {/* Tabs */}
          <div style={{ display: 'flex', gap: '8px', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px' }}>
            <button
              type="button"
              onClick={() => setActiveTab('search')}
              style={{
                padding: '7px 14px',
                borderRadius: '8px',
                border: activeTab === 'search' ? '1px solid #2563eb' : '1px solid #e2e8f0',
                background: activeTab === 'search' ? '#eff6ff' : '#ffffff',
                color: activeTab === 'search' ? '#1d4ed8' : '#475569',
                fontSize: '0.84rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              ⚡ AI Bench Search ({matches.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('nominations')}
              style={{
                padding: '7px 14px',
                borderRadius: '8px',
                border: activeTab === 'nominations' ? '1px solid #ea580c' : '1px solid #e2e8f0',
                background: activeTab === 'nominations' ? '#fff7ed' : '#ffffff',
                color: activeTab === 'nominations' ? '#c2410c' : '#475569',
                fontSize: '0.84rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              📋 Nominations Review ({nominations.length})
              {pendingNominations.length > 0 && (
                <span
                  style={{
                    marginLeft: '6px',
                    background: '#ea580c',
                    color: '#ffffff',
                    borderRadius: '999px',
                    padding: '1px 7px',
                    fontSize: '11px',
                  }}
                >
                  {pendingNominations.length} pending
                </span>
              )}
            </button>
          </div>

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
              ⚠️ {error}
            </div>
          )}

          {successMessage && (
            <div
              style={{
                padding: '10px 14px',
                backgroundColor: '#ecfdf5',
                border: '1px solid #a7f3d0',
                borderRadius: '8px',
                color: '#065f46',
                fontSize: '0.85rem',
                fontWeight: 600,
              }}
            >
              ✓ {successMessage}
            </div>
          )}

          {activeTab === 'search' ? (
            <>
              {/* Requisition Skills summary & Filter */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                <div>
                  <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#475569' }}>Target Requisition Skills:</span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '4px' }}>
                    {(demand.skills || []).map((sk) => (
                      <span key={sk} className="tg-skill-badge" style={{ background: '#f1f5f9' }}>
                        {sk}
                      </span>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 600 }}>Min Match:</span>
                  <select
                    value={minMatch}
                    onChange={(e) => setMinMatch(Number(e.target.value))}
                    style={{
                      padding: '4px 8px',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.8rem',
                      background: '#ffffff',
                    }}
                  >
                    <option value="50">50% Match</option>
                    <option value="75">75% Match</option>
                    <option value="85">85% Match</option>
                  </select>
                </div>
              </div>

              {/* Bench Candidate List */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#1e293b', margin: 0 }}>
                    Internal Employees on Bench ({matches.length})
                  </h3>
                  <span style={{ fontSize: '0.78rem', color: '#059669', fontWeight: 600 }}>
                    ● 0 active projects in GridHub & Persona
                  </span>
                </div>

                {searching ? (
                  <div style={{ padding: '30px', textAlign: 'center', color: '#64748b' }}>
                    Querying Persona directory & project allocations for unassigned employees…
                  </div>
                ) : matches.length === 0 ? (
                  <div style={{ padding: '30px', textAlign: 'center', color: '#64748b' }}>
                    No bench candidates found meeting the {minMatch}% minimum match criteria.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {matches.map((cand) => {
                      const alreadyNominated = nominatedIds.has(cand.employeeId);
                      return (
                        <div
                          key={cand.employeeId}
                          style={{
                            padding: '16px',
                            borderRadius: '12px',
                            border: '1.5px solid #e2e8f0',
                            background: '#ffffff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '16px',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px', flex: 1 }}>
                            <div
                              style={{
                                width: '44px',
                                height: '44px',
                                borderRadius: '50%',
                                background: 'linear-gradient(135deg, #ea580c 0%, #c2410c 100%)',
                                color: '#ffffff',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontWeight: 700,
                                fontSize: '1rem',
                                flexShrink: 0,
                              }}
                            >
                              {cand.employeeName.charAt(0)}
                            </div>

                            <div style={{ flex: 1 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                <strong style={{ fontSize: '0.96rem', color: '#0f172a' }}>{cand.employeeName}</strong>
                                <span
                                  style={{
                                    fontSize: '0.74rem',
                                    fontWeight: 700,
                                    padding: '2px 8px',
                                    borderRadius: '999px',
                                    background: cand.matchScore >= 90 ? '#dcfce7' : '#fef3c7',
                                    color: cand.matchScore >= 90 ? '#15803d' : '#b45309',
                                  }}
                                >
                                  {cand.matchScore}% Match
                                </span>
                                <span
                                  style={{
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                    padding: '2px 8px',
                                    borderRadius: '4px',
                                    background: '#ecfdf5',
                                    color: '#047857',
                                    border: '1px solid #a7f3d0',
                                  }}
                                >
                                  ⚡ 0 Active Projects · Bench
                                </span>
                              </div>

                              <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '3px' }}>
                                {cand.designation ? `${cand.designation} · ` : ''}
                                {cand.department ? `${cand.department} · ` : ''}
                                {cand.workEmail} · {cand.experienceYears} yrs
                              </div>

                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '8px' }}>
                                {(cand.matchedSkills || []).map((sk) => (
                                  <span key={sk} style={{ fontSize: '11px', background: '#dcfce7', color: '#166534', padding: '2px 6px', borderRadius: '4px', fontWeight: 600 }}>
                                    ✓ {sk}
                                  </span>
                                ))}
                                {(cand.missingSkills || []).map((sk) => (
                                  <span key={sk} style={{ fontSize: '11px', background: '#f1f5f9', color: '#94a3b8', padding: '2px 6px', borderRadius: '4px' }}>
                                    {sk}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flexShrink: 0 }}>
                            <button
                              type="button"
                              onClick={() => setPreviewCandidate(cand)}
                              style={{
                                padding: '7px 12px',
                                background: '#f8fafc',
                                border: '1px solid #cbd5e1',
                                borderRadius: '8px',
                                color: '#334155',
                                fontSize: '0.8rem',
                                fontWeight: 600,
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '6px',
                              }}
                            >
                              <Icon name="user" style={{ fontSize: '14px' }} /> View Profile
                            </button>

                            {(alreadyNominated || capabilities.canNominateBench) && (
                              <button
                                type="button"
                                onClick={() => (alreadyNominated ? setActiveTab('nominations') : handleNominate(cand))}
                                disabled={nominating}
                                style={{
                                  padding: '7px 14px',
                                  background: alreadyNominated ? '#ecfdf5' : '#ea580c',
                                  border: alreadyNominated ? '1px solid #a7f3d0' : 'none',
                                  borderRadius: '8px',
                                  color: alreadyNominated ? '#047857' : '#ffffff',
                                  fontSize: '0.82rem',
                                  fontWeight: 600,
                                  cursor: nominating ? 'not-allowed' : 'pointer',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {alreadyNominated ? 'Review Nomination →' : 'Nominate Bench →'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          ) : (
            /* Nominations Review Tab */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569' }}>
                  Hiring Manager Review Notes (optional)
                </label>
                <input
                  type="text"
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="e.g., Strong .NET architecture background — allocate immediately"
                  style={{
                    padding: '8px 12px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.86rem',
                  }}
                />
              </div>

              {nominationsLoading ? (
                <div style={{ padding: '30px', textAlign: 'center', color: '#64748b' }}>
                  Loading internal nominations…
                </div>
              ) : nominations.length === 0 ? (
                <div style={{ padding: '30px', textAlign: 'center', color: '#64748b', background: '#f8fafc', borderRadius: '10px' }}>
                  No internal bench nominations submitted for this demand yet. Switch to <strong>AI Bench Search</strong> to nominate a candidate.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {nominations.map((nom) => {
                    const isPending = nom.status === 'Nominated';
                    const isAccepted = nom.status === 'Accepted';
                    return (
                      <div
                        key={nom.id}
                        style={{
                          padding: '16px',
                          borderRadius: '12px',
                          border: '1.5px solid #e2e8f0',
                          background: '#ffffff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '16px',
                        }}
                      >
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: '0.96rem', color: '#0f172a' }}>{nom.employeeName}</strong>
                            <span
                              style={{
                                fontSize: '0.74rem',
                                fontWeight: 700,
                                padding: '2px 8px',
                                borderRadius: '999px',
                                background: isAccepted ? '#dcfce7' : isPending ? '#fef3c7' : '#fee2e2',
                                color: isAccepted ? '#166534' : isPending ? '#92400e' : '#991b1b',
                              }}
                            >
                              {nom.status}
                            </span>
                            <span style={{ fontSize: '0.74rem', fontWeight: 600, color: '#2563eb' }}>
                              {nom.matchScore}% Match
                            </span>
                          </div>
                          <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '3px' }}>
                            {nom.employeeEmail} · Matched: {nom.matchedSkills || 'General'}
                          </div>
                          {nom.reviewNotes && (
                            <div style={{ fontSize: '0.78rem', color: '#475569', marginTop: '6px', fontStyle: 'italic' }}>
                              Note: {nom.reviewNotes}
                            </div>
                          )}
                        </div>

                        <div style={{ display: 'flex', gap: '8px', flexShrink: 0, alignItems: 'center' }}>
                          {nom.employeeId && (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewCandidate({
                                  employeeId: nom.employeeId,
                                  employeeName: nom.employeeName,
                                  workEmail: nom.employeeEmail,
                                  matchScore: nom.matchScore,
                                  matchedSkills: (nom.matchedSkills || '')
                                    .split(',')
                                    .map((s) => s.trim())
                                    .filter(Boolean),
                                })
                              }
                              style={{
                                padding: '7px 12px',
                                background: '#f8fafc',
                                border: '1px solid #cbd5e1',
                                borderRadius: '8px',
                                color: '#334155',
                                fontSize: '0.8rem',
                                fontWeight: 600,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                              }}
                            >
                              <Icon name="user" style={{ fontSize: '14px' }} /> View Profile
                            </button>
                          )}

                          {isPending && capabilities.canReviewBenchNomination && (
                            <>
                              <button
                                type="button"
                                disabled={reviewing}
                                onClick={() => handleReview(nom, false)}
                                style={{
                                  padding: '7px 12px',
                                  borderRadius: '8px',
                                  border: '1px solid #fecaca',
                                  background: '#fef2f2',
                                  color: '#b91c1c',
                                  fontSize: '0.8rem',
                                  fontWeight: 600,
                                  cursor: reviewing ? 'not-allowed' : 'pointer',
                                }}
                              >
                                Reject
                              </button>
                              <button
                                type="button"
                                disabled={reviewing}
                                onClick={() => handleReview(nom, true)}
                                style={{
                                  padding: '7px 14px',
                                  borderRadius: '8px',
                                  border: 'none',
                                  background: '#16a34a',
                                  color: '#ffffff',
                                  fontSize: '0.8rem',
                                  fontWeight: 600,
                                  cursor: reviewing ? 'not-allowed' : 'pointer',
                                }}
                              >
                                ✓ Accept & Allocate
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '6px' }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '8px 18px',
                background: '#f8fafc',
                border: '1px solid #cbd5e1',
                borderRadius: '8px',
                fontSize: '0.88rem',
                fontWeight: 600,
                color: '#475569',
                cursor: 'pointer',
              }}
            >
              Close
            </button>
          </div>
        </div>
      </div>

      {/* Profile Detail Preview Modal */}
      {previewCandidate && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
            padding: '20px',
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '620px',
              maxHeight: '90vh',
              overflowY: 'auto',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.35)',
              padding: '28px',
              display: 'flex',
              flexDirection: 'column',
              gap: '20px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div style={{ display: 'flex', gap: '14px', alignItems: 'center' }}>
                <div
                  style={{
                    width: '54px',
                    height: '54px',
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, #ea580c 0%, #c2410c 100%)',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 700,
                    fontSize: '1.25rem',
                  }}
                >
                  {previewCandidate.employeeName.charAt(0)}
                </div>
                <div>
                  <h3 style={{ fontSize: '1.2rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>
                    {previewCandidate.employeeName}
                  </h3>
                  {(personaProfile?.designationId || personaProfile?.departmentId || previewCandidate.designation || previewCandidate.department) && (
                    <div style={{ fontSize: '0.85rem', color: '#475569', marginTop: '2px' }}>
                      {[
                        refLookup.get(personaProfile?.designationId) || previewCandidate.designation,
                        refLookup.get(personaProfile?.departmentId) || previewCandidate.department,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                  )}
                  <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '2px' }}>
                    {[
                      refLookup.get(personaProfile?.locationId) || previewCandidate.location,
                      personaProfile?.workEmail || previewCandidate.workEmail,
                      personaProfile?.employeeCode,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setPreviewCandidate(null)}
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

            <div
              style={{
                padding: '12px 16px',
                borderRadius: '10px',
                background: '#ecfdf5',
                border: '1px solid #a7f3d0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#047857', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Project Allocation in Persona & GridHub
                </div>
                <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#065f46', marginTop: '2px' }}>
                  ⚡ Available on Bench (0 Active Projects)
                </div>
                <div style={{ fontSize: '0.78rem', color: '#047857', marginTop: '2px' }}>
                  Direct internal project allocation — no interview pipeline required.
                </div>
              </div>

              <div
                style={{
                  fontSize: '1.1rem',
                  fontWeight: 800,
                  color: previewCandidate.matchScore >= 90 ? '#15803d' : '#b45309',
                  background: previewCandidate.matchScore >= 90 ? '#dcfce7' : '#fef3c7',
                  padding: '6px 12px',
                  borderRadius: '8px',
                }}
              >
                {previewCandidate.matchScore}% Match
              </div>
            </div>

            {previewCandidate.bio && (
              <div>
                <h4 style={{ fontSize: '0.85rem', fontWeight: 700, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '6px' }}>
                  Employee Summary
                </h4>
                <p style={{ fontSize: '0.88rem', color: '#475569', lineHeight: 1.5, margin: 0 }}>
                  {previewCandidate.bio}
                </p>
              </div>
            )}

            <div>
              <h4 style={{ fontSize: '0.85rem', fontWeight: 700, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '8px' }}>
                Skills & Requisition Fit
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div>
                  <span style={{ fontSize: '0.78rem', color: '#166534', fontWeight: 600 }}>Matched Requirements:</span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '4px' }}>
                    {(previewCandidate.matchedSkills || []).map((sk) => (
                      <span key={sk} style={{ fontSize: '12px', background: '#dcfce7', color: '#166534', padding: '3px 8px', borderRadius: '6px', fontWeight: 600 }}>
                        ✓ {sk}
                      </span>
                    ))}
                  </div>
                </div>

                {(previewCandidate.missingSkills || []).length > 0 && (
                  <div>
                    <span style={{ fontSize: '0.78rem', color: '#94a3b8', fontWeight: 600 }}>Skills to Ramp Up:</span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '4px' }}>
                      {previewCandidate.missingSkills.map((sk) => (
                        <span key={sk} style={{ fontSize: '12px', background: '#f1f5f9', color: '#64748b', padding: '3px 8px', borderRadius: '6px' }}>
                          {sk}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {Array.isArray(employeeSkills) && employeeSkills.length > 0 && (
              <div>
                <h4 style={{ fontSize: '0.85rem', fontWeight: 700, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '8px' }}>
                  Persona Verified Skills
                </h4>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {employeeSkills.map((sk) => (
                    <span key={sk.id} style={{ fontSize: '12px', background: '#eff6ff', color: '#1d4ed8', padding: '3px 8px', borderRadius: '6px', fontWeight: 600 }}>
                      {sk.skillName} ({sk.yearsOfExperience} yrs)
                    </span>
                  ))}
                </div>
              </div>
            )}

            {Array.isArray(employeeCerts) && employeeCerts.length > 0 && (
              <div>
                <h4 style={{ fontSize: '0.85rem', fontWeight: 700, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '8px' }}>
                  Certifications
                </h4>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {employeeCerts.map((c) => (
                    <span key={c.id} style={{ fontSize: '11px', background: '#e0f2fe', color: '#0369a1', padding: '3px 8px', borderRadius: '4px', fontWeight: 600 }}>
                      {c.name}{c.issuer ? ` · ${c.issuer}` : ''}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {Array.isArray(employeeExperience) && employeeExperience.length > 0 && (
              <div>
                <h4 style={{ fontSize: '0.85rem', fontWeight: 700, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '8px' }}>
                  Experience History
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {employeeExperience.map((exp) => (
                    <div
                      key={exp.id}
                      style={{
                        padding: '8px 12px',
                        borderRadius: '8px',
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <div>
                        <strong style={{ fontSize: '0.86rem', color: '#1e293b' }}>{exp.title}</strong>
                        <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{exp.company}</div>
                      </div>
                      <span style={{ fontSize: '0.78rem', color: '#94a3b8', fontWeight: 600 }}>
                        {exp.startDate} – {exp.endDate || 'Present'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px', paddingTop: '16px', borderTop: '1px solid #e2e8f0' }}>
              <Link
                to={`/employees/${previewCandidate.employeeId}`}
                target="_blank"
                rel="noreferrer"
                style={{
                  fontSize: '0.85rem',
                  color: '#2563eb',
                  fontWeight: 600,
                  textDecoration: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                Open in Persona Portal <Icon name="external-link" style={{ fontSize: '13px' }} />
              </Link>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setPreviewCandidate(null)}
                  style={{
                    padding: '8px 16px',
                    background: '#f8fafc',
                    border: '1px solid #cbd5e1',
                    borderRadius: '8px',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    color: '#475569',
                    cursor: 'pointer',
                  }}
                >
                  Back to List
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleNominate(previewCandidate);
                    setPreviewCandidate(null);
                  }}
                  disabled={nominating}
                  style={{
                    padding: '8px 18px',
                    background: '#ea580c',
                    border: 'none',
                    borderRadius: '8px',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    color: '#ffffff',
                    cursor: nominating ? 'not-allowed' : 'pointer',
                  }}
                >
                  Nominate for {demand.title} →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
