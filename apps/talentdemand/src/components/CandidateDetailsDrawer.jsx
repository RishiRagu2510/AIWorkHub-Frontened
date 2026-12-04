import { useState } from 'react';
import {
  useGetInterviewsByApplicationQuery,
  useSubmitScorecardMutation,
  useRejectApplicationMutation,
  useAdvanceApplicationStageMutation,
  useGetOfferByApplicationQuery,
  useCreateOfferMutation,
  useSendOfferMutation,
  useAcceptOfferMutation,
  useRejectOfferMutation,
} from '@shared/services/api/recruitment';
import { apiBase, getAccessToken } from '@shared/services/api/client';

const STAGE_STEPS = [
  { id: 'Applied', label: 'Applied' },
  { id: 'Screening', label: 'Screening' },
  { id: 'TechnicalInterview', label: 'Tech Interview' },
  { id: 'ManagerialInterview', label: 'Managerial' },
  { id: 'Offer', label: 'Offer' },
  { id: 'Hired', label: 'Hired' },
];

const NEXT_STAGE = {
  Applied: 'Screening',
  Screening: 'TechnicalInterview',
  TechnicalInterview: 'ManagerialInterview',
  ManagerialInterview: 'Offer',
  Offer: 'Hired',
};

const RATING_LABELS = {
  1: '1 - Strong No Hire',
  2: '2 - No Hire',
  3: '3 - Hold / Borderline',
  4: '4 - Hire',
  5: '5 - Strong Hire',
};

