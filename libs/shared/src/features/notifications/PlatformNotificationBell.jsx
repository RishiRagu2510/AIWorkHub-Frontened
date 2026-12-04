import { useState, useEffect, useRef, useCallback } from 'react';
import { request } from '../../services/api/client';
import { Icon } from '../../components/Icon';

const PORTAL_DISPLAY_NAMES = {
  workspace: 'GridHub (Projects & Sprints)',
  jira: 'GridHub (Projects & Sprints)',
  employee: 'Persona (HR & Directory)',
  persona: 'Persona (HR & Directory)',
  timesheet: 'Chronos (Time & Attendance)',
  chronos: 'Chronos (Time & Attendance)',
  talentdemand: 'TalentDemand (Talent Acquisition)',
  talentgrid: 'TalentDemand (Talent Acquisition)',
  hub: 'AIWorkHub Core',
  aiworkhub: 'AIWorkHub Core',
  athenna: 'Athenna AI Copilot',
};

function formatPortalName(name) {
  if (!name) return 'Workspace Portal';
  const key = name.toLowerCase();
  return PORTAL_DISPLAY_NAMES[key] || name;
}

function timeAgo(dateString) {
  if (!dateString) return 'recently';
  const diff = Date.now() - new Date(dateString).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export default function PlatformNotificationBell() {
  const [open, setOpen] = useState(false);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [actingId, setActingId] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const menuRef = useRef(null);

  const fetchPending = useCallback(async () => {
    try {
      const res = await request('/api/platform/plan/requests/pending', { session: true });
      if (Array.isArray(res)) {
        setRequests(res);
      }
    } catch {
      // Ignore background poll errors
    }
  }, []);

  useEffect(() => {
    fetchPending();

    const interval = setInterval(fetchPending, 20000); // Poll every 20 seconds
    const handleFocus = () => fetchPending();
    const handleUpdate = () => fetchPending();

    window.addEventListener('focus', handleFocus);
    window.addEventListener('tenant-plan-updated', handleUpdate);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('tenant-plan-updated', handleUpdate);
    };
  }, [fetchPending]);

  // Click outside and escape handling
  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleApprove = async (reqItem) => {
    setActingId(reqItem.id);
    setFeedback(null);
    try {
      await request(`/api/platform/tenants/${reqItem.tenantId}/plan/requests/${reqItem.id}/approve`, {
        method: 'POST',
        session: true,
      });
      setFeedback({ type: 'success', text: `Approved ${formatPortalName(reqItem.name)} for ${reqItem.tenantName}!` });
      setRequests((prev) => prev.filter((r) => r.id !== reqItem.id));
      window.dispatchEvent(new Event('tenant-plan-updated'));
    } catch (err) {
      setFeedback({ type: 'error', text: err?.data?.error || err.message || 'Failed to approve request.' });
    } finally {
      setActingId(null);
    }
  };

  const handleDecline = async (reqItem) => {
    setActingId(reqItem.id);
    setFeedback(null);
    try {
      await request(`/api/platform/tenants/${reqItem.tenantId}/plan/requests/${reqItem.id}`, {
        method: 'DELETE',
        session: true,
      });
      setFeedback({ type: 'info', text: `Declined request from ${reqItem.tenantName}.` });
      setRequests((prev) => prev.filter((r) => r.id !== reqItem.id));
      window.dispatchEvent(new Event('tenant-plan-updated'));
    } catch (err) {
      setFeedback({ type: 'error', text: err?.data?.error || err.message || 'Failed to decline request.' });
    } finally {
      setActingId(null);
    }
  };

  const count = requests.length;

  return (
    <div className="platform-notification-wrapper" ref={menuRef} style={{ position: 'relative' }}>
      <button
        type="button"
        className="icon-button notification-trigger"
        aria-label={`Platform notifications: ${count} pending`}
        title={`Platform Notifications (${count} pending)`}
        onClick={() => {
          setOpen((prev) => !prev);
          if (!open) {
            fetchPending();
            setFeedback(null);
          }
        }}
        style={{
          position: 'relative',
          background: open ? '#eff6ff' : 'transparent',
          border: 'none',
          cursor: 'pointer',
          padding: '8px',
          borderRadius: '8px',
          color: count > 0 ? '#2563eb' : 'inherit',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name="bell" />
        {count > 0 && (
          <span
            style={{
              position: 'absolute',
              top: '2px',
              right: '2px',
              backgroundColor: '#ef4444',
              color: '#ffffff',
              fontSize: '0.68rem',
              fontWeight: 700,
              borderRadius: '9999px',
              minWidth: '18px',
              height: '18px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0 4px',
              boxShadow: '0 0 0 2px #ffffff',
            }}
          >
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 10px)',
            right: 0,
            width: '420px',
            maxWidth: '92vw',
            backgroundColor: '#ffffff',
            borderRadius: '14px',
            boxShadow: '0 20px 25px -5px rgba(15, 23, 42, 0.12), 0 8px 10px -6px rgba(15, 23, 42, 0.08)',
            border: '1px solid #e2e8f0',
            zIndex: 9999,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            maxHeight: '80vh',
            animation: 'fadeIn 0.15s ease-out',
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: '14px 18px',
              borderBottom: '1px solid #f1f5f9',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: '#fafafa',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ color: '#2563eb', display: 'flex', alignItems: 'center' }}>
                <Icon name="bell" />
              </span>
              <strong style={{ fontSize: '0.95rem', color: '#0f172a' }}>Platform Notifications</strong>
              {count > 0 && (
                <span
                  style={{
                    backgroundColor: '#dbeafe',
                    color: '#1d4ed8',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: '9999px',
                  }}
                >
                  {count} Pending
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={fetchPending}
              title="Refresh requests"
              style={{
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                color: '#64748b',
                padding: '4px',
                borderRadius: '4px',
                fontSize: '0.78rem',
                fontWeight: 600,
              }}
            >
              Refresh
            </button>
          </div>

          {/* Feedback message banner if any */}
          {feedback && (
            <div
              style={{
                padding: '10px 16px',
                fontSize: '0.82rem',
                backgroundColor:
                  feedback.type === 'success' ? '#f0fdf4' : feedback.type === 'error' ? '#fef2f2' : '#f8fafc',
                color:
                  feedback.type === 'success' ? '#15803d' : feedback.type === 'error' ? '#b91c1c' : '#334155',
                borderBottom: '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <span>{feedback.text}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'inherit', fontWeight: 700 }}
              >
                ×
              </button>
            </div>
          )}

          {/* Body */}
          <div style={{ overflowY: 'auto', flex: 1, padding: '12px' }}>
            {requests.length === 0 ? (
              <div
                style={{
                  padding: '36px 20px',
                  textAlign: 'center',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '8px',
                  color: '#64748b',
                }}
              >
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '50%',
                    backgroundColor: '#f1f5f9',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#10b981',
                    marginBottom: '4px',
                  }}
                >
                  ✓
                </div>
                <strong style={{ color: '#1e293b', fontSize: '0.92rem' }}>All Caught Up</strong>
                <p style={{ margin: 0, fontSize: '0.82rem', maxWidth: '280px', lineHeight: 1.4 }}>
                  No pending plan access or upgrade requests from tenant organizations.
                </p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {requests.map((reqItem) => {
                  const isBusy = actingId === reqItem.id;
                  const isAdd = !reqItem.isCancellation;

                  return (
                    <div
                      key={reqItem.id}
                      style={{
                        backgroundColor: '#ffffff',
                        border: '1px solid #e2e8f0',
                        borderRadius: '10px',
                        padding: '14px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
                        transition: 'border-color 0.15s ease',
                      }}
                    >
                      {/* Organization & Kind */}
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: '0.92rem', color: '#0f172a' }}>
                              {reqItem.tenantName || `Tenant ${reqItem.tenantId}`}
                            </strong>
                            <span
                              style={{
                                fontSize: '0.68rem',
                                fontWeight: 700,
                                textTransform: 'uppercase',
                                padding: '2px 6px',
                                borderRadius: '4px',
                                backgroundColor: isAdd ? '#dcfce7' : '#fee2e2',
                                color: isAdd ? '#15803d' : '#b91c1c',
                              }}
                            >
                              {isAdd ? 'Upgrade / Add' : 'Downgrade / Cancel'}
                            </span>
                          </div>
                          <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                            slug: <code>{reqItem.tenantSlug}</code> · {timeAgo(reqItem.createdAt)}
                          </span>
                        </div>
                      </div>

                      {/* Portal / Feature Requested */}
                      <div
                        style={{
                          backgroundColor: '#f8fafc',
                          border: '1px solid #f1f5f9',
                          borderRadius: '8px',
                          padding: '10px 12px',
                        }}
                      >
                        <div style={{ fontSize: '0.86rem', color: '#1e293b', fontWeight: 600 }}>
                          Requested Access to: <span style={{ color: '#2563eb' }}>{formatPortalName(reqItem.name)}</span>
                        </div>
                        <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '3px' }}>
                          By <strong>{reqItem.userName || 'Administrator'}</strong>
                        </div>
                        {reqItem.note && (
                          <div
                            style={{
                              marginTop: '6px',
                              padding: '6px 8px',
                              backgroundColor: '#ffffff',
                              border: '1px solid #e2e8f0',
                              borderRadius: '6px',
                              fontSize: '0.78rem',
                              color: '#475569',
                              fontStyle: 'italic',
                            }}
                          >
                            "{reqItem.note}"
                          </div>
                        )}
                      </div>

                      {/* Action Buttons */}
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '2px' }}>
                        <button
                          type="button"
                          onClick={() => handleDecline(reqItem)}
                          disabled={isBusy}
                          style={{
                            padding: '6px 12px',
                            background: '#f8fafc',
                            border: '1px solid #cbd5e1',
                            borderRadius: '6px',
                            fontSize: '0.78rem',
                            fontWeight: 600,
                            color: '#475569',
                            cursor: isBusy ? 'not-allowed' : 'pointer',
                          }}
                        >
                          Decline
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApprove(reqItem)}
                          disabled={isBusy}
                          style={{
                            padding: '6px 14px',
                            background: '#2563eb',
                            border: 'none',
                            borderRadius: '6px',
                            fontSize: '0.78rem',
                            fontWeight: 600,
                            color: '#ffffff',
                            cursor: isBusy ? 'not-allowed' : 'pointer',
                            boxShadow: '0 1px 2px rgba(37, 99, 235, 0.2)',
                          }}
                        >
                          {isBusy ? 'Processing…' : 'Approve Access'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer note */}
          <div
            style={{
              padding: '10px 16px',
              backgroundColor: '#f8fafc',
              borderTop: '1px solid #f1f5f9',
              fontSize: '0.74rem',
              color: '#64748b',
              textAlign: 'center',
            }}
          >
            Approving directly activates the portal for users of that tenant organization.
          </div>
        </div>
      )}
    </div>
  );
}
