import { useMemo, useState } from 'react';
import Link from '@shared/components/PortalLink';
import { Icon } from '@shared/components/Icon';
import {
  useGetDemandsQuery,
  useGetRecruitmentOverviewQuery,
  useGetPublishedJobsQuery,
  useGetAllApplicationsQuery,
  useApproveDemandMutation,
  useOpenDemandExternalMutation,
} from '@shared/services/api/recruitment';
import '../talentdemand.scss';

const STAGE_ORDER = [
  { key: 'Applied', label: 'Applied' },
  { key: 'Screening', label: 'Screening' },
  { key: 'TechnicalInterview', label: 'Tech Interview' },
  { key: 'ManagerialInterview', label: 'Managerial' },
  { key: 'Offer', label: 'Offer' },
  { key: 'Hired', label: 'Hired' },
];

export default function TAManagerWorkspace() {
  const [feedback, setFeedback] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  const { data: overview, isLoading: overviewLoading } = useGetRecruitmentOverviewQuery();
  const { data: demands = [], isLoading: demandsLoading, refetch: refetchDemands } = useGetDemandsQuery();
  const { data: publishedJobs = [] } = useGetPublishedJobsQuery();
  const [approveDemand, { isLoading: isApproving }] = useApproveDemandMutation();
  const [openDemandExternal, { isLoading: isOpeningExternal }] = useOpenDemandExternalMutation();

  const externalDemandIds = useMemo(
    () => (Array.isArray(demands) ? demands.filter((d) => d.status === 'OpenExternal').map((d) => d.id) : []),
    [demands]
  );

  const { data: applications = [] } = useGetAllApplicationsQuery(externalDemandIds, {
    skip: externalDemandIds.length === 0,
  });

  const pendingApprovals = useMemo(
    () =>
      Array.isArray(demands)
        ? demands.filter((d) => d.status !== 'Draft' && d.status !== 'Filled' && d.status !== 'Closed')
        : [],
    [demands]
  );

  const internalCount = useMemo(
    () => (Array.isArray(demands) ? demands.filter((d) => d.status === 'InternalSearch' || d.status === 'Approved').length : 0),
    [demands]
  );

  const externalCount = externalDemandIds.length;

  const stageCounts = useMemo(() => {
    const counts = new Map();
    for (const app of Array.isArray(applications) ? applications : []) {
      const s = app.stage || 'Applied';
      counts.set(s, (counts.get(s) || 0) + 1);
    }
    const maxCount = Math.max(1, ...Array.from(counts.values()));
    return STAGE_ORDER.map((stage) => {
      const count = counts.get(stage.key) || 0;
      return {
        ...stage,
        count,
        percent: Math.round((count / maxCount) * 100),
      };
    });
  }, [applications]);

  const handleApprove = async (demand, track = 'internal') => {
    setErrorMsg(null);
    try {
      await approveDemand({
        id: demand.id,
        notes:
          track === 'external'
            ? 'Approved by TA Manager for external hiring.'
            : 'Approved by TA Manager for internal bench search first.',
      }).unwrap();
      if (track === 'external') {
        await openDemandExternal(demand.id).unwrap();
        setFeedback(`D-${demand.id} (${demand.title}) approved for External Search.`);
      } else {
        setFeedback(`D-${demand.id} (${demand.title}) approved for Internal Search.`);
      }
      setTimeout(() => setFeedback(null), 4000);
      refetchDemands();
    } catch (err) {
      setErrorMsg(err?.data?.message || err?.message || 'Failed to approve demand.');
    }
  };

  return (
    <div className="talentdemand-container">
      <div className="tg-page-header">
        <div className="tg-title-group">
          <span className="tg-badge-tag">Talent Acquisition Leadership</span>
          <h1>TA Manager Workspace</h1>
          <p>Oversee recruitment operations, approve requisitions & job postings, and monitor hiring pipelines</p>
        </div>
        <div className="tg-header-actions">
          <Link to="/talent-demand/demands" className="tg-btn-outline">
            <Icon name="folder" /> Review Demands
          </Link>
          <Link to="/talent-demand/pipeline" className="tg-btn-primary">
            <Icon name="user" /> Monitor Pipeline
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

      {errorMsg && (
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
          ⚠️ {errorMsg}
        </div>
      )}

      {/* 4 KPI Summary Cards */}
      <section className="tg-kpi-grid" aria-label="TA Manager Key Metrics">
        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Pending Approvals</span>
            <span className="tg-kpi-icon"><Icon name="issues" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">{demandsLoading ? '…' : pendingApprovals.length}</span>
            <span className="tg-kpi-subtext">Needs TA sign-off</span>
          </div>
          <div className="tg-kpi-footer">Requisitions waiting to open</div>
        </article>

        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Published Job Postings</span>
            <span className="tg-kpi-icon"><Icon name="file" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">{overviewLoading ? '…' : publishedJobs.length}</span>
            <span className="tg-kpi-subtext">{externalCount} open external</span>
          </div>
          <div className="tg-kpi-footer">{internalCount} active in internal bench search</div>
        </article>

        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Pipeline Candidates</span>
            <span className="tg-kpi-icon"><Icon name="user" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">{applications.length}</span>
            <span className="tg-kpi-subtext">{overview?.pipeline?.inInterview ?? 0} in interview</span>
          </div>
          <div className="tg-kpi-footer">Across external requisitions</div>
        </article>

        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Bench Pool Available</span>
            <span className="tg-kpi-icon"><Icon name="chart" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">{overviewLoading ? '…' : overview?.workforce?.totalBenchEmployees ?? 0}</span>
            <span className="tg-kpi-subtext">Direct allocation pool</span>
          </div>
          <div className="tg-kpi-footer">Internal fulfillment capacity</div>
        </article>
      </section>

      <section className="tg-split-grid">
        {/* Left: Requisition Approval Queue */}
        <div className="tg-panel">
          <div className="tg-panel-header">
            <div>
              <h2>Demand & Job Approval Queue</h2>
              <p>Approve submitted workforce demands to begin internal bench search and sourcing</p>
            </div>
            <span className="tg-status-badge warning">{pendingApprovals.length} pending</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {demandsLoading ? (
              <div style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>Loading approval queue…</div>
            ) : pendingApprovals.length === 0 ? (
              <div style={{ padding: '28px', textAlign: 'center', color: '#64748b' }}>
                No demands awaiting approval right now.
              </div>
            ) : (
              pendingApprovals.map((d) => (
                <div
                  key={d.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '12px',
                    padding: '12px 14px',
                    borderRadius: '8px',
                    border: '1px solid var(--theme-border, #e2e8f0)',
                    background: 'var(--theme-background, #f8fafc)',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    <span style={{ fontSize: '14px', fontWeight: 600 }}>
                      D-{d.id} · {d.title}
                    </span>
                    <span style={{ fontSize: '12px', color: '#64748b' }}>
                      {[d.location, d.experienceLevel, d.headcount ? `${d.headcount} openings` : null]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span className={`tg-status-badge ${(d.priority || 'medium').toLowerCase()}`}>
                      {d.priority || 'Medium'}
                    </span>
                    {d.status === 'InternalSearch' && (
                      <span
                        style={{
                          padding: '4px 10px',
                          fontSize: '12px',
                          background: '#fef3c7',
                          color: '#92400e',
                          borderRadius: '999px',
                          fontWeight: 600,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        Internal Search
                      </span>
                    )}
                    {d.status === 'OpenExternal' && (
                      <Link
                        to={`/talent-demand/pipeline?demandId=${d.id}`}
                        style={{
                          padding: '6px 10px',
                          fontSize: '12px',
                          background: '#eff6ff',
                          color: '#1d4ed8',
                          border: '1px solid #bfdbfe',
                          borderRadius: '8px',
                          fontWeight: 600,
                          textDecoration: 'none',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        Open External →
                      </Link>
                    )}
                    {d.status !== 'InternalSearch' && d.status !== 'OpenExternal' && (
                      <button
                        type="button"
                        disabled={isApproving || isOpeningExternal}
                        onClick={() => handleApprove(d, 'internal')}
                        style={{
                          padding: '6px 10px',
                          fontSize: '12px',
                          background: '#dcfce7',
                          color: '#166534',
                          border: '1px solid #86efac',
                          borderRadius: '8px',
                          fontWeight: 600,
                          cursor: isApproving || isOpeningExternal ? 'not-allowed' : 'pointer',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        ✓ Internal Search
                      </button>
                    )}
                    {d.status !== 'OpenExternal' && (
                      <button
                        type="button"
                        disabled={isApproving || isOpeningExternal}
                        onClick={() => handleApprove(d, 'external')}
                        style={{
                          padding: '6px 10px',
                          fontSize: '12px',
                          background: '#f5f3ff',
                          color: '#6d28d9',
                          border: '1px solid #ddd6fe',
                          borderRadius: '8px',
                          fontWeight: 600,
                          cursor: isApproving || isOpeningExternal ? 'not-allowed' : 'pointer',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        🌐 External Search
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <div
            style={{
              marginTop: '20px',
              paddingTop: '14px',
              borderTop: '1px solid var(--theme-border, #e2e8f0)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <Link to="/talent-demand/interviews" style={{ fontSize: '13px', fontWeight: 600, color: '#475569', textDecoration: 'none' }}>
              View Interview Scorecards →
            </Link>
            <Link to="/talent-demand/demands" style={{ fontSize: '13px', fontWeight: 600, color: '#b45309', textDecoration: 'none' }}>
              All Demands →
            </Link>
          </div>
        </div>

        {/* Right: Pipeline Funnel Overview */}
        <div className="tg-panel">
          <div className="tg-panel-header">
            <div>
              <h2>Hiring Pipeline Funnel</h2>
              <p>Real-time candidate progression across all active external requisitions</p>
            </div>
            <span style={{ fontSize: '13px', fontWeight: 600, color: '#64748b' }}>{applications.length} total</span>
          </div>

          {applications.length === 0 ? (
            <div style={{ padding: '32px 16px', textAlign: 'center', color: '#64748b' }}>
              <p style={{ margin: '0 0 4px', fontSize: '14px', fontWeight: 500 }}>No active external applications yet.</p>
              <span style={{ fontSize: '12px', color: '#94a3b8' }}>Stage counts populate as candidates enter Open External demands.</span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {stageCounts.map((st) => (
                <div key={st.key} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', fontWeight: 500 }}>
                    <span>{st.label}</span>
                    <span style={{ fontWeight: 700 }}>{st.count}</span>
                  </div>
                  <div style={{ width: '100%', height: '10px', background: 'var(--theme-background, #f1f5f9)', borderRadius: '999px', overflow: 'hidden' }}>
                    <div
                      style={{
                        height: '100%',
                        width: `${st.count > 0 ? Math.max(8, st.percent) : 0}%`,
                        background: st.key === 'Hired' || st.key === 'Offer' ? '#16a34a' : '#ea580c',
                        borderRadius: '999px',
                        transition: 'width 0.35s ease',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          <div
            style={{
              marginTop: '20px',
              paddingTop: '14px',
              borderTop: '1px solid var(--theme-border, #e2e8f0)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <Link to="/talent-demand/skills-heatmap" style={{ fontSize: '13px', fontWeight: 600, color: '#475569', textDecoration: 'none' }}>
              Skills Heatmap →
            </Link>
            <Link to="/talent-demand/pipeline" style={{ fontSize: '13px', fontWeight: 600, color: '#b45309', textDecoration: 'none' }}>
              Open Hiring Pipeline →
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
