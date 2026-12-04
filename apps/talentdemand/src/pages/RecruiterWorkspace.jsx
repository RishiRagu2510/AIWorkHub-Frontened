import { useMemo } from 'react';
import Link from '@shared/components/PortalLink';
import { Icon } from '@shared/components/Icon';
import {
  useGetDemandsQuery,
  useGetRecruitmentOverviewQuery,
  useGetPublishedJobsQuery,
  useGetCandidatesQuery,
} from '@shared/services/api/recruitment';
import '../talentdemand.scss';

export default function RecruiterWorkspace() {
  const { data: overview, isLoading: overviewLoading } = useGetRecruitmentOverviewQuery();
  const { data: publishedJobs } = useGetPublishedJobsQuery();
  const { data: demands, isLoading: demandsLoading } = useGetDemandsQuery();
  const { data: candidates } = useGetCandidatesQuery();

  // Metrics from real backend analytics
  const activeJobsCount = publishedJobs?.length || overview?.demands?.openExternalDemands || 0;
  const interviewsCount = overview?.pipeline?.inInterview || 0;
  const totalBench = overview?.workforce?.totalBenchEmployees || 0;

  // Real demands needing external sourcing (forwarded to OpenExternal)
  const forwardedDemands = useMemo(() => {
    if (!demands || !Array.isArray(demands)) return [];
    const externalOnly = demands.filter((d) => d.status === 'OpenExternal');
    return externalOnly.slice(0, 4).map((d) => {
      const priorityKey = (d.priority || '').toLowerCase();
      const headcountLabel = d.headcount
        ? `${d.headcount} ${d.headcount === 1 ? 'opening' : 'openings'}`
        : null;
      const meta = [d.location, d.experienceLevel, headcountLabel].filter(Boolean).join(' · ');
      return {
        id: `D-${d.id}`,
        title: d.title,
        client: meta || d.status || '',
        priority: priorityKey === 'high' ? 'high' : priorityKey === 'critical' ? 'critical' : priorityKey === 'low' ? 'low' : 'medium',
        label: d.priority || d.status || 'Open',
      };
    });
  }, [demands]);

  // Real candidate source telemetry from API (never fabricated via fixed ratios)
  const sources = useMemo(() => {
    const apiSources = overview?.pipeline?.sources || overview?.sources;
    if (Array.isArray(apiSources) && apiSources.length > 0) {
      const total = apiSources.reduce((acc, s) => acc + (Number(s.count) || 0), 0);
      return apiSources
        .filter((s) => (Number(s.count) || 0) > 0)
        .map((s, idx) => {
          const count = Number(s.count) || 0;
          return {
            name: s.name || s.source,
            count,
            percent: total > 0 ? Math.round((count / total) * 100) : 0,
            color: s.color || (idx % 2 === 0 ? '#fb7216' : '#3b82f6'),
          };
        });
    }

    if (Array.isArray(candidates) && candidates.length > 0) {
      const counts = new Map();
      for (const c of candidates) {
        const src = typeof c.source === 'string' ? c.source.trim() : '';
        if (!src) continue;
        counts.set(src, (counts.get(src) || 0) + 1);
      }
      if (counts.size === 0) return [];
      const total = Array.from(counts.values()).reduce((a, b) => a + b, 0);
      return Array.from(counts.entries()).map(([name, count], idx) => ({
        name,
        count,
        percent: total > 0 ? Math.round((count / total) * 100) : 0,
        color: idx % 2 === 0 ? '#fb7216' : '#3b82f6',
      }));
    }

    return [];
  }, [overview, candidates]);

  const totalSourceCount = useMemo(() => sources.reduce((acc, s) => acc + s.count, 0), [sources]);

  return (
    <div className="talentdemand-container">
      {/* Page Header */}
      <div className="tg-page-header">
        <div className="tg-title-group">
          <span className="tg-badge-tag">Talent Acquisition Hub</span>
          <h1>Recruiter Workspace</h1>
          <p>Job postings, applicant pipeline and interview operations</p>
        </div>
        <div className="tg-header-actions">
          <Link to="/talent-demand/demands" className="tg-btn-outline">
            <Icon name="folder" /> View All Demands
          </Link>
          <Link to="/talent-demand/jobs" className="tg-btn-outline">
            <Icon name="folder" /> Job Postings
          </Link>
          <Link to="/talent-demand/pipeline" className="tg-btn-primary">
            <Icon name="plus" /> External Pipeline
          </Link>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <section className="tg-kpi-grid" aria-label="Recruiter Key Metrics">
        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Active Job Postings</span>
            <span className="tg-kpi-icon"><Icon name="folder" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">{overviewLoading ? '…' : activeJobsCount}</span>
            <span className="tg-kpi-subtext">Live on portal</span>
          </div>
          <div className="tg-kpi-footer">{overview?.demands?.internalSearchDemands || 0} internal search active</div>
        </article>

        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Bench Pool Available</span>
            <span className="tg-kpi-icon"><Icon name="user" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">{overviewLoading ? '…' : totalBench}</span>
            <span className="tg-kpi-subtext">Internal resource pool</span>
          </div>
          <div className="tg-kpi-footer">Available for immediate match</div>
        </article>

        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Interviews Scheduled</span>
            <span className="tg-kpi-icon"><Icon name="clock" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">{overviewLoading ? '…' : interviewsCount}</span>
            <span className="tg-kpi-subtext">Active round</span>
          </div>
          <div className="tg-kpi-footer">Across candidate pipeline</div>
        </article>

        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Open Demands</span>
            <span className="tg-kpi-icon"><Icon name="issues" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">{overviewLoading ? '…' : (overview?.demands?.totalDemands || demands?.length || 0)}</span>
            <span className="tg-kpi-subtext">Approved positions</span>
          </div>
          <div className="tg-kpi-footer">Ready for talent fulfillment</div>
        </article>
      </section>

      {/* 2-Column Split: Applicants by Source & Forwarded from HM */}
      <section className="tg-split-grid">
        {/* Left Column: Applicants by Source */}
        <div className="tg-panel">
          <div className="tg-panel-header">
            <div>
              <h2>Applicants by Source</h2>
              <p>Active candidate inflow across channels · last 30 days</p>
            </div>
            <span style={{ fontSize: '13px', fontWeight: '600', color: '#64748b' }}>{totalSourceCount} total</span>
          </div>

          {totalSourceCount === 0 ? (
            <div style={{ padding: '36px 16px', textAlign: 'center', color: '#64748b' }}>
              <p style={{ margin: '0 0 4px', fontSize: '14px', fontWeight: '500' }}>No candidate source telemetry yet.</p>
              <span style={{ fontSize: '12px', color: '#94a3b8' }}>Channel metrics will populate as applicants are received.</span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {sources.map((s) => (
                <div key={s.name} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', fontWeight: '500' }}>
                    <span>{s.name}</span>
                    <span style={{ fontWeight: '700' }}>{s.count}</span>
                  </div>
                  <div style={{ width: '100%', height: '10px', background: 'var(--theme-background, #f1f5f9)', borderRadius: '999px', overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${s.percent}%`, background: s.color, borderRadius: '999px', transition: 'width 0.4s ease' }} />
                  </div>
                </div>
              ))}
            </div>
          )}

          {sources.length > 0 && (
            <div style={{ display: 'flex', gap: '20px', marginTop: '24px', paddingTop: '16px', borderTop: '1px solid var(--theme-border, #e2e8f0)', fontSize: '12px', color: '#64748b' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#fb7216' }} /> External & Inbound
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#3b82f6' }} /> Partner & Employee Network
              </span>
            </div>
          )}
        </div>

        {/* Right Column: Forwarded from HM */}
        <div className="tg-panel">
          <div className="tg-panel-header">
            <div>
              <h2>Forwarded from HM</h2>
              <p>Demands needing external sourcing</p>
            </div>
            <span className="tg-status-badge warning">{forwardedDemands.length} active</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {forwardedDemands.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>
                {demandsLoading ? 'Loading demands...' : 'No demands forwarded yet.'}
              </div>
            ) : (
              forwardedDemands.map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '12px 14px',
                    borderRadius: '8px',
                    border: '1px solid var(--theme-border, #e2e8f0)',
                    background: 'var(--theme-background, #f8fafc)',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <span style={{ fontSize: '14px', fontWeight: '600' }}>{item.title}</span>
                    <span style={{ fontSize: '12px', color: '#64748b' }}>{item.client}</span>
                  </div>
                  <span className={`tg-status-badge ${item.priority}`}>{item.label}</span>
                </div>
              ))
            )}
          </div>

          <div style={{ marginTop: '20px', paddingTop: '14px', borderTop: '1px solid var(--theme-border, #e2e8f0)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '12px', color: '#64748b' }}>Live synced</span>
            <Link to="/talent-demand/demands" style={{ fontSize: '13px', fontWeight: '600', color: '#b45309', textDecoration: 'none' }}>
              View all demands →
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
