import { useState, useMemo } from 'react';
import Link from '@shared/components/PortalLink';
import { Icon } from '@shared/components/Icon';
import { useAuth } from '@shared/features/auth/context';
import { getTalentDemandCapabilities } from '@shared/features/auth/talentDemandRoles';
import {
  useGetDemandsQuery,
  useGetPublishedJobsQuery,
  useDeleteDemandMutation,
  useSubmitDemandMutation,
  useApproveDemandMutation,
  useOpenDemandExternalMutation,
} from '@shared/services/api/recruitment';
import { useEmployeeReferencesQuery } from '@shared/services/api/employees';
import { useAccountsQuery, useProjectsQuery } from '@shared/services/api/api';
import CreateDemandModal from '../components/CreateDemandModal';
import BenchMatcherModal from '../components/BenchMatcherModal';
import '../talentdemand.scss';

function formatStatusLabel(status) {
  switch (status) {
    case 'PendingApproval':
      return 'Pending Approval';
    case 'InternalSearch':
      return 'Internal Search';
    case 'OpenExternal':
      return 'Open External';
    default:
      return status || 'Draft';
  }
}

function getStatusBadgeClass(status) {
  switch (status) {
    case 'Filled':
      return 'success';
    case 'OpenExternal':
      return 'info';
    case 'InternalSearch':
    case 'Approved':
      return 'warning';
    case 'Closed':
      return 'low';
    default:
      return 'medium';
  }
}

