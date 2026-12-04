import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip
} from 'recharts';
import LandingShell from '../components/LandingShell';
import { useAuth } from '../features/auth/context';
import { request } from '../services/api/client';
import AddTenantModal from '../components/AddTenantModal';
import ManageTenantPlanModal from '../components/ManageTenantPlanModal';
import '../styles/platform-tenant-admin.scss';

// SVG Icons
const Icons = {
  Building: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="4" y="2" width="16" height="20" rx="2" ry="2" />
      <path d="M9 22v-4h6v4" /><path d="M8 6h.01" /><path d="M16 6h.01" /><path d="M8 10h.01" /><path d="M16 10h.01" /><path d="M8 14h.01" /><path d="M16 14h.01" />
    </svg>
  ),
  Users: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  Layers: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="12 2 2 7 12 12 22 7 12 2" /><polyline points="2 17 12 22 22 17" /><polyline points="2 12 12 17 22 12" />
    </svg>
  ),
  Sparkles: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
    </svg>
  ),
  Search: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  ),
  Refresh: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="23 4 23 10 17 10" /><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
    </svg>
  ),
  Plus: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  ),
  Sliders: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="4" y1="21" x2="4" y2="14" /><line x1="4" y1="10" x2="4" y2="3" /><line x1="12" y1="21" x2="12" y2="12" /><line x1="12" y1="8" x2="12" y2="3" /><line x1="20" y1="21" x2="20" y2="16" /><line x1="20" y1="12" x2="20" y2="3" />
      <line x1="1" y1="14" x2="7" y2="14" /><line x1="9" y1="8" x2="15" y2="8" /><line x1="17" y1="16" x2="23" y2="16" />
    </svg>
  ),
  Chart: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" />
    </svg>
  ),
  Rocket: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" />
      <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
      <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0" />
      <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" />
    </svg>
  )
};

// Custom Chart Tooltip
const CustomChartTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    const data = payload[0];
    return (
      <div className="operator-chart-tooltip">
        <span className="tooltip-title">{label || data.name}</span>
        <span className="tooltip-value">
          Count: <strong>{data.value}</strong>
        </span>
      </div>
    );
  }
  return null;
};