export default function CandidateDetailsDrawer({
  open,
  candidate,
  onClose,
  onScheduleInterview,
  onChanged,
  capabilities = {},
}) {
  const {
    canScheduleInterview = true,
    canAdvancePipeline = true,
    canRejectApplication = true,
    canManageOffer = true,
    canSubmitScorecard = true,
  } = capabilities;
  const [activeTab, setActiveTab] = useState('interviews'); // 'interviews' | 'offer' | 'profile'
  const [feedbackBanner, setFeedbackBanner] = useState(null);
  const [errorBanner, setErrorBanner] = useState(null);

  // Reject confirmation state
  const [rejectingOpen, setRejectingOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  // Inline scorecard editor state (keyed by interview id)
  const [editingInterviewId, setEditingInterviewId] = useState(null);
  const [scoreRating, setScoreRating] = useState(4);
  const [scorePassed, setScorePassed] = useState(true);
  const [scoreFeedback, setScoreFeedback] = useState('');

  // Offer composer state
  const [designation, setDesignation] = useState(candidate?.demandTitle || candidate?.role || '');
  const [compensation, setCompensation] = useState('1200000');
  const [currency, setCurrency] = useState('INR');
  const [joiningDate, setJoiningDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  });
  const [offerRejectOpen, setOfferRejectOpen] = useState(false);
  const [offerRejectReason, setOfferRejectReason] = useState('');

  const applicationId = candidate?.applicationId;

  const {
    data: interviews = [],
    isLoading: interviewsLoading,
    refetch: refetchInterviews,
  } = useGetInterviewsByApplicationQuery(applicationId, {
    skip: !open || !applicationId,
  });

  const {
    data: offer,
    error: offerQueryError,
    isLoading: offerLoading,
    refetch: refetchOffer,
  } = useGetOfferByApplicationQuery(applicationId, {
    skip: !open || !applicationId || !canManageOffer,
  });

  const [submitScorecard, { isLoading: submittingScore }] = useSubmitScorecardMutation();
  const [rejectApplication, { isLoading: rejectingApp }] = useRejectApplicationMutation();
  const [advanceStage, { isLoading: advancingStage }] = useAdvanceApplicationStageMutation();
  const [createOffer, { isLoading: creatingOffer }] = useCreateOfferMutation();
  const [sendOffer, { isLoading: sendingOffer }] = useSendOfferMutation();
  const [acceptOffer, { isLoading: acceptingOffer }] = useAcceptOfferMutation();
  const [rejectOffer, { isLoading: rejectingOffer }] = useRejectOfferMutation();

  if (!open || !candidate) return null;

  const currentStageIndex = STAGE_STEPS.findIndex((s) => s.id === candidate.stage);
  const nextStageId = NEXT_STAGE[candidate.stage];
  const isTerminal = candidate.stage === 'Rejected' || candidate.stage === 'Hired';
  const noOfferYet = !offer && offerQueryError?.status === 404;

  const notify = (msg) => {
    setErrorBanner(null);
    setFeedbackBanner(msg);
    if (onChanged) onChanged(msg);
  };

  const handleOpenScorecard = (interview) => {
    setEditingInterviewId(interview.id);
    setScoreRating(interview.rating || 4);
    setScorePassed(interview.passed != null ? interview.passed : true);
    setScoreFeedback(interview.feedback || '');
    setErrorBanner(null);
  };

  const handleSubmitScorecard = async (e, interviewId) => {
    e.preventDefault();
    setErrorBanner(null);
    if (!scoreFeedback.trim()) {
      setErrorBanner('Please enter interview feedback before submitting the scorecard.');
      return;
    }
    try {
      await submitScorecard({
        id: interviewId,
        feedback: scoreFeedback.trim(),
        rating: Number(scoreRating),
        passed: Boolean(scorePassed),
      }).unwrap();
      setEditingInterviewId(null);
      refetchInterviews();
      notify('Interview scorecard submitted.');
    } catch (err) {
      setErrorBanner(err?.data?.message || err?.data?.title || err?.message || 'Failed to submit scorecard.');
    }
  };

  const handleAdvance = async () => {
    if (!nextStageId) return;
    setErrorBanner(null);
    try {
      await advanceStage({
        id: applicationId,
        nextStage: nextStageId,
        notes: `Moved to ${STAGE_STEPS.find((s) => s.id === nextStageId)?.label || nextStageId}`,
      }).unwrap();
      notify(`${candidate.name} moved to ${STAGE_STEPS.find((s) => s.id === nextStageId)?.label || nextStageId}.`);
    } catch (err) {
      setErrorBanner(err?.data?.message || err?.message || 'Failed to move to next stage.');
    }
  };

  const handleRejectApplication = async (e) => {
    e.preventDefault();
    setErrorBanner(null);
    if (!rejectReason.trim()) {
      setErrorBanner('Please enter a rejection reason.');
      return;
    }
    try {
      await rejectApplication({
        id: applicationId,
        reason: rejectReason.trim(),
      }).unwrap();
      setRejectingOpen(false);
      setRejectReason('');
      notify(`${candidate.name} marked as Rejected.`);
    } catch (err) {
      setErrorBanner(err?.data?.message || err?.message || 'Failed to reject application.');
    }
  };

  const handleCreateOffer = async (e) => {
    e.preventDefault();
    setErrorBanner(null);
    if (!designation.trim() || !joiningDate) {
      setErrorBanner('Designation and joining date are required to draft an offer.');
      return;
    }
    try {
      await createOffer({
        applicationId,
        compensation: Number(compensation) || 0,
        currency: (currency || 'INR').trim().toUpperCase().slice(0, 3),
        designation: designation.trim(),
        joiningDate,
        expiryDate: null,
      }).unwrap();
      refetchOffer();
      notify(`Offer drafted for ${candidate.name}.`);
    } catch (err) {
      setErrorBanner(err?.data?.message || err?.data?.title || err?.message || 'Failed to create offer.');
    }
  };

  const handleSendOffer = async () => {
    if (!offer) return;
    setErrorBanner(null);
    try {
      await sendOffer({ id: offer.id, docuSignEnvelopeId: null }).unwrap();
      refetchOffer();
      notify('Offer sent to candidate.');
    } catch (err) {
      setErrorBanner(err?.data?.message || err?.message || 'Failed to send offer.');
    }
  };

  const handleAcceptOffer = async () => {
    if (!offer) return;
    setErrorBanner(null);
    try {
      await acceptOffer(offer.id).unwrap();
      refetchOffer();
      notify(`${candidate.name} accepted the offer — Application Hired & Demand Filled!`);
    } catch (err) {
      setErrorBanner(err?.data?.message || err?.message || 'Failed to mark offer accepted.');
    }
  };

  const handleRejectOffer = async (e) => {
    e.preventDefault();
    if (!offer || !offerRejectReason.trim()) return;
    setErrorBanner(null);
    try {
      await rejectOffer({ id: offer.id, reason: offerRejectReason.trim() }).unwrap();
      setOfferRejectOpen(false);
      setOfferRejectReason('');
      refetchOffer();
      notify('Offer marked as declined.');
    } catch (err) {
      setErrorBanner(err?.data?.message || err?.message || 'Failed to reject offer.');
    }
  };

  const handleDownloadOfferPdf = async () => {
    if (!offer) return;
    setErrorBanner(null);
    try {
      const token = getAccessToken();
      const res = await fetch(`${apiBase}/api/v1/Offers/${offer.id}/pdf`, {
        method: 'GET',
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(`Download failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `offer_${offer.id}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (err) {
      setErrorBanner(err?.message || 'Unable to download offer letter PDF.');
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.55)',
        display: 'flex',
        justifyContent: 'flex-end',
        zIndex: 9998,
      }}
      onClick={onClose}
    >
      <aside
        style={{
          width: '100%',
          maxWidth: '720px',
          height: '100%',
          background: '#ffffff',
          boxShadow: '-12px 0 40px rgba(15, 23, 42, 0.18)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '22px 24px 16px',
            borderBottom: '1px solid #e2e8f0',
            background: '#f8fafc',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '50%',
                  background: '#ea580c',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: '1.1rem',
                  flexShrink: 0,
                }}
              >
                {candidate.name.charAt(0)}
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <h2 style={{ margin: 0, fontSize: '1.2rem', color: '#0f172a' }}>{candidate.name}</h2>
                  <span className={`tg-status-badge ${candidate.statusColor}`}>{candidate.stageDisplay}</span>
                </div>
                <div style={{ fontSize: '0.84rem', color: '#64748b', marginTop: '3px' }}>
                  {[candidate.role, candidate.company, `Requisition: ${candidate.demandTitle}`].filter(Boolean).join(' · ')}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              style={{
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                borderRadius: '8px',
                width: '34px',
                height: '34px',
                cursor: 'pointer',
                fontWeight: 700,
                color: '#475569',
              }}
              aria-label="Close candidate details"
            >
              ✕
            </button>
          </div>

          {/* Stage Progress Pills */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '14px' }}>
            {STAGE_STEPS.map((st, idx) => {
              const active = candidate.stage === st.id;
              const completed = currentStageIndex > idx && candidate.stage !== 'Rejected';
              return (
                <span
                  key={st.id}
                  style={{
                    padding: '4px 10px',
                    borderRadius: '999px',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    background: active
                      ? '#ea580c'
                      : completed
                      ? '#dcfce7'
                      : '#e2e8f0',
                    color: active
                      ? '#ffffff'
                      : completed
                      ? '#166534'
                      : '#475569',
                  }}
                >
                  {completed ? '✓ ' : ''}
                  {st.label}
                </span>
              );
            })}
          </div>

          {/* Header Actions */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '14px' }}>
            {!isTerminal && (
              <>
                {canScheduleInterview && (
                  <button
                    type="button"
                    onClick={() => onScheduleInterview && onScheduleInterview(candidate)}
                    style={{
                      padding: '7px 12px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      background: '#ffffff',
                      color: '#0f172a',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    📅 Schedule Interview
                  </button>
                )}
                {canAdvancePipeline && nextStageId && (
                  <button
                    type="button"
                    disabled={advancingStage}
                    onClick={handleAdvance}
                    style={{
                      padding: '7px 12px',
                      borderRadius: '8px',
                      border: 'none',
                      background: '#ea580c',
                      color: '#ffffff',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      cursor: advancingStage ? 'not-allowed' : 'pointer',
                    }}
                  >
                    Move to {STAGE_STEPS.find((s) => s.id === nextStageId)?.label} →
                  </button>
                )}
                {canRejectApplication && (
                  <button
                    type="button"
                    onClick={() => setRejectingOpen((prev) => !prev)}
                    style={{
                      padding: '7px 12px',
                      borderRadius: '8px',
                      border: '1px solid #fecaca',
                      background: '#fef2f2',
                      color: '#b91c1c',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    ✕ Reject Applicant
                  </button>
                )}
              </>
            )}
          </div>

          {/* Inline Reject Form */}
          {rejectingOpen && (
            <form
              onSubmit={handleRejectApplication}
              style={{
                marginTop: '12px',
                padding: '12px',
                borderRadius: '10px',
                background: '#fef2f2',
                border: '1px solid #fecaca',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#991b1b' }}>
                Rejection Reason *
              </label>
              <input
                type="text"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g., Insufficient system design depth for this role"
                style={{
                  padding: '8px 10px',
                  borderRadius: '8px',
                  border: '1px solid #fca5a5',
                  fontSize: '0.85rem',
                }}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setRejectingOpen(false)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={rejectingApp}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '8px',
                    border: 'none',
                    background: '#dc2626',
                    color: '#ffffff',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {rejectingApp ? 'Rejecting…' : 'Confirm Reject'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Navigation Tabs */}
        <div
          style={{
            display: 'flex',
            gap: '6px',
            padding: '10px 24px 0',
            borderBottom: '1px solid #e2e8f0',
            background: '#ffffff',
          }}
        >
          {[
            { id: 'interviews', label: `Interviews & Scorecards (${interviews.length})` },
            ...(canManageOffer ? [{ id: 'offer', label: offer ? `Offer (${offer.status})` : 'Offer Panel' }] : []),
            { id: 'profile', label: 'Candidate Profile' },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                style={{
                  padding: '9px 14px',
                  border: 'none',
                  borderBottom: active ? '2px solid #ea580c' : '2px solid transparent',
                  background: 'transparent',
                  color: active ? '#ea580c' : '#64748b',
                  fontWeight: active ? 700 : 500,
                  fontSize: '0.86rem',
                  cursor: 'pointer',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {feedbackBanner && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: '8px',
                background: '#ecfdf5',
                border: '1px solid #a7f3d0',
                color: '#065f46',
                fontSize: '0.84rem',
                fontWeight: 600,
              }}
            >
              ✓ {feedbackBanner}
            </div>
          )}

          {errorBanner && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: '8px',
                background: '#fef2f2',
                border: '1px solid #fecaca',
                color: '#991b1b',
                fontSize: '0.84rem',
                fontWeight: 600,
              }}
            >
              {errorBanner}
            </div>
          )}

          {/* TAB 1: Interviews & Scorecards */}
          {activeTab === 'interviews' && (
            <>
              {interviewsLoading ? (
                <p style={{ color: '#64748b', fontSize: '0.9rem' }}>Loading scheduled interview rounds…</p>
              ) : interviews.length === 0 ? (
                <div
                  style={{
                    padding: '28px',
                    borderRadius: '12px',
                    border: '1px dashed #cbd5e1',
                    textAlign: 'center',
                    color: '#64748b',
                  }}
                >
                  <p style={{ margin: '0 0 12px', fontSize: '0.92rem' }}>
                    No interview rounds scheduled yet for this candidate.
                  </p>
                  {!isTerminal && canScheduleInterview && (
                    <button
                      type="button"
                      onClick={() => onScheduleInterview && onScheduleInterview(candidate)}
                      style={{
                        marginTop: '12px',
                        padding: '8px 14px',
                        borderRadius: '8px',
                        border: 'none',
                        background: '#ea580c',
                        color: '#ffffff',
                        fontWeight: 600,
                        fontSize: '0.84rem',
                        cursor: 'pointer',
                      }}
                    >
                      📅 Schedule First Round
                    </button>
                  )}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  {interviews.map((iv) => {
                    const hasScorecard = iv.rating != null || Boolean(iv.feedback);
                    const isEditing = editingInterviewId === iv.id;
                    return (
                      <div
                        key={iv.id}
                        style={{
                          padding: '16px',
                          borderRadius: '12px',
                          border: '1px solid #e2e8f0',
                          background: '#f8fafc',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                              <strong style={{ color: '#0f172a', fontSize: '0.96rem' }}>{iv.roundName}</strong>
                              {hasScorecard ? (
                                <span
                                  style={{
                                    padding: '2px 8px',
                                    borderRadius: '999px',
                                    fontSize: '0.74rem',
                                    fontWeight: 700,
                                    background: iv.passed ? '#dcfce7' : '#fee2e2',
                                    color: iv.passed ? '#166534' : '#991b1b',
                                  }}
                                >
                                  {iv.passed ? '✓ Passed' : '✕ Not Passed'} · {iv.rating}/5
                                </span>
                              ) : (
                                <span
                                  style={{
                                    padding: '2px 8px',
                                    borderRadius: '999px',
                                    fontSize: '0.74rem',
                                    fontWeight: 600,
                                    background: '#fef3c7',
                                    color: '#92400e',
                                  }}
                                >
                                  Awaiting Scorecard
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '4px' }}>
                              Scheduled: {new Date(iv.scheduledAt).toLocaleString()} · Panelist: {iv.interviewerEmail}
                            </div>
                            {iv.meetingLink && (
                              <a
                                href={iv.meetingLink}
                                target="_blank"
                                rel="noreferrer"
                                style={{ fontSize: '0.8rem', color: '#2563eb', display: 'inline-block', marginTop: '4px' }}
                              >
                                Join Meeting ↗
                              </a>
                            )}
                          </div>

                          {canSubmitScorecard && (
                            <button
                              type="button"
                              onClick={() => (isEditing ? setEditingInterviewId(null) : handleOpenScorecard(iv))}
                              style={{
                                padding: '6px 12px',
                                borderRadius: '8px',
                                border: '1px solid #cbd5e1',
                                background: '#ffffff',
                                color: '#0f172a',
                                fontSize: '0.8rem',
                                fontWeight: 600,
                                cursor: 'pointer',
                              }}
                            >
                              {isEditing ? 'Close' : hasScorecard ? 'Edit Scorecard' : '+ Add Scorecard'}
                            </button>
                          )}
                        </div>

                        {/* Read-only Scorecard Summary */}
                        {hasScorecard && !isEditing && (
                          <div
                            style={{
                              marginTop: '12px',
                              padding: '12px',
                              borderRadius: '8px',
                              background: '#ffffff',
                              border: '1px solid #e2e8f0',
                            }}
                          >
                            <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                              Rating: {RATING_LABELS[iv.rating] || `${iv.rating}/5`}
                            </div>
                            <p style={{ margin: 0, fontSize: '0.85rem', color: '#1e293b', whiteSpace: 'pre-wrap' }}>
                              {iv.feedback}
                            </p>
                          </div>
                        )}

                        {/* Scorecard Form */}
                        {isEditing && (
                          <form
                            onSubmit={(e) => handleSubmitScorecard(e, iv.id)}
                            style={{
                              marginTop: '12px',
                              padding: '14px',
                              borderRadius: '10px',
                              background: '#ffffff',
                              border: '1px solid #cbd5e1',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '10px',
                            }}
                          >
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                              <div>
                                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                                  Score Rating (1–5) *
                                </label>
                                <select
                                  value={scoreRating}
                                  onChange={(e) => setScoreRating(Number(e.target.value))}
                                  style={{
                                    width: '100%',
                                    padding: '8px',
                                    borderRadius: '8px',
                                    border: '1px solid #cbd5e1',
                                    fontSize: '0.85rem',
                                  }}
                                >
                                  {[5, 4, 3, 2, 1].map((r) => (
                                    <option key={r} value={r}>
                                      {RATING_LABELS[r]}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                                  Round Outcome *
                                </label>
                                <select
                                  value={scorePassed ? 'true' : 'false'}
                                  onChange={(e) => setScorePassed(e.target.value === 'true')}
                                  style={{
                                    width: '100%',
                                    padding: '8px',
                                    borderRadius: '8px',
                                    border: '1px solid #cbd5e1',
                                    fontSize: '0.85rem',
                                  }}
                                >
                                  <option value="true">Passed (Recommend Advancing)</option>
                                  <option value="false">Not Passed</option>
                                </select>
                              </div>
                            </div>
                            <div>
                              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                                Interviewer Feedback & Assessment *
                              </label>
                              <textarea
                                rows={3}
                                value={scoreFeedback}
                                onChange={(e) => setScoreFeedback(e.target.value)}
                                placeholder="Summarize technical evaluation, problem-solving, communication, and key strengths/gaps…"
                                style={{
                                  width: '100%',
                                  padding: '8px 10px',
                                  borderRadius: '8px',
                                  border: '1px solid #cbd5e1',
                                  fontSize: '0.85rem',
                                  resize: 'vertical',
                                }}
                              />
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                              <button
                                type="button"
                                onClick={() => setEditingInterviewId(null)}
                                style={{
                                  padding: '7px 12px',
                                  borderRadius: '8px',
                                  border: '1px solid #cbd5e1',
                                  background: '#ffffff',
                                  fontSize: '0.82rem',
                                  cursor: 'pointer',
                                }}
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                disabled={submittingScore}
                                style={{
                                  padding: '7px 14px',
                                  borderRadius: '8px',
                                  border: 'none',
                                  background: '#ea580c',
                                  color: '#ffffff',
                                  fontSize: '0.82rem',
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                }}
                              >
                                {submittingScore ? 'Saving…' : 'Submit Scorecard'}
                              </button>
                            </div>
                          </form>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* TAB 2: Offer & Allocation */}
          {activeTab === 'offer' && (
            <>
              {offerLoading ? (
                <p style={{ color: '#64748b', fontSize: '0.9rem' }}>Loading offer status…</p>
              ) : offer ? (
                <div
                  style={{
                    padding: '18px',
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    background: '#f8fafc',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                        Offer #{offer.id}
                      </span>
                      <h3 style={{ margin: '2px 0 0', color: '#0f172a' }}>{offer.designation}</h3>
                    </div>
                    <span
                      style={{
                        padding: '4px 10px',
                        borderRadius: '999px',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        background:
                          offer.status === 'Accepted'
                            ? '#dcfce7'
                            : offer.status === 'Rejected'
                            ? '#fee2e2'
                            : '#dbeafe',
                        color:
                          offer.status === 'Accepted'
                            ? '#166534'
                            : offer.status === 'Rejected'
                            ? '#991b1b'
                            : '#1e40af',
                      }}
                    >
                      {offer.status}
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', fontSize: '0.86rem' }}>
                    <div>
                      <div style={{ color: '#64748b' }}>Compensation</div>
                      <strong style={{ color: '#0f172a' }}>
                        {offer.currency} {Number(offer.compensation).toLocaleString()}
                      </strong>
                    </div>
                    <div>
                      <div style={{ color: '#64748b' }}>Joining Date</div>
                      <strong style={{ color: '#0f172a' }}>{offer.joiningDate}</strong>
                    </div>
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={handleDownloadOfferPdf}
                      style={{
                        display: 'inline-block',
                        padding: '7px 12px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        background: '#ffffff',
                        color: '#0f172a',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      📄 Download Offer Letter PDF
                    </button>
                  </div>

                  {offer.status !== 'Accepted' && offer.status !== 'Rejected' && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', paddingTop: '6px' }}>
                      {offer.status === 'Draft' && (
                        <button
                          type="button"
                          disabled={sendingOffer}
                          onClick={handleSendOffer}
                          style={{
                            padding: '8px 14px',
                            borderRadius: '8px',
                            border: 'none',
                            background: '#2563eb',
                            color: '#ffffff',
                            fontWeight: 600,
                            fontSize: '0.83rem',
                            cursor: 'pointer',
                          }}
                        >
                          {sendingOffer ? 'Sending…' : 'Send Offer to Candidate'}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={acceptingOffer}
                        onClick={handleAcceptOffer}
                        style={{
                          padding: '8px 14px',
                          borderRadius: '8px',
                          border: 'none',
                          background: '#16a34a',
                          color: '#ffffff',
                          fontWeight: 600,
                          fontSize: '0.83rem',
                          cursor: 'pointer',
                        }}
                      >
                        {acceptingOffer ? 'Finalizing…' : '✓ Accept Offer & Mark Hired'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setOfferRejectOpen((v) => !v)}
                        style={{
                          padding: '8px 14px',
                          borderRadius: '8px',
                          border: '1px solid #fecaca',
                          background: '#fef2f2',
                          color: '#b91c1c',
                          fontWeight: 600,
                          fontSize: '0.83rem',
                          cursor: 'pointer',
                        }}
                      >
                        Mark Offer Declined
                      </button>
                    </div>
                  )}

                  {offerRejectOpen && (
                    <form onSubmit={handleRejectOffer} style={{ display: 'flex', gap: '8px', marginTop: '6px' }}>
                      <input
                        type="text"
                        value={offerRejectReason}
                        onChange={(e) => setOfferRejectReason(e.target.value)}
                        placeholder="Decline reason…"
                        style={{
                          flex: 1,
                          padding: '7px 10px',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          fontSize: '0.84rem',
                        }}
                      />
                      <button
                        type="submit"
                        disabled={rejectingOffer}
                        style={{
                          padding: '7px 12px',
                          borderRadius: '8px',
                          border: 'none',
                          background: '#dc2626',
                          color: '#ffffff',
                          fontSize: '0.82rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        Save
                      </button>
                    </form>
                  )}
                </div>
              ) : noOfferYet || !offerQueryError ? (
                <form
                  onSubmit={handleCreateOffer}
                  style={{
                    padding: '18px',
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    background: '#f8fafc',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                  }}
                >
                  <div>
                    <h3 style={{ margin: 0, color: '#0f172a', fontSize: '1rem' }}>Configure Employment Offer</h3>
                    <p style={{ margin: '3px 0 0', color: '#64748b', fontSize: '0.82rem' }}>
                      Drafting an offer moves the application to Offer stage and enables PDF generation & hire completion.
                    </p>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                      Offered Designation / Role *
                    </label>
                    <input
                      type="text"
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                      required
                      style={{
                        width: '100%',
                        padding: '8px 10px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.86rem',
                      }}
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px 1fr', gap: '10px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                        Annual Compensation *
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={compensation}
                        onChange={(e) => setCompensation(e.target.value)}
                        required
                        style={{
                          width: '100%',
                          padding: '8px 10px',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          fontSize: '0.86rem',
                        }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                        Currency *
                      </label>
                      <select
                        value={currency}
                        onChange={(e) => setCurrency(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '8px',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          fontSize: '0.86rem',
                        }}
                      >
                        <option value="INR">INR</option>
                        <option value="USD">USD</option>
                        <option value="EUR">EUR</option>
                        <option value="GBP">GBP</option>
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                        Joining Date *
                      </label>
                      <input
                        type="date"
                        value={joiningDate}
                        onChange={(e) => setJoiningDate(e.target.value)}
                        required
                        style={{
                          width: '100%',
                          padding: '8px 10px',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          fontSize: '0.86rem',
                        }}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      type="submit"
                      disabled={creatingOffer || isTerminal}
                      style={{
                        padding: '8px 16px',
                        borderRadius: '8px',
                        border: 'none',
                        background: '#ea580c',
                        color: '#ffffff',
                        fontWeight: 600,
                        fontSize: '0.85rem',
                        cursor: creatingOffer || isTerminal ? 'not-allowed' : 'pointer',
                      }}
                    >
                      {creatingOffer ? 'Drafting Offer…' : 'Create Offer'}
                    </button>
                  </div>
                </form>
              ) : (
                <p style={{ color: '#b91c1c', fontSize: '0.88rem' }}>
                  Unable to load offer details right now.
                </p>
              )}
            </>
          )}

          {/* TAB 3: Profile & Application Info */}
          {activeTab === 'profile' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '0.88rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', padding: '14px', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                <div>
                  <div style={{ color: '#64748b', fontSize: '0.78rem' }}>Email</div>
                  <strong>{candidate.email || '—'}</strong>
                </div>
                <div>
                  <div style={{ color: '#64748b', fontSize: '0.78rem' }}>Phone</div>
                  <strong>{candidate.phone || '—'}</strong>
                </div>
                <div>
                  <div style={{ color: '#64748b', fontSize: '0.78rem' }}>Current Company</div>
                  <strong>{candidate.company || '—'}</strong>
                </div>
                <div>
                  <div style={{ color: '#64748b', fontSize: '0.78rem' }}>Experience</div>
                  <strong>{candidate.experience || '—'}</strong>
                </div>
              </div>

              {candidate.skills?.length > 0 && (
                <div>
                  <div style={{ fontWeight: 600, color: '#334155', marginBottom: '6px' }}>Extracted Skills</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {candidate.skills.map((s) => (
                      <span key={s} className="tg-skill-badge">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {candidate.notes && (
                <div style={{ padding: '12px', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Pipeline Notes</div>
                  <div style={{ color: '#475569' }}>{candidate.notes}</div>
                </div>
              )}

              {candidate.rejectionReason && (
                <div style={{ padding: '12px', borderRadius: '10px', background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b' }}>
                  <div style={{ fontWeight: 700, marginBottom: '4px' }}>Rejection Reason</div>
                  <div>{candidate.rejectionReason}</div>
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
