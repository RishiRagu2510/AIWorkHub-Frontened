import { useState, useEffect } from 'react';
import { request } from '../services/api/client';

const PORTAL_OPTIONS = [
  { id: 'workspace', name: 'GridHub', desc: 'Projects, sprints, boards & issues', tag: 'tag-gridhub' },
  { id: 'employee', name: 'Persona', desc: 'Employee directory, profiles & leave', tag: 'tag-persona' },
  { id: 'timesheet', name: 'Chronos', desc: 'Timecards, worklogs & approvals', tag: 'tag-chronos' },
  { id: 'talentdemand', name: 'TalentDemand', desc: 'Talent acquisition, open demands & candidate pipelines', tag: 'tag-talentdemand' },
  { id: 'hub', name: 'AIWorkHub', desc: 'Central workspace hub & Athenna AI', tag: 'tag-hub' },
];

export default function ManageTenantPlanModal({ open, onClose, tenant, onUpdated, onPlanUpdated }) {
  const [portals, setPortals] = useState([]);
  const [athennaEnabled, setAthennaEnabled] = useState(false);
  const [requests, setRequests] = useState([]);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const notifyUpdated = () => {
    if (onUpdated) onUpdated();
    if (onPlanUpdated) onPlanUpdated();
  };

  useEffect(() => {
    if (tenant && open) {
      // First fetch the latest plan directly from the server to avoid stale tenant props
      request(`/api/platform/tenants/${tenant.id}/plan`, { session: true })
        .then((planRes) => {
          if (planRes && Array.isArray(planRes.portals)) {
            setPortals(planRes.portals);
            if (Array.isArray(planRes.features)) {
              setAthennaEnabled(planRes.features.includes('athenna'));
            }
          } else {
            const currentPortals = Array.isArray(tenant.portals) ? tenant.portals : ['workspace', 'jira'];
            setPortals(currentPortals);
            const currentFeatures = Array.isArray(tenant.features) ? tenant.features : [];
            setAthennaEnabled(currentFeatures.includes('athenna'));
          }
        })
        .catch(() => {
          const currentPortals = Array.isArray(tenant.portals) ? tenant.portals : ['workspace', 'jira'];
          setPortals(currentPortals);
          const currentFeatures = Array.isArray(tenant.features) ? tenant.features : [];
          setAthennaEnabled(currentFeatures.includes('athenna'));
        });

      setError(null);

      // Fetch pending plan change requests for this tenant
      setLoadingRequests(true);
      request(`/api/platform/tenants/${tenant.id}/plan/requests`, { session: true })
        .then((res) => {
          if (Array.isArray(res)) setRequests(res);
          else setRequests([]);
        })
        .catch(() => setRequests([]))
        .finally(() => setLoadingRequests(false));
    }
  }, [tenant, open]);

  const handleApproveRequest = async (requestId) => {
    try {
      setSaving(true);
      setError(null);
      await request(`/api/platform/tenants/${tenant.id}/plan/requests/${requestId}/approve`, {
        method: 'POST',
        session: true,
      });

      // Refresh requests and tenant plan
      const updatedReqs = await request(`/api/platform/tenants/${tenant.id}/plan/requests`, { session: true }).catch(() => []);
      setRequests(Array.isArray(updatedReqs) ? updatedReqs : []);

      const updatedPlan = await request(`/api/platform/tenants/${tenant.id}/plan`, { session: true }).catch(() => null);
      if (updatedPlan?.portals) setPortals(updatedPlan.portals);
      if (updatedPlan?.features) setAthennaEnabled(updatedPlan.features.includes('athenna'));

      notifyUpdated();
    } catch (err) {
      setError(err?.data?.error || err.message || 'Failed to approve request.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeclineRequest = async (requestId) => {
    try {
      setSaving(true);
      setError(null);
      await request(`/api/platform/tenants/${tenant.id}/plan/requests/${requestId}`, {
        method: 'DELETE',
        session: true,
      });

      setRequests((prev) => prev.filter((r) => r.id !== requestId));
      notifyUpdated();
    } catch (err) {
      setError(err?.data?.error || err.message || 'Failed to decline request.');
    } finally {
      setSaving(false);
    }
  };

  if (!open || !tenant) return null;

  const togglePortal = (portalId) => {
    setPortals((prev) => {
      const exists = prev.some((p) => p.toLowerCase() === portalId.toLowerCase());
      if (exists) {
        if (prev.length <= 1) {
          setError('At least one portal must remain enabled for the organization.');
          return prev;
        }
        setError(null);
        return prev.filter((p) => p.toLowerCase() !== portalId.toLowerCase());
      } else {
        setError(null);
        return [...prev, portalId];
      }
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (portals.length === 0) {
      setError('Please select at least one portal for this organization.');
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const features = athennaEnabled ? ['athenna'] : ['none'];
      await request(`/api/platform/tenants/${tenant.id}/plan`, {
        method: 'PUT',
        session: true,
        body: {
          portals,
          features,
        },
      });

      window.dispatchEvent(new CustomEvent('tenant-plan-updated'));
      notifyUpdated();
      onClose();
    } catch (err) {
      setError(err?.data?.error || err.message || 'Failed to update tenant plan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.65)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: '16px',
        backdropFilter: 'blur(3px)',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div
        style={{
          background: '#ffffff',
          borderRadius: '16px',
          width: '100%',
          maxWidth: '560px',
          maxHeight: '90vh',
          overflowY: 'auto',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
          padding: '28px',
          display: 'flex',
          flexDirection: 'column',
          gap: '20px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: '#6366f1', letterSpacing: '0.05em' }}>
                Plan & Subscription Control
              </span>
            </div>
            <h2 style={{ fontSize: '1.35rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>
              Manage Plan: {tenant.name}
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: '0.86rem', color: '#64748b' }}>
              Slug: <code style={{ background: '#f1f5f9', padding: '2px 6px', borderRadius: '4px' }}>{tenant.slug}</code>
              {tenant.emailDomain && (
                <> · Domain: <code style={{ background: '#f1f5f9', padding: '2px 6px', borderRadius: '4px' }}>{tenant.emailDomain}</code></>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            style={{
              background: 'transparent',
              border: 'none',
              fontSize: '1.4rem',
              color: '#94a3b8',
              cursor: 'pointer',
              lineHeight: 1,
              padding: '4px',
            }}
          >
            ×
          </button>
        </div>

        {error && (
          <div
            style={{
              padding: '12px 14px',
              backgroundColor: '#fef2f2',
              border: '1px solid #fecaca',
              borderRadius: '8px',
              color: '#b91c1c',
              fontSize: '0.86rem',
            }}
          >
            {error}
          </div>
        )}

        {/* Pending Requests Alert & One-Click Review */}
        {requests && requests.length > 0 && (
          <div
            style={{
              background: '#eff6ff',
              border: '1.5px solid #bfdbfe',
              borderRadius: '12px',
              padding: '14px 16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '20px',
                    height: '20px',
                    borderRadius: '50%',
                    background: '#2563eb',
                    color: '#ffffff',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                  }}
                >
                  {requests.length}
                </span>
                <strong style={{ fontSize: '0.9rem', color: '#1e3a8a' }}>
                  Pending Plan & Access Requests
                </strong>
              </div>
              <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#2563eb', background: '#dbeafe', padding: '2px 8px', borderRadius: '4px' }}>
                Owner Review
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {requests.map((req) => (
                <div
                  key={req.id}
                  style={{
                    background: '#ffffff',
                    border: '1px solid #dbeafe',
                    borderRadius: '8px',
                    padding: '12px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span
                        style={{
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          padding: '2px 6px',
                          borderRadius: '4px',
                          background: req.kind === 'add' ? '#dcfce7' : '#fee2e2',
                          color: req.kind === 'add' ? '#15803d' : '#b91c1c',
                        }}
                      >
                        {req.kind === 'add' ? 'Add / Upgrade' : 'Remove / Cancel'}
                      </span>
                      <strong style={{ fontSize: '0.88rem', color: '#0f172a' }}>
                        {req.name?.toUpperCase()}
                      </strong>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '3px' }}>
                      Requested by {req.userName || 'Tenant Admin'}
                      {req.createdAt && ` · ${new Date(req.createdAt).toLocaleDateString()}`}
                    </div>
                    {req.note && (
                      <div style={{ fontSize: '0.78rem', color: '#334155', background: '#f8fafc', padding: '4px 8px', borderRadius: '4px', marginTop: '4px', fontStyle: 'italic' }}>
                        "{req.note}"
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
                    <button
                      type="button"
                      onClick={() => handleApproveRequest(req.id)}
                      disabled={saving}
                      style={{
                        padding: '6px 12px',
                        background: '#16a34a',
                        border: 'none',
                        borderRadius: '6px',
                        color: '#ffffff',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        cursor: saving ? 'not-allowed' : 'pointer',
                      }}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeclineRequest(req.id)}
                      disabled={saving}
                      style={{
                        padding: '6px 12px',
                        background: '#f8fafc',
                        border: '1px solid #cbd5e1',
                        borderRadius: '6px',
                        color: '#64748b',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        cursor: saving ? 'not-allowed' : 'pointer',
                      }}
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.88rem', fontWeight: 600, color: '#334155', marginBottom: '8px' }}>
              Subscribed Workspace Portals
            </label>
            <p style={{ margin: '0 0 12px', fontSize: '0.8rem', color: '#64748b' }}>
              Enable or disable portal access for users belonging to this tenant organization.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {PORTAL_OPTIONS.map((opt) => {
                const isSelected = portals.some((p) => p.toLowerCase() === opt.id.toLowerCase());
                return (
                  <label
                    key={opt.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '12px 14px',
                      borderRadius: '10px',
                      border: `1.5px solid ${isSelected ? '#3b82f6' : '#e2e8f0'}`,
                      background: isSelected ? '#eff6ff' : '#ffffff',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => togglePortal(opt.id)}
                        style={{ width: '17px', height: '17px', accentColor: '#2563eb', cursor: 'pointer' }}
                      />
                      <div>
                        <strong style={{ fontSize: '0.9rem', color: '#1e293b', display: 'block' }}>{opt.name}</strong>
                        <span style={{ fontSize: '0.78rem', color: '#64748b' }}>{opt.desc}</span>
                      </div>
                    </div>
                    <span
                      style={{
                        fontSize: '0.74rem',
                        fontWeight: 600,
                        padding: '3px 8px',
                        borderRadius: '6px',
                        background: isSelected ? '#dbeafe' : '#f1f5f9',
                        color: isSelected ? '#1d4ed8' : '#64748b',
                      }}
                    >
                      {isSelected ? 'Enabled' : 'Disabled'}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '16px' }}>
            <label style={{ display: 'block', fontSize: '0.88rem', fontWeight: 600, color: '#334155', marginBottom: '8px' }}>
              AI Tools & Add-Ons
            </label>
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px 14px',
                borderRadius: '10px',
                border: `1.5px solid ${athennaEnabled ? '#8b5cf6' : '#e2e8f0'}`,
                background: athennaEnabled ? '#f5f3ff' : '#ffffff',
                cursor: 'pointer',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <input
                  type="checkbox"
                  checked={athennaEnabled}
                  onChange={(e) => setAthennaEnabled(e.target.checked)}
                  style={{ width: '17px', height: '17px', accentColor: '#7c3aed', cursor: 'pointer' }}
                />
                <div>
                  <strong style={{ fontSize: '0.9rem', color: '#1e293b', display: 'block' }}>Athenna AI Copilot</strong>
                  <span style={{ fontSize: '0.78rem', color: '#64748b' }}>AI chat assistant, autonomous issue triage & agent tools</span>
                </div>
              </div>
              <span
                style={{
                  fontSize: '0.74rem',
                  fontWeight: 600,
                  padding: '3px 8px',
                  borderRadius: '6px',
                  background: athennaEnabled ? '#ede9fe' : '#f1f5f9',
                  color: athennaEnabled ? '#6d28d9' : '#64748b',
                }}
              >
                {athennaEnabled ? 'Included' : 'Off'}
              </span>
            </label>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '12px', borderTop: '1px solid #f1f5f9', paddingTop: '16px' }}>
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              style={{
                padding: '9px 18px',
                background: '#f8fafc',
                border: '1px solid #cbd5e1',
                borderRadius: '8px',
                fontSize: '0.88rem',
                fontWeight: 600,
                color: '#475569',
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              style={{
                padding: '9px 20px',
                background: '#2563eb',
                border: 'none',
                borderRadius: '8px',
                fontSize: '0.88rem',
                fontWeight: 600,
                color: '#ffffff',
                cursor: saving ? 'not-allowed' : 'pointer',
                opacity: saving ? 0.75 : 1,
                boxShadow: '0 2px 4px rgba(37, 99, 235, 0.25)',
              }}
            >
              {saving ? 'Updating Plan…' : 'Save Plan Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
