import { useMemo, useState } from 'react';
import Link from '@shared/components/PortalLink';
import { Icon } from '@shared/components/Icon';
import { useAuth } from '@shared/features/auth/context';
import {
  useEmployeeQuery,
  useEmployeeReferencesQuery,
  useEmployeeSectionQuery,
  useEmployeeProjectsQuery,
} from '@shared/services/api/employees';
import {
  useGetDemandsQuery,
  useNominateBenchCandidateMutation,
} from '@shared/services/api/recruitment';
import '../talentdemand.scss';

export default function EmployeeWorkforceWorkspace() {
  const { session } = useAuth();
  const userId = session?.user?.id;
  const [appliedIds, setAppliedIds] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  const { data: me, isLoading: meLoading } = useEmployeeQuery('me');
  const { data: refs = [] } = useEmployeeReferencesQuery();
  const { data: mySkills = [] } = useEmployeeSectionQuery(
    { id: me?.id, section: 'skills' },
    { skip: !me?.id }
  );
  const { data: myProjects = [], isLoading: projectsLoading } = useEmployeeProjectsQuery(userId, {
    skip: !userId,
  });
  const { data: demands = [], isLoading: demandsLoading } = useGetDemandsQuery();
  const [nominateBenchCandidate, { isLoading: applying }] = useNominateBenchCandidateMutation();

  const refMap = useMemo(() => {
    const map = new Map();
    if (Array.isArray(refs)) {
      for (const r of refs) map.set(r.id, r.name);
    }
    return map;
  }, [refs]);

  const skillNameSet = useMemo(() => {
    const set = new Set();
    for (const s of Array.isArray(mySkills) ? mySkills : []) {
      const name = String(s.skillName || s.name || refMap.get(s.skillId) || '').trim().toLowerCase();
      if (name) set.add(name);
    }
    return set;
  }, [mySkills, refMap]);

  // Employees only see Internal demands (InternalSearch / Approved)
  const internalOpportunities = useMemo(() => {
    return (Array.isArray(demands) ? demands : [])
      .filter((d) => d.status === 'InternalSearch' || d.status === 'Approved')
      .map((d) => {
        const reqSkills = (d.skills || []).map((s) => s.skillName || s).filter(Boolean);
        const matched = reqSkills.filter((sk) => skillNameSet.has(sk.toLowerCase()));
        return { ...d, reqSkills, matchedCount: matched.length, matched };
      })
      .sort((a, b) => b.matchedCount - a.matchedCount);
  }, [demands, skillNameSet]);

  const displayName = me
    ? `${me.firstName || ''} ${me.lastName || ''}`.trim()
    : session?.user?.name || session?.user?.email || 'Employee';

  const departmentName = me?.departmentId ? refMap.get(me.departmentId) || '—' : '—';
  const designationName = me?.designationId ? refMap.get(me.designationId) || '—' : '—';

  const handleApply = async (opp) => {
    setErrorMsg(null);
    setFeedback(null);
    if (!me?.id) {
      setErrorMsg('Your employee profile is not linked yet. Contact your administrator.');
      return;
    }
    try {
      const matchScore =
        opp.reqSkills.length > 0
          ? Math.round((opp.matchedCount / opp.reqSkills.length) * 100)
          : 75;
      await nominateBenchCandidate({
        demandId: opp.id,
        employeeId: me.id,
        employeeName: displayName,
        employeeEmail: me.workEmail || session?.user?.email || '',
        matchScore,
        matchedSkills: opp.matched.join(', ') || 'Internal Employee Application',
      }).unwrap();
      setAppliedIds((prev) => (prev.includes(opp.id) ? prev : [...prev, opp.id]));
      setFeedback(`Applied to D-${opp.id} (${opp.title}). Your Portfolio Manager & TA team can now review your application.`);
      setTimeout(() => setFeedback(null), 5000);
    } catch (err) {
      const msg = err?.data?.message || err?.message || 'Unable to apply for this internal demand.';
      if (String(msg).toLowerCase().includes('already')) {
        setAppliedIds((prev) => (prev.includes(opp.id) ? prev : [...prev, opp.id]));
      }
      setErrorMsg(msg);
    }
  };

  return (
    <div className="talentdemand-container">
      <div className="tg-page-header">
        <div className="tg-title-group">
          <span className="tg-badge-tag">Employee Workforce Portal</span>
          <h1>My Workforce Hub</h1>
          <p>View your personal profile, assigned projects, and apply to open internal demands</p>
        </div>
        <div className="tg-header-actions">
          <Link to="/profile" className="tg-btn-outline">
            <Icon name="user" /> Full Profile in Persona
          </Link>
          <Link to="/talent-demand/opportunities" className="tg-btn-primary">
            <Icon name="issues" /> Internal Opportunities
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
      <section className="tg-kpi-grid" aria-label="Employee Workforce Summary">
        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Assigned Projects</span>
            <span className="tg-kpi-icon"><Icon name="folder" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">{projectsLoading ? '…' : myProjects.length}</span>
            <span className="tg-kpi-subtext">Active assignments</span>
          </div>
          <div className="tg-kpi-footer">Synced from GridHub projects</div>
        </article>

        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Verified Skills</span>
            <span className="tg-kpi-icon"><Icon name="chart" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">{meLoading ? '…' : mySkills.length}</span>
            <span className="tg-kpi-subtext">On employee profile</span>
          </div>
          <div className="tg-kpi-footer">Used for internal role matching</div>
        </article>

        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Internal Demands</span>
            <span className="tg-kpi-icon"><Icon name="issues" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">{demandsLoading ? '…' : internalOpportunities.length}</span>
            <span className="tg-kpi-subtext">Open for internal apply</span>
          </div>
          <div className="tg-kpi-footer">Direct internal mobility track</div>
        </article>

        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Applications Sent</span>
            <span className="tg-kpi-icon"><Icon name="file" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">{appliedIds.length}</span>
            <span className="tg-kpi-subtext">This session</span>
          </div>
          <div className="tg-kpi-footer">Reviewed by Portfolio Manager</div>
        </article>
      </section>

      <section className="tg-split-grid">
        {/* Left: Personal Profile & Assigned Projects */}
        <div className="tg-panel">
          <div className="tg-panel-header">
            <div>
              <h2>Profile & Project Assignments</h2>
              <p>Your workforce identity, skills, and active GridHub project allocations</p>
            </div>
            <span className="tg-status-badge info">{me?.employeeCode || 'Profile'}</span>
          </div>

          <div
            style={{
              padding: '14px 16px',
              borderRadius: '10px',
              border: '1px solid var(--theme-border, #e2e8f0)',
              background: 'var(--theme-background, #f8fafc)',
              marginBottom: '16px',
            }}
          >
            <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>{displayName}</div>
            <div style={{ fontSize: '13px', color: '#64748b', marginTop: '2px' }}>
              {[designationName, departmentName, me?.workEmail || session?.user?.email]
                .filter((v) => v && v !== '—')
                .join(' · ')}
            </div>

            {mySkills.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '10px' }}>
                {mySkills.slice(0, 10).map((s, idx) => (
                  <span key={s.id || idx} className="tg-skill-badge">
                    {s.skillName || s.name || refMap.get(s.skillId) || `Skill #${s.skillId}`}
                  </span>
                ))}
              </div>
            )}
          </div>

          <h3 style={{ fontSize: '14px', fontWeight: 600, margin: '0 0 10px', color: '#1e293b' }}>
            Assigned Projects ({myProjects.length})
          </h3>

          {projectsLoading ? (
            <div style={{ padding: '16px', color: '#64748b', fontSize: '13px' }}>Loading project assignments…</div>
          ) : myProjects.length === 0 ? (
            <div style={{ padding: '18px', borderRadius: '8px', border: '1px dashed #cbd5e1', color: '#64748b', fontSize: '13px' }}>
              You are currently available on the bench with no active project allocations.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {myProjects.map((proj) => (
                <div
                  key={proj.id || proj.projectId}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid var(--theme-border, #e2e8f0)',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '14px', fontWeight: 600 }}>
                      {proj.projectName || proj.name || proj.key || `Project #${proj.id}`}
                    </div>
                    {proj.accountName && (
                      <div style={{ fontSize: '12px', color: '#64748b' }}>{proj.accountName}</div>
                    )}
                  </div>
                  <span className="tg-status-badge success">{proj.status || 'Active'}</span>
                </div>
              ))}
            </div>
          )}

          <div
            style={{
              marginTop: '18px',
              paddingTop: '14px',
              borderTop: '1px solid var(--theme-border, #e2e8f0)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <Link to="/timesheets/my" style={{ fontSize: '13px', fontWeight: 600, color: '#475569', textDecoration: 'none' }}>
              My Timesheets →
            </Link>
            <Link to="/profile" style={{ fontSize: '13px', fontWeight: 600, color: '#b45309', textDecoration: 'none' }}>
              Update Skills in Persona →
            </Link>
          </div>
        </div>

        {/* Right: Internal Demands Open for Application */}
        <div className="tg-panel">
          <div className="tg-panel-header">
            <div>
              <h2>Internal Opportunities</h2>
              <p>Only Internal Search demands are shown here — apply directly for project allocation</p>
            </div>
            <span className="tg-status-badge warning">{internalOpportunities.length} open</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {demandsLoading ? (
              <div style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>Loading internal demands…</div>
            ) : internalOpportunities.length === 0 ? (
              <div style={{ padding: '28px', textAlign: 'center', color: '#64748b' }}>
                No internal demands are open right now.
              </div>
            ) : (
              internalOpportunities.slice(0, 5).map((opp) => {
                const isApplied = appliedIds.includes(opp.id);
                return (
                  <div
                    key={opp.id}
                    style={{
                      padding: '12px 14px',
                      borderRadius: '8px',
                      border: '1px solid var(--theme-border, #e2e8f0)',
                      background: 'var(--theme-background, #f8fafc)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <strong style={{ fontSize: '14px', color: '#0f172a' }}>
                        D-{opp.id} · {opp.title}
                      </strong>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        {opp.matchedCount > 0 && (
                          <span className="tg-status-badge success">{opp.matchedCount} skill match</span>
                        )}
                        <button
                          type="button"
                          disabled={applying || isApplied}
                          onClick={() => handleApply(opp)}
                          style={{
                            padding: '5px 12px',
                            borderRadius: '8px',
                            border: isApplied ? '1px solid #a7f3d0' : 'none',
                            background: isApplied ? '#ecfdf5' : '#ea580c',
                            color: isApplied ? '#065f46' : '#ffffff',
                            fontSize: '12px',
                            fontWeight: 600,
                            cursor: applying || isApplied ? 'default' : 'pointer',
                          }}
                        >
                          {isApplied ? '✓ Applied' : 'Apply'}
                        </button>
                      </div>
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748b' }}>
                      {[opp.location, opp.experienceLevel, opp.headcount ? `${opp.headcount} openings` : null]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                    {opp.reqSkills.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                        {opp.reqSkills.slice(0, 5).map((sk) => (
                          <span key={sk} className="tg-skill-badge">
                            {sk}
                          </span>
                        ))}
                      </div>
                    )}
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
            <span style={{ fontSize: '12px', color: '#64748b' }}>Internal mobility only</span>
            <Link to="/talent-demand/opportunities" style={{ fontSize: '13px', fontWeight: 600, color: '#b45309', textDecoration: 'none' }}>
              Browse all internal demands →
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
