import { useMemo, useState } from 'react';
import Link from '@shared/components/PortalLink';
import { Icon } from '@shared/components/Icon';
import {
  useGetDemandsQuery,
  useGetRecruitmentOverviewQuery,
  useGetPublishedJobsQuery,
  useApproveDemandMutation,
} from '@shared/services/api/recruitment';
import { useAccountsQuery, useProjectsQuery } from '@shared/services/api/api';
import { useEmployeeReferencesQuery } from '@shared/services/api/employees';
import '../talentdemand.scss';

export default function AdminWorkspace() {
  const [feedback, setFeedback] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  const { data: overview, isLoading: overviewLoading } = useGetRecruitmentOverviewQuery();
  const { data: demands = [], isLoading: demandsLoading, refetch: refetchDemands } = useGetDemandsQuery();
  const { data: publishedJobs = [] } = useGetPublishedJobsQuery();
  const { data: accounts = [] } = useAccountsQuery();
  const { data: projects = [] } = useProjectsQuery();
  const { data: employeeRefs = [] } = useEmployeeReferencesQuery();
  const [approveDemand, { isLoading: isApproving }] = useApproveDemandMutation();

  const departmentsCount = useMemo(
    () => (Array.isArray(employeeRefs) ? employeeRefs.filter((r) => r.kind === 'DEPARTMENT').length : 0),
    [employeeRefs]
  );

  const pendingApprovals = useMemo(
    () => (Array.isArray(demands) ? demands.filter((d) => d.status === 'PendingApproval') : []),
    [demands]
  );

  const activeProjectsCount = useMemo(
    () => (Array.isArray(projects) ? projects.filter((p) => !p.status || p.status.toUpperCase() === 'ACTIVE').length : 0),
    [projects]
  );

  const handleQuickApprove = async (demand) => {
    setErrorMsg(null);
    try {
      await approveDemand({
        id: demand.id,
        notes: 'Approved by Admin for internal bench search.',
      }).unwrap();
      setFeedback(`D-${demand.id} (${demand.title}) approved and moved to Internal Search.`);
      setTimeout(() => setFeedback(null), 4000);
      refetchDemands();
    } catch (err) {
      setErrorMsg(err?.data?.message || err?.message || 'Unable to approve demand.');
    }
  };

  return (
    <div className="talentdemand-container">
      <div className="tg-page-header">
        <div className="tg-title-group">
          <span className="tg-badge-tag">System & Access Administration</span>
          <h1>Admin Workspace</h1>
          <p>Manage users, roles, permissions, accounts, business units and talent operations</p>
        </div>
        <div className="tg-header-actions">
          <Link to="/employees/setup" className="tg-btn-outline">
            <Icon name="settings" /> Roles & Permissions
          </Link>
          <Link to="/talent-demand/demands" className="tg-btn-outline">
            <Icon name="folder" /> Open Demands
          </Link>
          <Link to="/talent-demand/pipeline" className="tg-btn-primary">
            <Icon name="user" /> Hiring Pipeline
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
      <section className="tg-kpi-grid" aria-label="Admin System Metrics">
        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Accounts & Projects</span>
            <span className="tg-kpi-icon"><Icon name="folder" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">{accounts.length}</span>
            <span className="tg-kpi-subtext">{activeProjectsCount} active projects</span>
          </div>
          <div className="tg-kpi-footer">{departmentsCount} business units / departments</div>
        </article>

        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Total Demands</span>
            <span className="tg-kpi-icon"><Icon name="issues" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">
              {overviewLoading ? '…' : overview?.demands?.totalDemands ?? demands.length}
            </span>
            <span className="tg-kpi-subtext">{pendingApprovals.length} pending approval</span>
          </div>
          <div className="tg-kpi-footer">{publishedJobs.length} published job postings</div>
        </article>

        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Active Pipeline</span>
            <span className="tg-kpi-icon"><Icon name="clock" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">{overviewLoading ? '…' : overview?.pipeline?.inInterview ?? 0}</span>
            <span className="tg-kpi-subtext">In interview</span>
          </div>
          <div className="tg-kpi-footer">Across external hiring requisitions</div>
        </article>

        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Bench Pool Available</span>
            <span className="tg-kpi-icon"><Icon name="user" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">{overviewLoading ? '…' : overview?.workforce?.totalBenchEmployees ?? 0}</span>
            <span className="tg-kpi-subtext">Internal talent</span>
          </div>
          <div className="tg-kpi-footer">Ready for project allocation</div>
        </article>
      </section>

      <section className="tg-split-grid">
        {/* Left: System & Governance Controls */}
        <div className="tg-panel">
          <div className="tg-panel-header">
            <div>
              <h2>Governance & System Configuration</h2>
              <p>Direct access to RBAC, organizational units, accounts, and talent operations</p>
            </div>
            <span className="tg-status-badge medium">Admin Access</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
            <Link
              to="/employees/setup"
              style={{
                padding: '14px 16px',
                borderRadius: '10px',
                border: '1px solid var(--theme-border, #e2e8f0)',
                background: 'var(--theme-background, #f8fafc)',
                textDecoration: 'none',
                color: 'inherit',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
              }}
            >
              <strong style={{ fontSize: '14px', color: '#0f172a' }}>Users, Roles & Permissions</strong>
              <span style={{ fontSize: '12px', color: '#64748b' }}>
                Assign TalentGrid roles and configure RBAC capabilities
              </span>
            </Link>

            <Link
              to="/accounts"
              style={{
                padding: '14px 16px',
                borderRadius: '10px',
                border: '1px solid var(--theme-border, #e2e8f0)',
                background: 'var(--theme-background, #f8fafc)',
                textDecoration: 'none',
                color: 'inherit',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
              }}
            >
              <strong style={{ fontSize: '14px', color: '#0f172a' }}>Accounts & Hierarchy</strong>
              <span style={{ fontSize: '12px', color: '#64748b' }}>
                {accounts.length} accounts · {activeProjectsCount} active projects
              </span>
            </Link>

            <Link
              to="/employees/org-chart"
              style={{
                padding: '14px 16px',
                borderRadius: '10px',
                border: '1px solid var(--theme-border, #e2e8f0)',
                background: 'var(--theme-background, #f8fafc)',
                textDecoration: 'none',
                color: 'inherit',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
              }}
            >
              <strong style={{ fontSize: '14px', color: '#0f172a' }}>Business Units & Org Chart</strong>
              <span style={{ fontSize: '12px', color: '#64748b' }}>
                {departmentsCount} configured departments
              </span>
            </Link>

            <Link
              to="/audit"
              style={{
                padding: '14px 16px',
                borderRadius: '10px',
                border: '1px solid var(--theme-border, #e2e8f0)',
                background: 'var(--theme-background, #f8fafc)',
                textDecoration: 'none',
                color: 'inherit',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
              }}
            >
              <strong style={{ fontSize: '14px', color: '#0f172a' }}>Security & Audit Logs</strong>
              <span style={{ fontSize: '12px', color: '#64748b' }}>
                Review permission, role, and allocation audit trail
              </span>
            </Link>
          </div>

          <div
            style={{
              marginTop: '18px',
              paddingTop: '16px',
              borderTop: '1px solid var(--theme-border, #e2e8f0)',
              display: 'flex',
              flexWrap: 'wrap',
              gap: '8px',
            }}
          >
            <Link to="/talent-demand/jobs" className="tg-btn-outline">
              <Icon name="file" /> Job Postings
            </Link>
            <Link to="/talent-demand/workforce" className="tg-btn-outline">
              <Icon name="user" /> Workforce & Allocations
            </Link>
            <Link to="/talent-demand/skills-heatmap" className="tg-btn-outline">
              <Icon name="chart" /> Skills Heatmap
            </Link>
            <Link to="/talent-demand/interviews" className="tg-btn-outline">
              <Icon name="clock" /> Interviews & Scorecards
            </Link>
          </div>
        </div>

        {/* Right: Pending Approvals Queue */}
        <div className="tg-panel">
          <div className="tg-panel-header">
            <div>
              <h2>Pending Demand Approvals</h2>
              <p>Requisitions awaiting governance sign-off</p>
            </div>
            <span className="tg-status-badge warning">{pendingApprovals.length} pending</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {demandsLoading ? (
              <div style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>Loading demands…</div>
            ) : pendingApprovals.length === 0 ? (
              <div style={{ padding: '28px', textAlign: 'center', color: '#64748b' }}>
                All submitted demands have been reviewed.
              </div>
            ) : (
              pendingApprovals.slice(0, 5).map((d) => (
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
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <span style={{ fontSize: '14px', fontWeight: 600 }}>
                      D-{d.id} · {d.title}
                    </span>
                    <span style={{ fontSize: '12px', color: '#64748b' }}>
                      {[d.location, d.experienceLevel, d.priority].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={isApproving}
                    onClick={() => handleQuickApprove(d)}
                    style={{
                      padding: '6px 12px',
                      fontSize: '12px',
                      background: '#dcfce7',
                      color: '#166534',
                      border: '1px solid #86efac',
                      borderRadius: '8px',
                      fontWeight: 600,
                      cursor: isApproving ? 'not-allowed' : 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    ✓ Approve
                  </button>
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
            <span style={{ fontSize: '12px', color: '#64748b' }}>Full demand lifecycle access</span>
            <Link to="/talent-demand/demands" style={{ fontSize: '13px', fontWeight: 600, color: '#b45309', textDecoration: 'none' }}>
              Manage all demands →
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
