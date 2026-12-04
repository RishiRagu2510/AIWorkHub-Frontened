import { useState, useMemo } from 'react';
import Link from '@shared/components/PortalLink';
import { Icon } from '@shared/components/Icon';
import { useAuth } from '@shared/features/auth/context';
import { getTalentDemandCapabilities } from '@shared/features/auth/talentDemandRoles';
import {
  useGetWorkforceOverviewQuery,
  useGetDemandsQuery,
  useNominateBenchCandidateMutation,
} from '@shared/services/api/recruitment';
import {
  useEmployeeSetupUsersQuery,
  useEmployeeSetupQuery,
} from '@shared/services/api/employees';
import '../talentdemand.scss';

const AVAILABILITY_META = {
  AVAILABLE: { label: 'Available (Bench)', badge: 'success', color: '#166534', bg: '#dcfce7' },
  PARTIALLY_ALLOCATED: { label: 'Partially Allocated', badge: 'warning', color: '#92400e', bg: '#fef3c7' },
  ALLOCATED: { label: 'Fully Allocated', badge: 'info', color: '#1e40af', bg: '#dbeafe' },
};

export default function WorkforceAllocation() {
  const { session, can } = useAuth();
  const capabilities = useMemo(() => getTalentDemandCapabilities(session, can), [session, can]);

  const [search, setSearch] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState('AVAILABLE');
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [selectedEngineer, setSelectedEngineer] = useState(null);
  const [nominateDemandId, setNominateDemandId] = useState('');
  const [actionMsg, setActionMsg] = useState(null);
  const [actionErr, setActionErr] = useState(null);

  const { data: workforce, isLoading, error, refetch } = useGetWorkforceOverviewQuery();
  const { data: demands = [] } = useGetDemandsQuery();
  const { data: setupUsers = [] } = useEmployeeSetupUsersQuery();
  const { data: setupData } = useEmployeeSetupQuery();
  const [nominateBench, { isLoading: nominating }] = useNominateBenchCandidateMutation();

  const employeeOnlyEmails = useMemo(() => {
    const roleCodeById = new Map();
    for (const r of setupData?.roles || []) {
      roleCodeById.set(r.id, String(r.code || '').toUpperCase());
    }
    const allowed = new Set(['EMPLOYEE', 'DEVELOPER', 'STAFF', 'MEMBER', 'USER']);
    const emails = new Set();
    const users = Array.isArray(setupUsers) ? setupUsers : setupUsers?.items || [];
    for (const u of users) {
      const codes = (u.roleIds || []).map((id) => roleCodeById.get(id)).filter(Boolean);
      if (codes.length > 0 && codes.every((c) => allowed.has(c))) {
        if (u.email) emails.add(String(u.email).trim().toLowerCase());
      }
    }
    return emails;
  }, [setupUsers, setupData]);

  const engineers = useMemo(() => {
    const raw = workforce?.engineers || [];
    if (employeeOnlyEmails.size > 0) {
      return raw.filter((e) => employeeOnlyEmails.has(String(e.email || '').trim().toLowerCase()));
    }
    const nonEmployeePrefixes = ['admin@', 'tamanager@', 'recruiter@', 'portfoliomanager', 'interviewer@'];
    return raw.filter((e) => {
      const email = String(e.email || '').trim().toLowerCase();
      return !nonEmployeePrefixes.some((prefix) => email.startsWith(prefix));
    });
  }, [workforce, employeeOnlyEmails]);

  const kpiStats = useMemo(() => {
    const total = engineers.length;
    const available = engineers.filter((e) => e.availabilityStatus === 'AVAILABLE').length;
    const partial = engineers.filter((e) => e.availabilityStatus === 'PARTIALLY_ALLOCATED').length;
    const allocated = engineers.filter((e) => e.availabilityStatus === 'ALLOCATED').length;
    return { total, available, partial, allocated };
  }, [engineers]);

  const internalOpenDemands = useMemo(
    () =>
      (Array.isArray(demands) ? demands : []).filter(
        (d) => d.status === 'InternalSearch' || d.status === 'Approved'
      ),
    [demands]
  );

  const departments = useMemo(() => {
    const set = new Set();
    for (const e of engineers) {
      if (e.department) set.add(e.department);
    }
    return Array.from(set).sort();
  }, [engineers]);

  const filteredEngineers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return engineers.filter((e) => {
      const matchSearch =
        q === '' ||
        (e.name || '').toLowerCase().includes(q) ||
        (e.email || '').toLowerCase().includes(q) ||
        (e.employeeCode || '').toLowerCase().includes(q) ||
        (e.designation || '').toLowerCase().includes(q) ||
        (e.department || '').toLowerCase().includes(q) ||
        (e.skills || []).some((s) => (s.skillName || '').toLowerCase().includes(q)) ||
        (e.allocatedProjects || []).some((p) => (p.projectName || '').toLowerCase().includes(q));

      const matchAvail = availabilityFilter === 'All' || e.availabilityStatus === availabilityFilter;
      const matchDept = departmentFilter === 'All' || e.department === departmentFilter;
      return matchSearch && matchAvail && matchDept;
    });
  }, [engineers, search, availabilityFilter, departmentFilter]);

  const handleNominate = async (e) => {
    e.preventDefault();
    if (!selectedEngineer || !nominateDemandId) return;
    setActionErr(null);
    setActionMsg(null);
    try {
      const matchedSkillsStr = (selectedEngineer.skills || [])
        .map((s) => s.skillName)
        .filter(Boolean)
        .slice(0, 6)
        .join(', ');
      await nominateBench({
        demandId: Number(nominateDemandId),
        employeeId: selectedEngineer.employeeId,
        employeeName: selectedEngineer.name,
        employeeEmail: selectedEngineer.email,
        matchScore: 85,
        matchedSkills: matchedSkillsStr || 'Internal Engineer Match',
      }).unwrap();
      setActionMsg(
        `${selectedEngineer.name} nominated to Demand D-${nominateDemandId}. Review under Open Demands → 📋 Nominations.`
      );
      setNominateDemandId('');
    } catch (err) {
      setActionErr(err?.data?.message || err?.message || 'Failed to nominate engineer.');
    }
  };

  return (
    <div className="talentdemand-container">
      {/* Header */}
      <div className="tg-page-header">
        <div className="tg-title-group">
          <span className="tg-badge-tag">Resource Allocation & Bench</span>
          <h1>Workforce & Allocations</h1>
          <p>Live engineer utilization across GridHub projects and available bench talent</p>
        </div>
        <div className="tg-header-actions">
          <button type="button" className="tg-btn-outline" onClick={() => refetch()}>
            ↻ Refresh Data
          </button>
          <Link to="/talent-demand/skills-heatmap" className="tg-btn-outline">
            <Icon name="chart" /> Skills Heatmap
          </Link>
          <Link to="/talent-demand/demands" className="tg-btn-primary">
            <Icon name="folder" /> Open Demands
          </Link>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <section className="tg-kpi-grid">
        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Total Employees</span>
            <span className="tg-kpi-icon"><Icon name="user" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">{isLoading ? '…' : kpiStats.total}</span>
            <span className="tg-kpi-subtext">Active workforce</span>
          </div>
          <div className="tg-kpi-footer">Synced with Persona HRIS</div>
        </article>

        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Available (Bench)</span>
            <span className="tg-kpi-icon"><Icon name="user" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">{isLoading ? '…' : kpiStats.available}</span>
            <span className="tg-kpi-subtext">
              {kpiStats.total > 0 ? `${Math.round((kpiStats.available / kpiStats.total) * 100)}% capacity` : '0% capacity'}
            </span>
          </div>
          <div className="tg-kpi-footer">0% active project load</div>
        </article>

        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Partially Allocated</span>
            <span className="tg-kpi-icon"><Icon name="clock" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">{isLoading ? '…' : kpiStats.partial}</span>
            <span className="tg-kpi-subtext">1–99% utilized</span>
          </div>
          <div className="tg-kpi-footer">Shared capacity available</div>
        </article>

        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Fully Allocated</span>
            <span className="tg-kpi-icon"><Icon name="folder" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">{isLoading ? '…' : kpiStats.allocated}</span>
            <span className="tg-kpi-subtext">100% billable</span>
          </div>
          <div className="tg-kpi-footer">Assigned to active GridHub projects</div>
        </article>
      </section>

      {/* Filters & Search Bar */}
      {/* Filter & Search Toolbar Card */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '12px',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '12px',
          padding: '10px 14px',
          marginBottom: '16px',
          boxShadow: '0 1px 2px rgba(15, 23, 42, 0.03)',
        }}
      >
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {[
            { key: 'All', label: `All (${engineers.length})` },
            { key: 'AVAILABLE', label: `Bench (${engineers.filter((e) => e.availabilityStatus === 'AVAILABLE').length})` },
            { key: 'ALLOCATED', label: `Allocated (${engineers.filter((e) => e.availabilityStatus === 'ALLOCATED').length})` },
          ].map((tab) => {
            const active = availabilityFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setAvailabilityFilter(tab.key)}
                style={{
                  padding: '6px 14px',
                  borderRadius: '999px',
                  border: active ? '1px solid #fcd34d' : '1px solid #e2e8f0',
                  background: active ? '#fef3c7' : '#ffffff',
                  color: active ? '#92400e' : '#475569',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'nowrap', alignItems: 'center' }}>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, skill, or project…"
            style={{
              padding: '7px 12px',
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              fontSize: '0.84rem',
              width: '220px',
            }}
          />

          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            style={{
              padding: '7px 12px',
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              fontSize: '0.84rem',
              background: '#ffffff',
            }}
          >
            <option value="All">All Departments</option>
            {departments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>

          {(search || availabilityFilter !== 'All' || departmentFilter !== 'All') && (
            <button
              type="button"
              className="tg-btn-outline"
              onClick={() => {
                setSearch('');
                setAvailabilityFilter('All');
                setDepartmentFilter('All');
              }}
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="tg-table-card">

        {error ? (
          <div style={{ padding: '28px', textAlign: 'center', color: '#b91c1c' }}>
            Unable to load workforce data ({error?.data?.message || error?.message || 'Error'}).
          </div>
        ) : isLoading ? (
          <div style={{ padding: '36px', textAlign: 'center', color: '#64748b' }}>Loading workforce roster…</div>
        ) : filteredEngineers.length === 0 ? (
          <div style={{ padding: '36px', textAlign: 'center', color: '#64748b' }}>No engineers match your filters.</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="tg-table">
              <thead>
                <tr>
                  <th>Engineer</th>
                  <th>Role & Department</th>
                  <th>Skills</th>
                  <th>Allocated Projects</th>
                  <th>Utilization</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredEngineers.map((eng) => {
                  const meta = AVAILABILITY_META[eng.availabilityStatus] || AVAILABILITY_META.AVAILABLE;
                  return (
                    <tr key={eng.employeeId}>
                      <td>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>{eng.name}</div>
                        <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                          {eng.employeeCode} · {eng.email}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: '#1e293b', fontSize: '0.86rem' }}>
                          {eng.designation || 'Engineer'}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                          {[eng.department || 'Unassigned', eng.location, `${eng.experienceYears}y exp`]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', maxWidth: '240px' }}>
                          {(eng.skills || []).slice(0, 4).map((sk) => (
                            <span key={sk.skillName} className="tg-skill-badge">
                              {sk.skillName}
                            </span>
                          ))}
                          {(eng.skills || []).length > 4 && (
                            <span className="tg-skill-badge">+{eng.skills.length - 4}</span>
                          )}
                        </div>
                      </td>
                      <td>
                        {(eng.allocatedProjects || []).length === 0 ? (
                          <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Unassigned (Bench)</span>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            {eng.allocatedProjects.map((p) => (
                              <span
                                key={`${p.projectId}-${p.percentage}`}
                                style={{
                                  display: 'inline-block',
                                  padding: '3px 8px',
                                  borderRadius: '6px',
                                  background: '#f1f5f9',
                                  fontSize: '0.77rem',
                                  fontWeight: 600,
                                  color: '#334155',
                                }}
                              >
                                {p.projectName} ({p.percentage}%)
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ minWidth: '130px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: '4px' }}>
                            <span style={{ fontWeight: 700, color: meta.color }}>{eng.allocationPercentage}%</span>
                            <span
                              style={{
                                padding: '1px 7px',
                                borderRadius: '999px',
                                background: meta.bg,
                                color: meta.color,
                                fontWeight: 700,
                                fontSize: '0.7rem',
                              }}
                            >
                              {meta.label}
                            </span>
                          </div>
                          <div style={{ height: '6px', borderRadius: '999px', background: '#e2e8f0', overflow: 'hidden' }}>
                            <div
                              style={{
                                width: `${Math.min(100, eng.allocationPercentage)}%`,
                                height: '100%',
                                background: eng.allocationPercentage >= 100 ? '#2563eb' : eng.allocationPercentage > 0 ? '#d97706' : '#16a34a',
                              }}
                            />
                          </div>
                        </div>
                      </td>
                      <td>
                        <Link
                          to={`/employees/${eng.employeeId}`}
                          style={{
                            display: 'inline-block',
                            padding: '6px 12px',
                            borderRadius: '8px',
                            border: '1px solid #cbd5e1',
                            background: '#ffffff',
                            color: '#0f172a',
                            fontSize: '0.8rem',
                            fontWeight: 600,
                            textDecoration: 'none',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          Profile
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Engineer Details & Quick Internal Demand Nomination Modal */}
      {selectedEngineer && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '20px',
          }}
          onClick={() => setSelectedEngineer(null)}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '580px',
              maxHeight: '88vh',
              overflowY: 'auto',
              padding: '24px 26px',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h2 style={{ margin: 0, color: '#0f172a', fontSize: '1.2rem' }}>{selectedEngineer.name}</h2>
                <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: '0.85rem' }}>
                  {[selectedEngineer.designation, selectedEngineer.department, selectedEngineer.email].filter(Boolean).join(' · ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEngineer(null)}
                style={{
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  borderRadius: '8px',
                  width: '32px',
                  height: '32px',
                  cursor: 'pointer',
                  fontWeight: 700,
                }}
              >
                ✕
              </button>
            </div>

            {actionMsg && (
              <div style={{ padding: '10px 12px', borderRadius: '8px', background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', fontSize: '0.84rem', fontWeight: 600 }}>
                ✓ {actionMsg}
              </div>
            )}
            {actionErr && (
              <div style={{ padding: '10px 12px', borderRadius: '8px', background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: '0.84rem', fontWeight: 600 }}>
                {actionErr}
              </div>
            )}

            <div>
              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                Skill Inventory
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {(selectedEngineer.skills || []).map((sk) => (
                  <span key={sk.skillName} className="tg-skill-badge">
                    {sk.skillName} · L{sk.proficiency} ({sk.yearsOfExperience}y)
                  </span>
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                Active GridHub Allocations ({selectedEngineer.allocationPercentage}%)
              </div>
              {(selectedEngineer.allocatedProjects || []).length === 0 ? (
                <p style={{ margin: 0, fontSize: '0.84rem', color: '#64748b' }}>
                  Currently unallocated on bench — eligible for immediate project assignment.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {selectedEngineer.allocatedProjects.map((p) => (
                    <div
                      key={`${p.projectId}-${p.percentage}`}
                      style={{
                        padding: '8px 12px',
                        borderRadius: '8px',
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '0.84rem',
                      }}
                    >
                      <strong>{p.projectName}</strong>
                      <span>{p.percentage}% allocated</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {selectedEngineer.allocationPercentage < 100 && capabilities.canNominateBench && (
              <form
                onSubmit={handleNominate}
                style={{
                  padding: '14px',
                  borderRadius: '10px',
                  background: '#fff7ed',
                  border: '1px solid #fed7aa',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#9a3412' }}>
                  Nominate for an Open Internal Demand
                </div>
                {internalOpenDemands.length === 0 ? (
                  <p style={{ margin: 0, fontSize: '0.82rem', color: '#7c2d12' }}>
                    No demands are currently in Internal Search / Approved status.
                  </p>
                ) : (
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <select
                      value={nominateDemandId}
                      onChange={(e) => setNominateDemandId(e.target.value)}
                      required
                      style={{
                        flex: 1,
                        padding: '8px 10px',
                        borderRadius: '8px',
                        border: '1px solid #fdba74',
                        background: '#ffffff',
                        fontSize: '0.85rem',
                      }}
                    >
                      {internalOpenDemands.map((d) => (
                        <option key={d.id} value={d.id}>
                          D-{d.id}: {d.title}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      disabled={nominating}
                      style={{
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
                      {nominating ? 'Nominating…' : 'Nominate'}
                    </button>
                  </div>
                )}
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