export default function PlatformTenantAdministration() {
  const { session } = useAuth();
  const [tenants, setTenants] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [addTenantOpen, setAddTenantOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState(null);

  const fetchTenants = useCallback(async () => {
    setLoading(true);
    try {
      const data = await request('/api/platform/tenants', { session: true });
      if (Array.isArray(data)) {
        setTenants(data);
      }
    } catch {
      // Keep existing state
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTenants();
    const handleUpdate = () => fetchTenants();
    window.addEventListener('tenant-plan-updated', handleUpdate);
    return () => window.removeEventListener('tenant-plan-updated', handleUpdate);
  }, [fetchTenants]);

  const activeTenantsCount = tenants.filter((t) => (t.status || 'ACTIVE').toUpperCase() === 'ACTIVE').length;
  const totalUsersCount = tenants.reduce((acc, t) => acc + (t.userCount || 0), 0);

  // Compute Portal Adoption Chart Data
  const portalChartData = useMemo(() => {
    const counts = {
      GridHub: 0,
      Persona: 0,
      Chronos: 0,
      TalentDemand: 0,
      AIWorkHub: 0,
      AthennaAI: 0,
    };

    tenants.forEach((t) => {
      const p = Array.isArray(t.portals) ? t.portals.map((x) => x.toLowerCase()) : [];
      const f = Array.isArray(t.features) ? t.features.map((x) => x.toLowerCase()) : [];
      const isAll = p.length === 0;

      if (isAll || p.includes('workspace') || p.includes('jira')) counts.GridHub += 1;
      if (isAll || p.includes('employee') || p.includes('persona')) counts.Persona += 1;
      if (isAll || p.includes('timesheet') || p.includes('chronos')) counts.Chronos += 1;
      if (isAll || p.includes('talentdemand') || p.includes('talentgrid')) counts.TalentDemand += 1;
      if (isAll || p.includes('hub') || p.includes('aiworkhub')) counts.AIWorkHub += 1;
      if (f.includes('athenna')) counts.AthennaAI += 1;
    });

    return [
      { name: 'GridHub', fullName: 'GridHub (Workspace)', count: counts.GridHub, color: '#2563eb' },
      { name: 'Persona', fullName: 'Persona (Employees)', count: counts.Persona, color: '#059669' },
      { name: 'Chronos', fullName: 'Chronos (Timesheets)', count: counts.Chronos, color: '#d97706' },
      { name: 'TalentDemand', fullName: 'TalentDemand (Talent & Hiring)', count: counts.TalentDemand, color: '#ea580c' },
      { name: 'AIWorkHub', fullName: 'AIWorkHub Core', count: counts.AIWorkHub, color: '#4f46e5' },
      { name: 'Athenna AI', fullName: 'Athenna Copilot', count: counts.AthennaAI, color: '#9333ea' },
    ];
  }, [tenants]);

  // Compute Partition Status Breakdown Data
  const statusChartData = useMemo(() => {
    const counts = { Active: 0, Suspended: 0, Disabled: 0 };
    tenants.forEach((t) => {
      const s = (t.status || 'ACTIVE').toUpperCase();
      if (s === 'ACTIVE') counts.Active += 1;
      else if (s === 'SUSPENDED') counts.Suspended += 1;
      else counts.Disabled += 1;
    });

    const list = [
      { name: 'Active', value: counts.Active, color: '#10b981' },
      { name: 'Suspended', value: counts.Suspended, color: '#f59e0b' },
      { name: 'Disabled', value: counts.Disabled, color: '#ef4444' },
    ].filter((item) => item.value > 0);

    return list.length > 0 ? list : [{ name: 'Active', value: Math.max(1, tenants.length), color: '#10b981' }];
  }, [tenants]);

  const filteredTenants = tenants.filter((t) => {
    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase();
    return (
      t.name?.toLowerCase().includes(term) ||
      t.slug?.toLowerCase().includes(term) ||
      t.emailDomain?.toLowerCase().includes(term)
    );
  });

  const getPortalBadges = (tenant) => {
    const portals = Array.isArray(tenant.portals) ? tenant.portals.map((p) => p.toLowerCase()) : [];
    const features = Array.isArray(tenant.features) ? tenant.features.map((f) => f.toLowerCase()) : [];
    const isAll = portals.length === 0;

    return (
      <div className="portal-badge-group">
        {(isAll || portals.includes('workspace') || portals.includes('jira')) && (
          <span className="badge badge-gh" title="GridHub (Projects & Sprints)">GH</span>
        )}
        {(isAll || portals.includes('employee') || portals.includes('persona')) && (
          <span className="badge badge-pr" title="Persona (HR Directory)">PR</span>
        )}
        {(isAll || portals.includes('timesheet') || portals.includes('chronos')) && (
          <span className="badge badge-ch" title="Chronos (Time & Attendance)">CH</span>
        )}
        {(isAll || portals.includes('talentdemand') || portals.includes('talentgrid')) && (
          <span className="badge badge-td" title="TalentDemand (Talent & Hiring)">TD</span>
        )}
        {(isAll || portals.includes('hub') || portals.includes('aiworkhub')) && (
          <span className="badge badge-ah" title="AIWorkHub Core">AH</span>
        )}
        {features.includes('athenna') && (
          <span className="badge badge-ath" title="Athenna AI Copilot">ATH</span>
        )}
      </div>
    );
  };

  return (
    <LandingShell>
      <div className="operator-admin-page">


        {/* Header Hero Section */}
        <div className="operator-hero-section">
          <div className="operator-hero-text">
            <div className="operator-badge-pill">
              <span className="shield-dot" />
              <span>Platform Operator Mode</span>
              <span className="divider">·</span>
              <span>Super Admin</span>
            </div>
            <h1 className="hero-title">Platform Console & Administration</h1>
            <p className="hero-subtitle">
              Sovereign organization partitions, multi-tenant portal licensing, and telemetry analytics.
            </p>
          </div>
          <div className="operator-hero-actions">
            <button
              type="button"
              className="btn-sync"
              onClick={fetchTenants}
              disabled={loading}
              title="Refresh tenants and telemetry"
            >
              <Icons.Refresh />
              <span>{loading ? 'Refreshing…' : 'Sync'}</span>
            </button>
            <button
              type="button"
              className="btn-add-tenant"
              onClick={() => setAddTenantOpen(true)}
            >
              <Icons.Plus />
              <span>Add Tenant</span>
            </button>
          </div>
        </div>

        {/* Real KPI Metric Cards */}
        <div className="kpi-metric-cards">
          <div className="kpi-card">
            <div className="kpi-icon-box kpi-blue">
              <Icons.Building />
            </div>
            <div className="kpi-content">
              <span className="kpi-label">Total Organizations</span>
              <div className="kpi-value-row">
                <span className="kpi-value">{tenants.length}</span>
                <span className="kpi-sub-pill kpi-pill-success">{activeTenantsCount} Active</span>
              </div>
              <span className="kpi-detail">Provisioned sovereign tenant partitions</span>
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-icon-box kpi-emerald">
              <Icons.Users />
            </div>
            <div className="kpi-content">
              <span className="kpi-label">Registered Users</span>
              <div className="kpi-value-row">
                <span className="kpi-value">{totalUsersCount}</span>
                <span className="kpi-sub-pill kpi-pill-neutral">Enrolled</span>
              </div>
              <span className="kpi-detail">Total active users across organizations</span>
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-icon-box kpi-indigo">
              <Icons.Layers />
            </div>
            <div className="kpi-content">
              <span className="kpi-label">Workspace Portals</span>
              <div className="kpi-value-row">
                <span className="kpi-value">5</span>
                <span className="kpi-sub-pill kpi-pill-indigo">Core Suite</span>
              </div>
              <span className="kpi-detail">GridHub, Persona, Chronos, TalentDemand, AIWorkHub</span>
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-icon-box kpi-purple">
              <Icons.Sparkles />
            </div>
            <div className="kpi-content">
              <span className="kpi-label">AI Capabilities</span>
              <div className="kpi-value-row">
                <span className="kpi-value">Athenna AI</span>
                <span className="kpi-sub-pill kpi-pill-purple">Copilot</span>
              </div>
              <span className="kpi-detail">Autonomous issue triage & agent tools</span>
            </div>
          </div>
        </div>

        {/* Analytics & Distribution Charts */}
        <div className="operator-charts-grid">
          {/* Chart 1: Portal Subscriptions */}
          <div className="operator-chart-card">
            <div className="chart-card-header">
              <div>
                <h3 className="chart-title">Portal Entitlements Distribution</h3>
                <p className="chart-subtitle">Active tenant subscriptions by workspace application</p>
              </div>
              <span className="chart-badge">Suite Telemetry</span>
            </div>
            <div className="chart-body" style={{ width: '100%', height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={portalChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={{ stroke: '#e2e8f0' }} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomChartTooltip />} />
                  <Bar dataKey="count" radius={[5, 5, 0, 0]}>
                    {portalChartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 2: Partition Health & Status */}
          <div className="operator-chart-card">
            <div className="chart-card-header">
              <div>
                <h3 className="chart-title">Partition Health & Status</h3>
                <p className="chart-subtitle">Operational status across sovereign organizations</p>
              </div>
              <span className="chart-badge-health">
                {activeTenantsCount === tenants.length && tenants.length > 0 ? '100% Active' : `${activeTenantsCount} / ${tenants.length}`}
              </span>
            </div>
            <div className="chart-body chart-body-donut" style={{ width: '100%', height: 220 }}>
              <div style={{ flex: 1, height: '100%' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Tooltip content={<CustomChartTooltip />} />
                    <Pie
                      data={statusChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={75}
                      paddingAngle={4}
                    >
                      {statusChartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="chart-legend-col">
                {statusChartData.map((item) => (
                  <div key={item.name} className="chart-legend-item">
                    <span className="legend-dot" style={{ backgroundColor: item.color }} />
                    <span className="legend-name">{item.name}</span>
                    <strong className="legend-val">{item.value}</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Tenants & Plans Table */}
        <section className="tenants-table-card">
          <div className="table-card-header">
            <div className="table-title-group">
              <h2>Organization Partitions</h2>
              <p>Isolated database partitions with independent portal licensing and authentication bindings.</p>
            </div>
            <div className="table-search-box">
              <Icons.Search />
              <input
                type="text"
                placeholder="Search organizations, slugs, or domains…"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          <div className="table-responsive">
            <table className="tenants-data-table">
              <thead>
                <tr>
                  <th>Organization Name & Slug</th>
                  <th>Domain & SSO Binding</th>
                  <th>Enrolled Users</th>
                  <th>Subscribed Portals</th>
                  <th>Status</th>
                  <th>Created Date</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredTenants.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="empty-table-cell">
                      {searchTerm ? 'No organizations match your search filter.' : 'No tenant partitions registered yet.'}
                    </td>
                  </tr>
                ) : (
                  filteredTenants.map((t) => (
                    <tr key={t.id}>
                      <td>
                        <div className="tenant-name-col">
                          <div className="tenant-avatar-circle">
                            {(t.name || 'T').slice(0, 2).toUpperCase()}
                          </div>
                          <div className="tenant-text-group">
                            <strong>{t.name}</strong>
                            <span className="tenant-slug-meta">
                              slug: <code>{t.slug}</code>
                            </span>
                            {t.pendingRequestsCount > 0 && (
                              <span style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                background: '#fef3c7',
                                color: '#b45309',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                padding: '2px 6px',
                                borderRadius: '4px',
                                marginTop: '4px',
                                width: 'fit-content'
                              }}>
                                ● {t.pendingRequestsCount} plan request{t.pendingRequestsCount > 1 ? 's' : ''} pending
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td>
                        {t.emailDomain ? (
                          <span className="domain-pill">@{t.emailDomain}</span>
                        ) : (
                          <span className="no-domain-text">Unbound</span>
                        )}
                      </td>

                      <td>
                        <span className="users-count-tag">
                          <strong>{t.userCount || 1}</strong> user{t.userCount === 1 ? '' : 's'}
                        </span>
                      </td>

                      <td>{getPortalBadges(t)}</td>

                      <td>
                        <span className={`status-pill status-${(t.status || 'active').toLowerCase()}`}>
                          <span className="status-dot" />
                          <span>{t.status || 'Active'}</span>
                        </span>
                      </td>

                      <td>
                        <span className="date-meta">
                          {t.createdAt
                            ? new Date(t.createdAt).toLocaleDateString(undefined, {
                                year: 'numeric',
                                month: 'short',
                                day: 'numeric',
                              })
                            : 'Nov 26, 2026'}
                        </span>
                      </td>

                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="btn-manage-plan"
                          onClick={() => setEditingTenant(t)}
                          title="Manage tenant plan & licensing"
                        >
                          <Icons.Sliders />
                          <span>Manage</span>
                          {t.pendingRequestsCount > 0 && (
                            <span style={{
                              marginLeft: '6px',
                              background: '#ef4444',
                              color: '#ffffff',
                              borderRadius: '9999px',
                              padding: '1px 6px',
                              fontSize: '0.72rem',
                              fontWeight: 700,
                            }}>
                              {t.pendingRequestsCount}
                            </span>
                          )}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Modal: Add Tenant */}
        <AddTenantModal
          open={addTenantOpen}
          onClose={() => setAddTenantOpen(false)}
          onCreated={() => {
            setAddTenantOpen(false);
            fetchTenants();
          }}
        />

        {/* Modal: Manage Tenant Plan */}
        <ManageTenantPlanModal
          open={Boolean(editingTenant)}
          tenant={editingTenant}
          onClose={() => setEditingTenant(null)}
          onUpdated={() => {
            setEditingTenant(null);
            fetchTenants();
          }}
        />
      </div>
    </LandingShell>
  );
}