export default function OpenDemands() {
  const { session, can } = useAuth();
  const capabilities = useMemo(() => getTalentDemandCapabilities(session, can), [session, can]);

  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [trackFilter, setTrackFilter] = useState('All');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [selectedDemand, setSelectedDemand] = useState(null);
  const [editingDemand, setEditingDemand] = useState(null);
  const [benchModalState, setBenchModalState] = useState({ demand: null, tab: 'search' });
  const [actionFeedback, setActionFeedback] = useState(null);

  const { data: serverDemands, isLoading, refetch } = useGetDemandsQuery();
  const { data: publishedJobs = [] } = useGetPublishedJobsQuery();
  const postedDemandIds = useMemo(
    () => new Set((publishedJobs || []).map((j) => Number(j.demandId)).filter(Boolean)),
    [publishedJobs]
  );
  const { data: employeeRefs = [] } = useEmployeeReferencesQuery();
  const { data: gridhubAccounts = [] } = useAccountsQuery();
  const { data: gridhubProjects = [] } = useProjectsQuery();
  const [deleteDemand, { isLoading: isDeleting }] = useDeleteDemandMutation();
  const [submitDemand, { isLoading: isSubmitting }] = useSubmitDemandMutation();
  const [approveDemand, { isLoading: isApproving }] = useApproveDemandMutation();
  const [openDemandExternal, { isLoading: openingExternal }] = useOpenDemandExternalMutation();

  const handleDelete = async (demand) => {
    if (window.confirm(`Are you sure you want to delete demand "${demand.title}" (${demand.id})?`)) {
      try {
        await deleteDemand(demand.rawId).unwrap();
        if (refetch) refetch();
      } catch (err) {
        alert(err?.data?.message || err?.message || 'Failed to delete demand');
      }
    }
  };

  const handleSubmitForApproval = async (demand) => {
    try {
      await submitDemand(demand.rawId).unwrap();
      setActionFeedback(`${demand.id} submitted for approval.`);
      setTimeout(() => setActionFeedback(null), 3500);
      if (refetch) refetch();
    } catch (err) {
      alert(err?.data?.message || err?.message || 'Failed to submit demand');
    }
  };

  const handleApproveDemand = async (demand, track = 'internal') => {
    try {
      await approveDemand({
        id: demand.rawId,
        notes:
          track === 'external'
            ? 'Approved for external hiring.'
            : 'Approved for internal bench search first.',
      }).unwrap();
      if (track === 'external') {
        await openDemandExternal(demand.rawId).unwrap();
        setActionFeedback(`${demand.id} approved and opened for External Search.`);
      } else {
        setActionFeedback(`${demand.id} approved and moved to Internal Search (no interview pipeline required for bench allocation).`);
      }
      setTimeout(() => setActionFeedback(null), 4000);
      if (refetch) refetch();
    } catch (err) {
      alert(err?.data?.message || err?.message || 'Failed to approve demand');
    }
  };

  const handleOpenExternal = async (demand) => {
    try {
      await openDemandExternal(demand.rawId).unwrap();
      setActionFeedback(`${demand.id} opened for External Hiring & Public Job Posting.`);
      setTimeout(() => setActionFeedback(null), 4000);
      if (refetch) refetch();
    } catch (err) {
      alert(err?.data?.message || err?.message || 'Failed to escalate demand to external hiring');
    }
  };

  const deptNameById = useMemo(() => {
    const map = new Map();
    if (Array.isArray(employeeRefs)) {
      for (const r of employeeRefs) {
        if (r.kind === 'DEPARTMENT') map.set(r.id, r.name);
      }
    }
    return map;
  }, [employeeRefs]);

  const projectInfoById = useMemo(() => {
    const accountById = new Map();
    if (Array.isArray(gridhubAccounts)) {
      for (const a of gridhubAccounts) {
        accountById.set(String(a.id), a.name);
      }
    }
    const map = new Map();
    if (Array.isArray(gridhubProjects)) {
      for (const p of gridhubProjects) {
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
  }, [gridhubAccounts, gridhubProjects]);

  const demandsList = useMemo(() => {
    if (serverDemands && Array.isArray(serverDemands) && serverDemands.length > 0) {
      return serverDemands.map((d) => {
        const skills = (d.skills || []).map((s) => s.skillName || s).filter(Boolean);
        const status = d.status || 'Draft';
        const isInternal = status === 'InternalSearch' || status === 'Approved';
        const isExternal = status === 'OpenExternal';
        const projInfo = d.projectId ? projectInfoById.get(Number(d.projectId)) : null;
        return {
          id: `D-${d.id}`,
          rawId: d.id,
          title: d.title || 'Untitled Demand',
          description: d.description || '',
          projectId: d.projectId,
          projectLabel:
            projInfo?.label ||
            (d.accountName && d.projectName
              ? `${d.accountName} · ${d.projectName}`
              : d.projectName || d.projectTitle || d.accountName || (d.projectId ? `Project #${d.projectId}` : 'Unassigned')),
          projectAccount: projInfo?.accountName || '',
          projectName: projInfo?.projectName || '',
          skills,
          rawSkills: d.skills || [],
          departmentId: d.departmentId || '',
          department:
            d.departmentName ||
            deptNameById.get(d.departmentId) ||
            (d.departmentId ? `Dept #${d.departmentId}` : '—'),
          location: d.location || '—',
          experienceLevel: d.experienceLevel || 'Senior',
          employmentType: d.employmentType || 'FullTime',
          startDate: d.startDate || '',
          targetDate: d.targetDate || '',
          priority: d.priority || '—',
          status,
          statusLabel: formatStatusLabel(status),
          statusBadgeClass: getStatusBadgeClass(status),
          track: isExternal ? 'External' : isInternal ? 'Internal' : status,
          openings: d.headcount ?? 0,
        };
      });
    }
    return [];
  }, [serverDemands, deptNameById, projectInfoById]);

  const openRequisitionsCount = demandsList.filter((d) => d.status !== 'Filled' && d.status !== 'Closed').length;
  const internalCount = demandsList.filter((d) => d.status === 'InternalSearch' || d.status === 'Approved').length;
  const externalCount = demandsList.filter((d) => d.status === 'OpenExternal').length;
  const fulfilledCount = demandsList.filter((d) => d.status === 'Filled' || d.status === 'Closed').length;

  const filteredDemands = useMemo(() => {
    return demandsList.filter((item) => {
      if (capabilities.persona === 'RECRUITER' && item.status !== 'OpenExternal') {
        return false;
      }
      if (item.status === 'Draft' && capabilities.canApproveDemand && !capabilities.canSubmitDemand) {
        return false;
      }
      const matchSearch =
        search === '' ||
        item.title.toLowerCase().includes(search.toLowerCase()) ||
        item.id.toLowerCase().includes(search.toLowerCase()) ||
        item.projectLabel.toLowerCase().includes(search.toLowerCase()) ||
        item.skills.some((s) => s.toLowerCase().includes(search.toLowerCase())) ||
        item.department.toLowerCase().includes(search.toLowerCase());

      const matchPriority = priorityFilter === 'All' || item.priority.toLowerCase() === priorityFilter.toLowerCase();
      const matchTrack =
        trackFilter === 'All' ||
        (trackFilter === 'Internal' && (item.status === 'InternalSearch' || item.status === 'Approved')) ||
        (trackFilter === 'External' && item.status === 'OpenExternal') ||
        (trackFilter === 'Filled' && (item.status === 'Filled' || item.status === 'Closed'));

      return matchSearch && matchPriority && matchTrack;
    });
  }, [demandsList, search, priorityFilter, trackFilter]);

  const resetFilters = () => {
    setSearch('');
    setPriorityFilter('All');
    setTrackFilter('All');
  };

  return (
    <div className="talentdemand-container">
      {/* Header */}
      <div className="tg-page-header">
        <div className="tg-title-group">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <h1>Open Demands</h1>
            <span className="tg-status-badge warning" style={{ fontWeight: '700' }}>
              {isLoading ? 'Loading…' : `${filteredDemands.length} shown`}
            </span>
          </div>
          <p>Internal bench fulfillment allocates directly without interviews; external pipeline applies only to Open External demands</p>
        </div>
        <div className="tg-header-actions">
          {capabilities.canCreateDemand && (
            <button
              type="button"
              className="tg-btn-primary"
              style={{ background: '#ea580c', borderColor: '#ea580c' }}
              onClick={() => setCreateModalOpen(true)}
            >
              <Icon name="plus" /> Create Demand
            </button>
          )}
          <Link to="/talent-demand" className="tg-btn-outline">
            <Icon name="dashboard" /> {capabilities.meta.workspaceTitle}
          </Link>
          {capabilities.canViewJobs && (
            <Link to="/talent-demand/jobs" className="tg-btn-outline">
              <Icon name="folder" /> Job Postings
            </Link>
          )}
          {capabilities.canViewPipeline && (
            <Link to="/talent-demand/pipeline" className="tg-btn-outline">
              <Icon name="user" /> External Pipeline
            </Link>
          )}
        </div>
      </div>

      {actionFeedback && (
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
          ✓ {actionFeedback}
        </div>
      )}

      {/* 4 Summary Cards */}
      <section className="tg-kpi-grid">
        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Active Requisitions</span>
            <span className="tg-kpi-icon"><Icon name="folder" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">{isLoading ? '…' : openRequisitionsCount}</span>
          </div>
          <div className="tg-kpi-footer">Across internal & external tracks</div>
        </article>

        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Internal Bench Search</span>
            <span className="tg-kpi-icon"><Icon name="user" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">{isLoading ? '…' : internalCount}</span>
          </div>
          <div className="tg-kpi-footer">Direct nomination · No interviews</div>
        </article>

        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Open External</span>
            <span className="tg-kpi-icon"><Icon name="clock" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">{isLoading ? '…' : externalCount}</span>
          </div>
          <div className="tg-kpi-footer">Job postings & interview pipeline</div>
        </article>

        <article className="tg-kpi-card">
          <div className="tg-kpi-header">
            <span className="tg-kpi-label">Fulfilled</span>
            <span className="tg-kpi-icon"><Icon name="issues" /></span>
          </div>
          <div className="tg-kpi-value-row">
            <span className="tg-kpi-value">{isLoading ? '…' : fulfilledCount}</span>
          </div>
          <div className="tg-kpi-footer">Allocated / Closed</div>
        </article>
      </section>

      {/* Filter Bar */}
      <section className="tg-filter-bar" aria-label="Filter Demands">
        <div className="tg-search-input">
          <span className="tg-search-icon"><Icon name="search" /></span>
          <input
            type="search"
            placeholder="Search demands, skills, ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="tg-filter-pills">
          <span style={{ fontSize: '12px', fontWeight: '600', color: '#64748b', marginRight: '4px' }}>Track:</span>
          {['All', 'Internal', 'External', 'Filled'].map((t) => (
            <button
              key={t}
              type="button"
              className={`tg-filter-pill ${trackFilter === t ? 'active' : ''}`}
              onClick={() => setTrackFilter(t)}
            >
              {t}
            </button>
          ))}

          <span style={{ fontSize: '12px', fontWeight: '600', color: '#64748b', marginLeft: '8px', marginRight: '4px' }}>Priority:</span>
          {['All', 'Critical', 'High', 'Medium', 'Low'].map((p) => (
            <button
              key={p}
              type="button"
              className={`tg-filter-pill ${priorityFilter === p ? 'active' : ''}`}
              onClick={() => setPriorityFilter(p)}
            >
              {p}
            </button>
          ))}

          {(search || priorityFilter !== 'All' || trackFilter !== 'All') && (
            <button
              type="button"
              className="tg-filter-pill"
              style={{ color: '#ef4444', borderColor: '#fca5a5' }}
              onClick={resetFilters}
            >
              Reset Filters
            </button>
          )}
        </div>
      </section>

      {/* Demands Table */}
      <div className="tg-table-wrapper">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Title</th>
              <th>Account / Project</th>
              <th>Skills Needed</th>
              <th>Priority</th>
              <th>Workflow Status</th>
              <th style={{ textAlign: 'right' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredDemands.length === 0 ? (
              <tr>
                <td colSpan="7" style={{ textAlign: 'center', padding: '40px 16px', color: '#64748b' }}>
                  {demandsList.length === 0
                    ? 'No open demands yet. Demands created in the system will appear here.'
                    : 'No matching demands found for current filter.'}
                </td>
              </tr>
            ) : (
              filteredDemands.map((row) => {
                const isInternal = row.status === 'InternalSearch' || row.status === 'Approved';
                const isExternal = row.status === 'OpenExternal';
                const isDraft = row.status === 'Draft';
                const isPendingApproval = row.status === 'PendingApproval';
                const isFilled = row.status === 'Filled' || row.status === 'Closed';

                return (
                  <tr key={row.id}>
                    <td style={{ fontWeight: '700', color: '#64748b', fontFamily: 'monospace', whiteSpace: 'nowrap' }}>
                      {row.id}
                    </td>
                    <td style={{ minWidth: '200px' }}>
                      <button
                        type="button"
                        onClick={() => setSelectedDemand(row)}
                        style={{
                          background: 'none',
                          border: 'none',
                          padding: 0,
                          textAlign: 'left',
                          fontWeight: '600',
                          color: '#0f172a',
                          cursor: 'pointer',
                          fontSize: 'inherit',
                        }}
                        title="Click to view demand details"
                      >
                        {row.title}
                      </button>
                      {(row.department || row.location) && (
                        <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                          {[row.department, row.location].filter(Boolean).join(' · ')}
                        </div>
                      )}
                    </td>
                    <td>
                      <span
                        title={row.projectLabel}
                        style={{
                          fontSize: '12px',
                          fontWeight: 600,
                          color: row.projectId ? '#1e40af' : '#64748b',
                          background: row.projectId ? '#eff6ff' : '#f1f5f9',
                          border: `1px solid ${row.projectId ? '#bfdbfe' : '#e2e8f0'}`,
                          padding: '3px 8px',
                          borderRadius: '6px',
                          whiteSpace: 'nowrap',
                          display: 'inline-block',
                          maxWidth: '200px',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          verticalAlign: 'middle',
                        }}
                      >
                        {row.projectLabel}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                        {row.skills.length > 0 ? (
                          row.skills.map((skill) => (
                            <span key={skill} className="tg-skill-badge">
                              {skill}
                            </span>
                          ))
                        ) : (
                          <span style={{ color: '#94a3b8' }}>—</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <span className={`tg-status-badge ${row.priority.toLowerCase()}`}>
                        {row.priority}
                      </span>
                    </td>
                    <td>
                      <span className={`tg-status-badge ${row.statusBadgeClass}`}>
                        {row.statusLabel}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '8px', alignItems: 'center' }}>
                        {isDraft && capabilities.canSubmitDemand && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingDemand(row);
                                setCreateModalOpen(true);
                              }}
                              style={{
                                padding: '6px 12px',
                                fontSize: '12px',
                                background: '#eff6ff',
                                color: '#1d4ed8',
                                border: '1px solid #bfdbfe',
                                borderRadius: '8px',
                                fontWeight: 600,
                                cursor: 'pointer',
                              }}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSubmitForApproval(row)}
                              disabled={isSubmitting}
                              style={{
                                padding: '6px 12px',
                                fontSize: '12px',
                                background: '#fef3c7',
                                color: '#92400e',
                                border: '1px solid #fcd34d',
                                borderRadius: '8px',
                                fontWeight: 600,
                                cursor: 'pointer',
                              }}
                            >
                              Submit Approval
                            </button>
                          </>
                        )}

                        {isPendingApproval && capabilities.canApproveDemand && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleApproveDemand(row, 'internal')}
                              disabled={isApproving || openingExternal}
                              style={{
                                padding: '6px 12px',
                                fontSize: '12px',
                                background: '#dcfce7',
                                color: '#166534',
                                border: '1px solid #86efac',
                                borderRadius: '8px',
                                fontWeight: 600,
                                cursor: 'pointer',
                              }}
                            >
                              ✓ Approve → Internal
                            </button>
                            <button
                              type="button"
                              onClick={() => handleApproveDemand(row, 'external')}
                              disabled={isApproving || openingExternal}
                              style={{
                                padding: '6px 12px',
                                fontSize: '12px',
                                background: '#f5f3ff',
                                color: '#6d28d9',
                                border: '1px solid #ddd6fe',
                                borderRadius: '8px',
                                fontWeight: 600,
                                cursor: 'pointer',
                              }}
                            >
                              🌐 Approve → External
                            </button>
                          </>
                        )}

                        {isInternal && (
                          <>
                            {capabilities.canMatchBench && (
                              <button
                                type="button"
                                onClick={() => setBenchModalState({ demand: row, tab: 'search' })}
                                style={{
                                  padding: '6px 12px',
                                  fontSize: '12px',
                                  background: '#eff6ff',
                                  color: '#2563eb',
                                  border: '1px solid #bfdbfe',
                                  borderRadius: '8px',
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                }}
                              >
                                ⚡ Match Bench
                              </button>
                            )}
                            {(capabilities.canMatchBench || capabilities.canReviewBenchNomination) && (
                              <button
                                type="button"
                                onClick={() => setBenchModalState({ demand: row, tab: 'nominations' })}
                                style={{
                                  padding: '6px 12px',
                                  fontSize: '12px',
                                  background: '#fff7ed',
                                  color: '#c2410c',
                                  border: '1px solid #fed7aa',
                                  borderRadius: '8px',
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                }}
                              >
                                📋 Nominations
                              </button>
                            )}
                            {capabilities.canOpenExternalDemand && (
                              <button
                                type="button"
                                disabled={openingExternal}
                                onClick={() => handleOpenExternal(row)}
                                style={{
                                  padding: '6px 12px',
                                  fontSize: '12px',
                                  background: '#f5f3ff',
                                  color: '#6d28d9',
                                  border: '1px solid #ddd6fe',
                                  borderRadius: '8px',
                                  fontWeight: 600,
                                  cursor: openingExternal ? 'not-allowed' : 'pointer',
                                }}
                                title="No bench match? Open externally for job posting & interview pipeline"
                              >
                                🌐 Open External
                              </button>
                            )}
                          </>
                        )}

                        {isExternal && (
                          <>
                            {capabilities.canManageJobs && !postedDemandIds.has(Number(row.rawId)) && (
                              <Link
                                to={`/talent-demand/jobs?demandId=${row.rawId}`}
                                className="tg-btn-outline"
                                style={{ padding: '6px 12px', fontSize: '12px', whiteSpace: 'nowrap' }}
                              >
                                📢 Create Posting
                              </Link>
                            )}
                            {capabilities.canViewPipeline && (
                              <Link
                                to={`/talent-demand/pipeline?demandId=${row.rawId}`}
                                className="tg-btn-primary"
                                style={{ padding: '6px 12px', fontSize: '12px', whiteSpace: 'nowrap' }}
                              >
                                External Pipeline →
                              </Link>
                            )}
                          </>
                        )}

                        {isFilled && (
                          <button
                            type="button"
                            onClick={() => setBenchModalState({ demand: row, tab: 'nominations' })}
                            style={{
                              padding: '6px 12px',
                              fontSize: '12px',
                              background: '#ecfdf5',
                              color: '#065f46',
                              border: '1px solid #a7f3d0',
                              borderRadius: '8px',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            ✓ View Allocation
                          </button>
                        )}

                        {capabilities.canDeleteDemand && (
                          <button
                            type="button"
                            onClick={() => handleDelete(row)}
                            disabled={isDeleting}
                            title="Delete demand"
                            style={{
                              padding: '6px 10px',
                              fontSize: '12px',
                              background: '#fff1f2',
                              color: '#e11d48',
                              border: '1px solid #fecdd3',
                              borderRadius: '8px',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <CreateDemandModal
        key={editingDemand?.rawId || 'new'}
        open={createModalOpen}
        initialDemand={editingDemand}
        onClose={() => {
          setCreateModalOpen(false);
          setEditingDemand(null);
        }}
        onCreated={() => {
          setEditingDemand(null);
          refetch();
        }}
      />

      {selectedDemand && (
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
          onClick={() => setSelectedDemand(null)}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '640px',
              maxHeight: '85vh',
              overflowY: 'auto',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
              padding: '24px',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', marginBottom: '18px', paddingBottom: '14px', borderBottom: '1px solid #e2e8f0' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#ea580c', fontFamily: 'monospace' }}>
                    {selectedDemand.id}
                  </span>
                  <span style={{ padding: '2px 10px', borderRadius: '999px', background: '#fff7ed', border: '1px solid #fed7aa', color: '#c2410c', fontSize: '0.72rem', fontWeight: 700 }}>
                    {selectedDemand.statusLabel}
                  </span>
                  <span className={`tg-status-badge ${selectedDemand.priority.toLowerCase()}`}>
                    {selectedDemand.priority}
                  </span>
                </div>
                <h2 style={{ margin: '6px 0 0', fontSize: '1.3rem', fontWeight: 700, color: '#0f172a' }}>
                  {selectedDemand.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDemand(null)}
                style={{ background: '#f1f5f9', border: 'none', borderRadius: '8px', width: '32px', height: '32px', fontSize: '1rem', color: '#64748b', cursor: 'pointer', flexShrink: 0 }}
              >
                ✕
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', padding: '16px', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0', marginBottom: '18px' }}>
              {[
                ['Account / Project', selectedDemand.projectLabel],
                ['Department', selectedDemand.department || '—'],
                ['Location', selectedDemand.location || '—'],
                ['Experience Level', selectedDemand.experienceLevel || '—'],
                ['Headcount', `${selectedDemand.headcount || 1} opening${(selectedDemand.headcount || 1) > 1 ? 's' : ''}`],
                ['Priority', selectedDemand.priority],
              ].map(([label, val]) => (
                <div key={label} style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    {label}
                  </span>
                  <span style={{ fontSize: '0.88rem', fontWeight: 600, color: '#0f172a' }}>
                    {val}
                  </span>
                </div>
              ))}
            </div>

            {selectedDemand.skills?.length > 0 && (
              <div style={{ marginBottom: '16px' }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: '6px' }}>
                  Required Skills
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {selectedDemand.skills.map((sk) => (
                    <span key={sk} className="tg-skill-badge">{sk}</span>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: '6px' }}>
                Job Description
              </div>
              <div style={{ fontSize: '0.88rem', color: '#334155', lineHeight: 1.6, whiteSpace: 'pre-wrap', background: '#f8fafc', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                {selectedDemand.description || 'No description provided.'}
              </div>
            </div>
          </div>
        </div>
      )}

      <BenchMatcherModal
        open={Boolean(benchModalState.demand)}
        demand={benchModalState.demand}
        initialTab={benchModalState.tab}
        onClose={() => setBenchModalState({ demand: null, tab: 'search' })}
        onNominated={() => refetch()}
      />
    </div>
  );
}
