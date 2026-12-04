import { useMemo, useState } from 'react';
import Link from '@shared/components/PortalLink';
import { Icon } from '@shared/components/Icon';
import { useAuth } from '@shared/features/auth/context';
import {
  useGetDemandsQuery,
  useNominateBenchCandidateMutation,
} from '@shared/services/api/recruitment';
import {
  useEmployeeQuery,
  useEmployeeReferencesQuery,
} from '@shared/services/api/employees';
import '../talentdemand.scss';

export default function OpportunitiesBoard() {
  const { session } = useAuth();
  const [search, setSearch] = useState('');
  const [appliedIds, setAppliedIds] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  const { data: me } = useEmployeeQuery('me');
  const { data: demands = [], isLoading: demandsLoading } = useGetDemandsQuery();
  const { data: employeeRefs = [] } = useEmployeeReferencesQuery();
  const [nominateBenchCandidate, { isLoading: applying }] = useNominateBenchCandidateMutation();

  const deptById = useMemo(() => {
    const map = new Map();
    if (Array.isArray(employeeRefs)) {
      for (const r of employeeRefs) {
        if (r.kind === 'DEPARTMENT') map.set(r.id, r.name);
      }
    }
    return map;
  }, [employeeRefs]);

  // Employees only see Internal demands (InternalSearch / Approved)
  const internalPositions = useMemo(() => {
    return (Array.isArray(demands) ? demands : [])
      .filter((d) => d.status === 'InternalSearch' || d.status === 'Approved')
      .map((d) => ({
        rawId: d.id,
        id: `D-${d.id}`,
        title: d.title || 'Open Role',
        department: d.departmentName || deptById.get(d.departmentId) || 'General',
        location: d.location || 'Remote',
        experienceLevel: d.experienceLevel || '—',
        headcount: d.headcount ?? 1,
        skills: (d.skills || []).map((s) => s.skillName || s).filter(Boolean),
        description: d.description || '',
      }));
  }, [demands, deptById]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return internalPositions.filter((p) => {
      return (
        q === '' ||
        p.title.toLowerCase().includes(q) ||
        p.department.toLowerCase().includes(q) ||
        p.skills.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [internalPositions, search]);

  const handleApply = async (opp) => {
    setErrorMsg(null);
    setFeedback(null);
    if (!me?.id) {
      setErrorMsg('Your employee profile is not linked yet. Contact your administrator.');
      return;
    }
    const employeeName = `${me.firstName || ''} ${me.lastName || ''}`.trim() || session?.user?.name || session?.user?.email || 'Employee';
    try {
      await nominateBenchCandidate({
        demandId: opp.rawId,
        employeeId: me.id,
        employeeName,
        employeeEmail: me.workEmail || session?.user?.email || '',
        matchScore: 80,
        matchedSkills: opp.skills.slice(0, 5).join(', ') || 'Internal Employee Application',
      }).unwrap();
      setAppliedIds((prev) => (prev.includes(opp.rawId) ? prev : [...prev, opp.rawId]));
      setFeedback(`Applied to ${opp.id} (${opp.title}). Your Portfolio Manager & TA team can now review your application.`);
      setTimeout(() => setFeedback(null), 5000);
    } catch (err) {
      const msg = err?.data?.message || err?.message || 'Unable to apply for this internal demand.';
      if (String(msg).toLowerCase().includes('already')) {
        setAppliedIds((prev) => (prev.includes(opp.rawId) ? prev : [...prev, opp.rawId]));
      }
      setErrorMsg(msg);
    }
  };

  return (
    <div className="talentdemand-container">
      <div className="tg-page-header">
        <div className="tg-title-group">
          <span className="tg-badge-tag">Internal Mobility & Careers</span>
          <h1>Internal Opportunities</h1>
          <p>Only Internal Search demands are visible here — apply directly for project allocation</p>
        </div>
        <div className="tg-header-actions">
          <Link to="/talent-demand" className="tg-btn-outline">
            <Icon name="dashboard" /> Back to My Hub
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

      <section className="tg-filter-bar" aria-label="Filter Opportunities">
        <div className="tg-search-input">
          <span className="tg-search-icon"><Icon name="search" /></span>
          <input
            type="search"
            placeholder="Search internal demands, skills, departments..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <span className="tg-status-badge success">Internal Search Only ({filtered.length})</span>
      </section>

      <div className="tg-panel">
        <div className="tg-panel-header">
          <div>
            <h2>Open Internal Demands</h2>
            <p>Submit your interest to be reviewed directly by the Portfolio Manager (no external interviews required)</p>
          </div>
          <span className="tg-status-badge info">{filtered.length} shown</span>
        </div>

        {demandsLoading ? (
          <div style={{ padding: '32px', textAlign: 'center', color: '#64748b' }}>Loading internal demands…</div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: '32px', textAlign: 'center', color: '#64748b' }}>
            No internal demands match your current filter.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '16px' }}>
            {filtered.map((opp) => {
              const isApplied = appliedIds.includes(opp.rawId);
              return (
                <article
                  key={opp.id}
                  style={{
                    padding: '18px',
                    borderRadius: '12px',
                    border: '1px solid var(--theme-border, #e2e8f0)',
                    background: 'var(--theme-background, #f8fafc)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '12px',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                      <strong style={{ fontSize: '1rem', color: '#0f172a' }}>{opp.title}</strong>
                      <span className="tg-status-badge success">Internal Search</span>
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                      {opp.id} · {opp.department} · {opp.location} · {opp.experienceLevel}
                    </div>
                    {opp.description && (
                      <p style={{ fontSize: '13px', color: '#475569', margin: '10px 0 0', lineHeight: 1.45 }}>
                        {opp.description.length > 150 ? `${opp.description.slice(0, 150)}…` : opp.description}
                      </p>
                    )}
                  </div>

                  {opp.skills.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                      {opp.skills.map((sk) => (
                        <span key={sk} className="tg-skill-badge">
                          {sk}
                        </span>
                      ))}
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '6px' }}>
                    <button
                      type="button"
                      disabled={applying || isApplied}
                      onClick={() => handleApply(opp)}
                      style={{
                        padding: '7px 16px',
                        borderRadius: '8px',
                        border: isApplied ? '1px solid #a7f3d0' : 'none',
                        background: isApplied ? '#ecfdf5' : '#ea580c',
                        color: isApplied ? '#065f46' : '#ffffff',
                        fontSize: '0.84rem',
                        fontWeight: 600,
                        cursor: applying || isApplied ? 'default' : 'pointer',
                      }}
                    >
                      {isApplied ? '✓ Applied' : 'Apply for Role'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
