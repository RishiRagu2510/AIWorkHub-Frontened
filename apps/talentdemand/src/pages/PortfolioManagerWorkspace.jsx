import { useMemo, useState } from 'react';
import Link from '@shared/components/PortalLink';
import { Icon } from '@shared/components/Icon';
import {
  useGetDemandsQuery,
  useGetWorkforceOverviewQuery,
  useSubmitDemandMutation,
} from '@shared/services/api/recruitment';
import { useAccountsQuery, useProjectsQuery } from '@shared/services/api/api';
import CreateDemandModal from '../components/CreateDemandModal';
import BenchMatcherModal from '../components/BenchMatcherModal';
import '../talentdemand.scss';

const STATUS_LABELS = {
  OpenExternal: 'Open External',
  InternalSearch: 'Internal Search',
};

function formatDemandStatus(status) {
  if (!status) return 'Unknown';
  return STATUS_LABELS[status] || status.replace(/([a-z])([A-Z])/g, '$1 $2');
}

export default function PortfolioManagerWorkspace() {
  const [createOpen, setCreateOpen] = useState(false);
  const [benchModalState, setBenchModalState] = useState({ demand: null, tab: 'nominations' });
  const [feedback, setFeedback] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  const { data: demands = [], isLoading: demandsLoading, refetch: refetchDemands } = useGetDemandsQuery();
  const { data: workforce, isLoading: workforceLoading } = useGetWorkforceOverviewQuery();
  const { data: accounts = [] } = useAccountsQuery();
  const { data: projects = [] } = useProjectsQuery();
  const [submitDemand, { isLoading: isSubmitting }] = useSubmitDemandMutation();

  const projectInfoById = useMemo(() => {
    const accountById = new Map();
    if (Array.isArray(accounts)) {
      for (const a of accounts) accountById.set(String(a.id), a.name);
    }
    const map = new Map();
    if (Array.isArray(projects)) {
      for (const p of projects) {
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
  }, [accounts, projects]);

  const activeProjects = useMemo(
    () => (Array.isArray(projects) ? projects.filter((p) => !p.status || p.status.toUpperCase() === 'ACTIVE') : []),
    [projects]
  );

  const openDemands = useMemo(
    () => (Array.isArray(demands) ? demands.filter((d) => d.status !== 'Filled' && d.status !== 'Closed') : []),
    [demands]
  );

  const filledDemandsCount = useMemo(
    () => (Array.isArray(demands) ? demands.filter((d) => d.status === 'Filled' || d.status === 'Closed').length : 0),
    [demands]
  );

  const allocationSummary = useMemo(() => {
    const NON_EMPLOYEE_PATTERN = /(ta\s*manager|portfolio\s*manager|recruiter|interviewer|admin)/i;
    const engineers = (workforce?.engineers || []).filter((eng) => {
      const identity = `${eng.name || ''} ${eng.fullName || ''} ${eng.role || ''} ${eng.designation || ''} ${eng.email || ''}`;
      return !NON_EMPLOYEE_PATTERN.test(identity);
    });
    let available = 0;
    let partial = 0;
    let allocated = 0;
    for (const eng of engineers) {
      if (eng.availabilityStatus === 'AVAILABLE') available += 1;
      else if (eng.availabilityStatus === 'PARTIALLY_ALLOCATED') partial += 1;
      else if (eng.availabilityStatus === 'ALLOCATED') allocated += 1;
    }
    const total = Math.max(1, engineers.length);
    const utilizedPercent = Math.round(((partial + allocated) / total) * 100);
    return {
      totalCount: engineers.length,
      utilizedPercent,
      items: [
        { label: 'Available on Bench', count: available, percent: Math.round((available / total) * 100), color: '#16a34a' },
        { label: 'Partially Allocated', count: partial, percent: Math.round((partial / total) * 100), color: '#d97706' },
        { label: 'Fully Allocated', count: allocated, percent: Math.round((allocated / total) * 100), color: '#2563eb' },
      ],
    };
  }, [workforce]);

  const handleSubmitDraft = async (demand) => {
    setErrorMsg(null);
    try {
      await submitDemand(demand.id).unwrap();
      setFeedback(`D-${demand.id} (${demand.title}) submitted for TA approval.`);
      setTimeout(() => setFeedback(null), 4000);
      refetchDemands();
    } catch (err) {
      setErrorMsg(err?.data?.message || err?.message || 'Unable to submit demand.');
    }
  };

  return (
    <div className="talentdemand-container">
      <div className="tg-page-header">
        <div className="tg-title-group">
          <span className="tg-badge-tag">Portfolio & Account Oversight</span>
          <h1>Portfolio Workspace</h1>
          <p>Oversee accounts and projects, raise workforce demands, and monitor resource allocations</p>
        </div>
        <div className="tg-header-actions">
          <button
            type="button"
            className="tg-btn-primary"
            style={{ background: '#ea580c', borderColor: '#ea580c' }}
            onClick={() => setCreateOpen(true)}
          >
            <Icon name="plus" /> Raise Workforce Demand
          </button>
          <Link to="/talent-demand/demands" className="tg-btn-outline">
            <Icon name="folder" /> Workforce Demands
          </Link>
          <Link to="/talent-demand/workforce" className="tg-btn-outline">
            <Icon name="user" /> Resource Allocations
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
      <section className="tg-kpi-grid" aria-label="Portfolio Key Metrics">
        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Portfolio Scope</span>
            <span className="tg-kpi-icon"><Icon name="folder" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">{accounts.length}</span>
            <span className="tg-kpi-subtext">{activeProjects.length} active projects</span>
          </div>
          <div className="tg-kpi-footer">Across overseen client accounts</div>
        </article>

        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Open Demands</span>
            <span className="tg-kpi-icon"><Icon name="issues" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">{demandsLoading ? '…' : openDemands.length}</span>
            <span className="tg-kpi-subtext">{filledDemandsCount} fulfilled</span>
          </div>
          <div className="tg-kpi-footer">Internal & external fulfillment</div>
        </article>

        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Bench Available</span>
            <span className="tg-kpi-icon"><Icon name="user" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">
              {workforceLoading ? '…' : allocationSummary.items[0].count}
            </span>
            <span className="tg-kpi-subtext">Ready for allocation</span>
          </div>
          <div className="tg-kpi-footer">Out of {allocationSummary.totalCount} tracked engineers</div>
        </article>

        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Partially Allocated</span>
            <span className="tg-kpi-icon"><Icon name="clock" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">
              {workforceLoading ? '…' : allocationSummary.items[1].count}
            </span>
            <span className="tg-kpi-subtext">Shared capacity</span>
          </div>
          <div className="tg-kpi-footer">Available for fractional project assignment</div>
        </article>
      </section>

      <section className="tg-split-grid">
        {/* Left: Project Workforce Demands */}
        <div className="tg-panel">
          <div className="tg-panel-header">
            <div>
              <h2>Project Workforce Demands</h2>
              <p>Submit drafts for approval or review internal bench nominations for your projects</p>
            </div>
            <span className="tg-status-badge warning">{openDemands.length} active</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {demandsLoading ? (
              <div style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>Loading workforce demands…</div>
            ) : openDemands.length === 0 ? (
              <div style={{ padding: '28px', textAlign: 'center', color: '#64748b' }}>
                No active workforce demands. Use “Raise Workforce Demand” to request talent for a project.
              </div>
            ) : (
              openDemands.slice(0, 6).map((d) => {
                const projInfo = d.projectId ? projectInfoById.get(Number(d.projectId)) : null;
                const projectLabel = projInfo?.label || (d.projectId ? `Project #${d.projectId}` : 'Unassigned');
                const isInternal = d.status === 'InternalSearch' || d.status === 'Approved';
                const isDraft = d.status === 'Draft';

                return (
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
                        {projectLabel}
                        {d.priority ? ` · ${d.priority} priority` : ''}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {isDraft && (
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => handleSubmitDraft(d)}
                          style={{
                            padding: '6px 12px',
                            fontSize: '12px',
                            background: '#fef3c7',
                            color: '#92400e',
                            border: '1px solid #fcd34d',
                            borderRadius: '8px',
                            fontWeight: 600,
                            cursor: isSubmitting ? 'not-allowed' : 'pointer',
                          }}
                        >
                          Submit Approval
                        </button>
                      )}
                      {isInternal && (
                        <button
                          type="button"
                          onClick={() =>
                            setBenchModalState({
                              demand: { ...d, rawId: d.id, id: `D-${d.id}`, projectLabel },
                              tab: 'nominations',
                            })
                          }
                          style={{
                            padding: '6px 12px',
                            fontSize: '12px',
                            background: '#fff7ed',
                            color: '#c2410c',
                            border: '1px solid #fed7aa',
                            borderRadius: '8px',
                            fontWeight: 600,
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          📋 Review Nominations
                        </button>
                      )}
                      {!isDraft && !isInternal && (
                        <span className={`tg-status-badge ${(d.priority || 'medium').toLowerCase()}`}>
                          {formatDemandStatus(d.status)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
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
            <span style={{ fontSize: '12px', color: '#64748b' }}>Live project demand sync</span>
            <Link to="/talent-demand/demands" style={{ fontSize: '13px', fontWeight: 600, color: '#b45309', textDecoration: 'none' }}>
              View all workforce demands →
            </Link>
          </div>
        </div>

        {/* Right: Resource Allocation Distribution */}
        <div className="tg-panel">
          <div className="tg-panel-header">
            <div>
              <h2>Resource Allocation Snapshot</h2>
              <p>Workforce utilization across active projects and bench pool</p>
            </div>
            <span style={{ fontSize: '13px', fontWeight: 600, color: '#64748b', whiteSpace: 'nowrap' }}>
              {allocationSummary.totalCount} engineers
            </span>
          </div>

          {workforceLoading ? (
            <div style={{ padding: '28px', textAlign: 'center', color: '#64748b' }}>Loading allocation snapshot…</div>
          ) : allocationSummary.totalCount === 0 ? (
            <div style={{ padding: '28px', textAlign: 'center', color: '#64748b' }}>
              No workforce allocation telemetry available yet.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              {allocationSummary.items.map((item) => (
                <div key={item.label} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px', fontWeight: 500 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                      <span
                        style={{
                          width: '8px',
                          height: '8px',
                          borderRadius: '999px',
                          background: item.color,
                          flexShrink: 0,
                        }}
                      />
                      {item.label}
                    </span>
                    <span style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                      {item.count} ({item.percent}%)
                    </span>
                  </div>
                  <div style={{ width: '100%', height: '8px', background: 'var(--theme-background, #f1f5f9)', borderRadius: '999px', overflow: 'hidden' }}>
                    <div
                      style={{
                        height: '100%',
                        width: `${item.percent}%`,
                        background: item.color,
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
            <Link to="/talent-demand/workforce" style={{ fontSize: '13px', fontWeight: 600, color: '#b45309', textDecoration: 'none' }}>
              Full Allocation Roster →
            </Link>
          </div>
        </div>
      </section>

      {/* Bench Readiness & Internal Matches */}
      <section
        className="tg-panel"
        style={{ marginTop: '20px' }}
        aria-label="Bench Readiness and Internal Matches"
      >
        <div className="tg-panel-header">
          <div>
            <h2>Bench Readiness &amp; Internal Matches</h2>
            <p>Available engineers ready for immediate allocation to open portfolio demands.</p>
          </div>
          <Link
            to="/talent-demand/workforce"
            style={{ fontSize: '13px', fontWeight: 600, color: '#b45309', textDecoration: 'none', whiteSpace: 'nowrap' }}
          >
            Manage All Bench ({allocationSummary.items[0].count})
          </Link>
        </div>

        {workforceLoading ? (
          <div style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>Loading bench engineers…</div>
        ) : (() => {
          const NON_EMPLOYEE_PATTERN = /(ta\s*manager|portfolio\s*manager|recruiter|interviewer|admin)/i;
          const benchList = (workforce?.engineers || []).filter((e) => {
            const isBench = e.availabilityStatus === 'AVAILABLE' || e.availabilityStatus === 'PARTIALLY_ALLOCATED';
            if (!isBench) return false;
            const identity = `${e.name || ''} ${e.fullName || ''} ${e.role || ''} ${e.designation || ''} ${e.email || ''}`;
            return !NON_EMPLOYEE_PATTERN.test(identity);
          });
          if (benchList.length === 0) {
            return (
              <div style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>
                No bench engineers currently available.
              </div>
            );
          }
          return (
            <div style={{ overflowX: 'auto' }}>
              <table className="tg-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: 'left', fontSize: '11px', color: '#64748b', textTransform: 'uppercase', padding: '10px 12px', borderBottom: '1px solid #e2e8f0' }}>Engineer</th>
                    <th style={{ textAlign: 'left', fontSize: '11px', color: '#64748b', textTransform: 'uppercase', padding: '10px 12px', borderBottom: '1px solid #e2e8f0' }}>Primary Skills</th>
                    <th style={{ textAlign: 'left', fontSize: '11px', color: '#64748b', textTransform: 'uppercase', padding: '10px 12px', borderBottom: '1px solid #e2e8f0' }}>Availability</th>
                    <th style={{ textAlign: 'left', fontSize: '11px', color: '#64748b', textTransform: 'uppercase', padding: '10px 12px', borderBottom: '1px solid #e2e8f0' }}>Best Demand Match</th>
                    <th style={{ textAlign: 'right', fontSize: '11px', color: '#64748b', textTransform: 'uppercase', padding: '10px 12px', borderBottom: '1px solid #e2e8f0' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {benchList.slice(0, 5).map((eng) => {
                    const skills = Array.isArray(eng.skills)
                      ? eng.skills.map((s) => (typeof s === 'string' ? s : s.name || s.skillName)).filter(Boolean)
                      : [];
                    const isFullBench = eng.availabilityStatus === 'AVAILABLE';
                    const matchedDemand = openDemands.find((d) => {
                      const reqSkills = Array.isArray(d.requiredSkills) ? d.requiredSkills : [];
                      return reqSkills.some((rs) =>
                        skills.some((es) => es.toLowerCase() === String(rs).toLowerCase())
                      );
                    });
                    return (
                      <tr key={eng.id || eng.employeeId || eng.name}>
                        <td style={{ padding: '12px', fontWeight: 600, color: '#0f172a', borderBottom: '1px solid #f1f5f9' }}>
                          {eng.name || eng.fullName || `Engineer #${eng.id}`}
                        </td>
                        <td style={{ padding: '12px', fontSize: '13px', color: '#475569', borderBottom: '1px solid #f1f5f9' }}>
                          {skills.length > 0 ? skills.slice(0, 3).join(', ') : '—'}
                        </td>
                        <td style={{ padding: '12px', borderBottom: '1px solid #f1f5f9' }}>
                          <span
                            style={{
                              display: 'inline-block',
                              padding: '3px 10px',
                              borderRadius: '999px',
                              fontSize: '12px',
                              fontWeight: 600,
                              background: isFullBench ? '#dcfce7' : '#fef3c7',
                              color: isFullBench ? '#166534' : '#92400e',
                            }}
                          >
                            {isFullBench ? '100% Bench' : 'Partial'}
                          </span>
                        </td>
                        <td style={{ padding: '12px', fontSize: '13px', color: matchedDemand ? '#0f172a' : '#94a3b8', borderBottom: '1px solid #f1f5f9' }}>
                          {matchedDemand ? `D-${matchedDemand.id} · ${matchedDemand.title}` : 'No active match'}
                        </td>
                        <td style={{ padding: '12px', textAlign: 'right', borderBottom: '1px solid #f1f5f9' }}>
                          {matchedDemand ? (
                            <button
                              type="button"
                              onClick={() =>
                                setBenchModalState({
                                  demand: { ...matchedDemand, rawId: matchedDemand.id, id: `D-${matchedDemand.id}` },
                                  tab: 'nominations',
                                })
                              }
                              style={{
                                padding: '5px 12px',
                                borderRadius: '8px',
                                background: '#ea580c',
                                color: '#ffffff',
                                border: 'none',
                                fontSize: '12px',
                                fontWeight: 600,
                                cursor: 'pointer',
                              }}
                            >
                              Nominate
                            </button>
                          ) : (
                            <Link
                              to="/talent-demand/workforce"
                              style={{
                                padding: '5px 12px',
                                borderRadius: '8px',
                                border: '1px solid #cbd5e1',
                                background: '#ffffff',
                                color: '#334155',
                                fontSize: '12px',
                                fontWeight: 600,
                                textDecoration: 'none',
                              }}
                            >
                              View Profile
                            </Link>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          );
        })()}
      </section>

      <CreateDemandModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => refetchDemands()}
      />

      <BenchMatcherModal
        open={Boolean(benchModalState.demand)}
        demand={benchModalState.demand}
        initialTab={benchModalState.tab}
        onClose={() => setBenchModalState({ demand: null, tab: 'nominations' })}
        onNominated={() => refetchDemands()}
      />
    </div>
  );
}
