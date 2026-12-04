import { useMemo, useState } from 'react';
import Link from '@shared/components/PortalLink';
import { Icon } from '@shared/components/Icon';
import { useAuth } from '@shared/features/auth/context';
import { getTalentDemandCapabilities } from '@shared/features/auth/talentDemandRoles';
import {
  useGetDemandsQuery,
  useGetCandidatesQuery,
  useGetAllApplicationsQuery,
  useGetInterviewsByApplicationsQuery,
} from '@shared/services/api/recruitment';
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

export default function InterviewerWorkspace({ subpage = false }) {
  const { session, can } = useAuth();
  const capabilities = useMemo(() => getTalentDemandCapabilities(session, can), [session, can]);
  const myEmail = (session?.user?.email || '').trim().toLowerCase();

  const [scopeFilter, setScopeFilter] = useState('All'); // 'Mine' | 'Pending' | 'Completed' | 'All'
  const [detailCandidate, setDetailCandidate] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const { data: demands = [], isLoading: demandsLoading } = useGetDemandsQuery();
  const { data: candidates = [], isLoading: candidatesLoading } = useGetCandidatesQuery();

  const externalDemandIds = useMemo(
    () => (Array.isArray(demands) ? demands.filter((d) => d.status === 'OpenExternal').map((d) => d.id) : []),
    [demands]
  );

  const {
    data: applications = [],
    isLoading: appsLoading,
    refetch: refetchApps,
  } = useGetAllApplicationsQuery(externalDemandIds, {
    skip: externalDemandIds.length === 0,
  });

  const applicationIds = useMemo(
    () => (Array.isArray(applications) ? applications.map((a) => a.id) : []),
    [applications]
  );

  const {
    data: interviews = [],
    isLoading: interviewsLoading,
    refetch: refetchInterviews,
  } = useGetInterviewsByApplicationsQuery(applicationIds, {
    skip: applicationIds.length === 0,
  });

  const enrichedInterviews = useMemo(() => {
    const candidateById = new Map((Array.isArray(candidates) ? candidates : []).map((c) => [c.id, c]));
    const demandById = new Map((Array.isArray(demands) ? demands : []).map((d) => [d.id, d]));
    const appById = new Map((Array.isArray(applications) ? applications : []).map((a) => [a.id, a]));

    return (Array.isArray(interviews) ? interviews : [])
      .map((iv) => {
        const app = appById.get(iv.applicationId);
        const c = app ? candidateById.get(app.candidateId) : null;
        const demand = app ? demandById.get(app.demandId) : null;
        const candidateName = c
          ? `${c.firstName || ''} ${c.lastName || ''}`.trim()
          : app?.candidateName || `Application #${iv.applicationId}`;
        const skills = (c?.extractedSkills || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const stage = app?.stage || 'TechnicalInterview';
        const hasScorecard = iv.rating != null || Boolean(iv.feedback);
        const isMine = myEmail && String(iv.interviewerEmail || '').trim().toLowerCase() === myEmail;

        return {
          ...iv,
          isMine,
          hasScorecard,
          candidatePayload: {
            id: app?.id || iv.applicationId,
            applicationId: iv.applicationId,
            candidateId: app?.candidateId,
            name: candidateName,
            email: c?.email || app?.candidateEmail || '',
            phone: c?.phone || '',
            role: c?.currentDesignation || '',
            company: c?.currentCompany || '',
            experience: c?.totalExperienceYears != null ? `${c.totalExperienceYears} yrs exp` : '',
            skills,
            stage,
            stageDisplay: STAGE_LABELS[stage] || stage,
            statusColor: stage === 'Offer' || stage === 'Hired' ? 'success' : stage === 'Rejected' ? 'critical' : 'info',
            demandId: app?.demandId,
            demandTitle: demand?.title || (app?.demandId ? `D-${app.demandId}` : 'Requisition'),
            notes: app?.notes || '',
          },
        };
      })
      .sort((a, b) => new Date(b.scheduledAt || 0) - new Date(a.scheduledAt || 0));
  }, [interviews, applications, candidates, demands, myEmail]);

  const myCount = useMemo(() => enrichedInterviews.filter((i) => i.isMine).length, [enrichedInterviews]);
  const pendingScorecardsCount = useMemo(() => enrichedInterviews.filter((i) => !i.hasScorecard).length, [enrichedInterviews]);
  const completedCount = useMemo(() => enrichedInterviews.filter((i) => i.hasScorecard).length, [enrichedInterviews]);

  const visibleInterviews = useMemo(() => {
    return enrichedInterviews.filter((iv) => {
      if (scopeFilter === 'Mine') return iv.isMine;
      if (scopeFilter === 'Pending') return !iv.hasScorecard;
      if (scopeFilter === 'Completed') return iv.hasScorecard;
      return true;
    });
  }, [enrichedInterviews, scopeFilter]);

  const isLoading = demandsLoading || candidatesLoading || appsLoading || interviewsLoading;

  return (
    <div className="talentdemand-container">
      <div className="tg-page-header">
        <div className="tg-title-group">
          <span className="tg-badge-tag">Interview Panel & Evaluation</span>
          <h1>{subpage ? 'Interviews & Scorecards' : 'Interviewer Workspace'}</h1>
          <p>Participate in scheduled candidate rounds, review resumes, and submit structured scorecards</p>
        </div>
        <div className="tg-header-actions">
          <button
            type="button"
            className="tg-btn-outline"
            onClick={() => {
              refetchApps();
              refetchInterviews();
            }}
          >
            ↻ Refresh Schedule
          </button>
          <Link to="/talent-demand/opportunities" className="tg-btn-outline">
            <Icon name="issues" /> Open Opportunities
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
          }}
        >
          ✓ {feedback}
        </div>
      )}

      {/* 4 KPI Summary Cards */}
      <section className="tg-kpi-grid" aria-label="Interviewer Metrics">
        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Assigned to Me</span>
            <span className="tg-kpi-icon"><Icon name="user" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">{isLoading ? '…' : myCount}</span>
            <span className="tg-kpi-subtext">{myEmail || 'Current user'}</span>
          </div>
          <div className="tg-kpi-footer">Rounds matched by panel email</div>
        </article>

        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Awaiting Scorecard</span>
            <span className="tg-kpi-icon"><Icon name="clock" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">{isLoading ? '…' : pendingScorecardsCount}</span>
            <span className="tg-kpi-subtext">Feedback needed</span>
          </div>
          <div className="tg-kpi-footer">Pending evaluation submissions</div>
        </article>

        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Submitted Evaluations</span>
            <span className="tg-kpi-icon"><Icon name="issues" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">{isLoading ? '…' : completedCount}</span>
            <span className="tg-kpi-subtext">Scorecards logged</span>
          </div>
          <div className="tg-kpi-footer">Recorded on candidate profiles</div>
        </article>

        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Active Panel Rounds</span>
            <span className="tg-kpi-icon"><Icon name="folder" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">{isLoading ? '…' : enrichedInterviews.length}</span>
            <span className="tg-kpi-subtext">Across {externalDemandIds.length} reqs</span>
          </div>
          <div className="tg-kpi-footer">Total scheduled interviews</div>
        </article>
      </section>

      {/* Filter Bar */}
      <section className="tg-filter-bar" aria-label="Filter Interview Rounds">
        <div className="tg-filter-pills">
          {[
            { id: 'All', label: `All Rounds (${enrichedInterviews.length})` },
            { id: 'Mine', label: `My Assigned (${myCount})` },
            { id: 'Pending', label: `Awaiting Scorecard (${pendingScorecardsCount})` },
            { id: 'Completed', label: `Completed (${completedCount})` },
          ].map((pill) => (
            <button
              key={pill.id}
              type="button"
              className={`tg-filter-pill ${scopeFilter === pill.id ? 'active' : ''}`}
              onClick={() => setScopeFilter(pill.id)}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </section>

      {/* Interviews List */}
      <div className="tg-panel">
        <div className="tg-panel-header">
          <div>
            <h2>Scheduled Candidate Interviews</h2>
            <p>Open any candidate card to inspect profile details and submit your interview scorecard</p>
          </div>
          <span className="tg-status-badge info">{visibleInterviews.length} shown</span>
        </div>

        {isLoading ? (
          <div style={{ padding: '36px', textAlign: 'center', color: '#64748b' }}>
            Loading interview schedule…
          </div>
        ) : visibleInterviews.length === 0 ? (
          <div style={{ padding: '36px', textAlign: 'center', color: '#64748b' }}>
            No interviews match the selected filter right now.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {visibleInterviews.map((iv) => (
              <div
                key={iv.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '12px',
                  padding: '16px 18px',
                  borderRadius: '10px',
                  border: '1px solid var(--theme-border, #e2e8f0)',
                  background: 'var(--theme-background, #f8fafc)',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: '0.98rem', color: '#0f172a' }}>
                      {iv.candidatePayload.name}
                    </strong>
                    <span className="tg-status-badge medium">{iv.roundName}</span>
                    {iv.isMine && <span className="tg-status-badge info">Assigned to You</span>}
                    {iv.hasScorecard ? (
                      <span className={`tg-status-badge ${iv.passed ? 'success' : 'critical'}`}>
                        {iv.passed ? '✓ Passed' : '✕ Not Passed'} · {iv.rating}/5
                      </span>
                    ) : (
                      <span className="tg-status-badge warning">Awaiting Scorecard</span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.82rem', color: '#64748b' }}>
                    {iv.candidatePayload.demandTitle} · Scheduled{' '}
                    {iv.scheduledAt ? new Date(iv.scheduledAt).toLocaleString() : 'TBD'} · Panelist:{' '}
                    {iv.interviewerEmail || 'Unassigned'}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {iv.meetingLink && (
                    <a
                      href={iv.meetingLink}
                      target="_blank"
                      rel="noreferrer"
                      className="tg-btn-outline"
                      style={{ textDecoration: 'none' }}
                    >
                      Join Meeting ↗
                    </a>
                  )}
                  <button
                    type="button"
                    className="tg-btn-primary"
                    onClick={() => setDetailCandidate(iv.candidatePayload)}
                  >
                    {iv.hasScorecard ? 'View / Edit Scorecard' : 'Evaluate & Submit Scorecard'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <CandidateDetailsDrawer
        key={detailCandidate?.applicationId || 'closed'}
        open={Boolean(detailCandidate)}
        candidate={detailCandidate}
        capabilities={capabilities}
        onClose={() => setDetailCandidate(null)}
        onChanged={(msg) => {
          setFeedback(msg);
          setTimeout(() => setFeedback(null), 4000);
          refetchInterviews();
        }}
      />
    </div>
  );
}
