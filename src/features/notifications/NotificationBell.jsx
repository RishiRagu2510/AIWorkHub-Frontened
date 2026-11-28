import { useEffect, useRef, useState, useCallback } from 'react';
import { useDispatch } from 'react-redux';
import Link from '../../components/PortalLink';
import { HubConnectionBuilder, LogLevel } from '@microsoft/signalr';
import {
  api,
  useNotificationsQuery,
  useUnreadNotificationsQuery,
  useReadNotificationMutation,
  useReadAllNotificationsMutation,
} from '../../services/api/api';
import { apiBase, getAccessToken, request } from '../../services/api/client';
import { useAuth } from '../auth/context';
import { liveQueryOptions } from '../../services/api/live';
import { QueryState, Pagination, ErrorState, EmptyState } from '../../components/common';
import { Icon } from '../../components/Icon';
import { dateTime } from '../../utils/format';
import { startInboxStream } from './inboxStream';
import { describeNotification, notificationTarget, notificationTitle, timeAgo } from './notificationPresentation';
import './NotificationToast.css';

function playNotificationChime() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, now);
    osc.frequency.setValueAtTime(880, now + 0.1);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  } catch {}
}

export default function NotificationBell() {
  const dispatch = useDispatch();
  const { session } = useAuth();
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [connectionState, setConnectionState] = useState('Live notifications connected');
  const [planRequests, setPlanRequests] = useState([]);
  const [actingPlanId, setActingPlanId] = useState(null);
  const [planFeedback, setPlanFeedback] = useState(null);
  const ref = useRef(null);
  const trigger = useRef(null);
  const [toastNotification, setToastNotification] = useState(null);
  const prevCountRef = useRef(null);

  useEffect(() => {
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        Notification.requestPermission().catch(() => {});
      } catch {}
    }
  }, []);

  const isOwner = Boolean(
    session?.user?.isPlatformOwner ||
    session?.user?.email === 'rc.gamer.2510@gmail.com' ||
    session?.user?.role === 'OWNER' ||
    (Array.isArray(session?.user?.roles) && session.user.roles.includes('OWNER'))
  );

  const fetchPlanRequests = useCallback(async () => {
    if (!isOwner) return;
    try {
      const res = await request('/api/platform/plan/requests/pending', { session: true });
      if (Array.isArray(res)) setPlanRequests(res);
      else setPlanRequests([]);
    } catch {
      setPlanRequests([]);
    }
  }, [isOwner]);

  useEffect(() => {
    if (!isOwner) return;
    fetchPlanRequests();
    const interval = setInterval(fetchPlanRequests, 15000);
    const handleFocus = () => fetchPlanRequests();
    const handleUpdate = () => fetchPlanRequests();

    window.addEventListener('focus', handleFocus);
    window.addEventListener('tenant-plan-updated', handleUpdate);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('tenant-plan-updated', handleUpdate);
    };
  }, [isOwner, fetchPlanRequests]);

  const handleApprovePlan = async (reqItem) => {
    setActingPlanId(reqItem.id);
    setPlanFeedback(null);
    try {
      await request(`/api/platform/tenants/${reqItem.tenantId}/plan/requests/${reqItem.id}/approve`, {
        method: 'POST',
        session: true,
      });
      setPlanFeedback({ type: 'success', text: `Approved request for ${reqItem.tenantName}!` });
      setPlanRequests((prev) => prev.filter((r) => r.id !== reqItem.id));
      window.dispatchEvent(new Event('tenant-plan-updated'));
    } catch (err) {
      setPlanFeedback({ type: 'error', text: err?.data?.error || err.message || 'Failed to approve.' });
    } finally {
      setActingPlanId(null);
    }
  };

  const handleDeclinePlan = async (reqItem) => {
    setActingPlanId(reqItem.id);
    setPlanFeedback(null);
    try {
      await request(`/api/platform/tenants/${reqItem.tenantId}/plan/requests/${reqItem.id}`, {
        method: 'DELETE',
        session: true,
      });
      setPlanFeedback({ type: 'info', text: `Declined request from ${reqItem.tenantName}.` });
      setPlanRequests((prev) => prev.filter((r) => r.id !== reqItem.id));
      window.dispatchEvent(new Event('tenant-plan-updated'));
    } catch (err) {
      setPlanFeedback({ type: 'error', text: err?.data?.error || err.message || 'Failed to decline.' });
    } finally {
      setActingPlanId(null);
    }
  };
  const count = useUnreadNotificationsQuery(undefined, liveQueryOptions);
  const inbox = useNotificationsQuery(
    { page, pageSize: 20, unreadOnly },
    { ...liveQueryOptions, skip: !open, refetchOnMountOrArgChange: true },
  );
  const [read, reading] = useReadNotificationMutation();
  const [readAll, readingAll] = useReadAllNotificationsMutation();
  useEffect(() => {
    let refresh;
    const tags = new Set();
    const connection = new HubConnectionBuilder()
      .withUrl(`${apiBase}/hubs/notifications`, { accessTokenFactory: getAccessToken })
      .withAutomaticReconnect()
      .configureLogging(LogLevel.None)
      .build();
    const stop = startInboxStream(
      connection,
      (event) => {
        if (event?.changed) {
          tags.add('Notifications');
          tags.add('Timesheets');
        }
        if (event?.issuesChanged) ['Issues', 'Issue'].forEach((tag) => tags.add(tag));
        if (!refresh)
          refresh = setTimeout(() => {
            refresh = null;
            dispatch(api.util.invalidateTags([...tags]));
            tags.clear();
          }, 150);
      },
      setConnectionState,
    );
    return () => {
      clearTimeout(refresh);
      stop();
    };
  }, [dispatch]);

  useEffect(() => {
    const unread = count.data?.unreadCount || 0;
    if (prevCountRef.current !== null && unread > prevCountRef.current) {
      playNotificationChime();

      request('/api/notifications?page=1&pageSize=1&unreadOnly=true', { session: true })
        .then((res) => {
          const newest = res?.items?.[0];
          if (newest) {
            const look = describeNotification(newest);
            const title = notificationTitle(newest);
            const target = notificationTarget(newest);
            setToastNotification({
              id: newest.id,
              symbol: look.symbol,
              label: look.label,
              title: title,
              target: target,
              portal: look.portal,
            });

            if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
              try {
                new Notification(`AIWorkHub: ${look.label}`, {
                  body: title,
                  icon: '/favicon.ico',
                });
              } catch {}
            }
          }
        })
        .catch(() => {});
    }
    prevCountRef.current = unread;
  }, [count.data?.unreadCount]);

  useEffect(() => {
    if (!toastNotification) return;
    const t = setTimeout(() => setToastNotification(null), 7000);
    return () => clearTimeout(t);
  }, [toastNotification]);
  useEffect(() => {
    if (!open) return;
    const dismiss = (event) => {
      if (!ref.current?.contains(event.target)) setOpen(false);
    };
    const escape = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  const total = (count.error ? 0 : (count.data?.unreadCount || 0)) + planRequests.length;
  return (
    <div className="notification-menu" ref={ref}>
      <button
        ref={trigger}
        className="notification-trigger"
        aria-label={total ? `Notifications, ${total} unread` : 'Notifications'}
        aria-expanded={open}
        aria-controls={open ? 'notification-inbox' : undefined}
        onClick={() => {
          setOpen(!open);
          count.refetch();
          fetchPlanRequests();
        }}
      >
        <Icon name="bell" />
        {total > 0 && <span>{total > 99 ? '99+' : total}</span>}
      </button>
      {open && (
        <section id="notification-inbox" className="notification-inbox" aria-label="Notifications">
          <header className="section-header">
            <h2>Notifications</h2>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <Link
                to="/notifications"
                className="button-link"
                style={{ fontSize: '0.8125rem' }}
                onClick={() => setOpen(false)}
              >
                View all
              </Link>
              <button
                onClick={() => {
                  setOpen(false);
                  trigger.current?.focus();
                }}
              >
                Close
              </button>
            </div>
          </header>
          <div className="notification-controls">
            <label>
              <input
                name="unreadOnly"
                type="checkbox"
                checked={unreadOnly}
                onChange={(e) => {
                  setUnreadOnly(e.target.checked);
                  setPage(1);
                }}
              />
              Unread only
            </label>
            <button disabled={readingAll.isLoading || !total} onClick={() => readAll()}>
              Mark all read
            </button>
            <button
              disabled={inbox.isFetching}
              onClick={() => {
                inbox.refetch();
                count.refetch();
                fetchPlanRequests();
              }}
            >
              Refresh
            </button>
          </div>
          <p className="hint notification-connection">{connectionState}</p>
          <ErrorState error={reading.error || readingAll.error || count.error} />

          {/* Platform Owner Pending Plan Requests */}
          {planRequests && planRequests.length > 0 && (
            <div style={{
              margin: '8px 12px 12px',
              padding: '12px 14px',
              background: '#eff6ff',
              border: '1.5px solid #bfdbfe',
              borderRadius: '10px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{
                    width: '18px',
                    height: '18px',
                    borderRadius: '50%',
                    background: '#2563eb',
                    color: '#ffffff',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                    {planRequests.length}
                  </span>
                  <strong style={{ fontSize: '0.86rem', color: '#1e3a8a' }}>
                    Plan & Access Requests
                  </strong>
                </div>
                <span style={{ fontSize: '0.7rem', fontWeight: 600, color: '#2563eb', background: '#dbeafe', padding: '2px 6px', borderRadius: '4px' }}>
                  Owner Review
                </span>
              </div>

              {planFeedback && (
                <div style={{
                  padding: '6px 10px',
                  borderRadius: '6px',
                  fontSize: '0.78rem',
                  background: planFeedback.type === 'success' ? '#dcfce7' : '#fee2e2',
                  color: planFeedback.type === 'success' ? '#15803d' : '#b91c1c',
                }}>
                  {planFeedback.text}
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {planRequests.map((reqItem) => {
                  const isBusy = actingPlanId === reqItem.id;
                  const isAdd = !reqItem.isCancellation;
                  return (
                    <div
                      key={reqItem.id}
                      style={{
                        background: '#ffffff',
                        border: '1px solid #dbeafe',
                        borderRadius: '8px',
                        padding: '10px 12px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <strong style={{ fontSize: '0.88rem', color: '#0f172a' }}>{reqItem.tenantName}</strong>
                        <span style={{
                          fontSize: '0.65rem',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          padding: '1px 5px',
                          borderRadius: '4px',
                          background: isAdd ? '#dcfce7' : '#fee2e2',
                          color: isAdd ? '#15803d' : '#b91c1c',
                        }}>
                          {isAdd ? 'Upgrade' : 'Cancel'}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.82rem', color: '#2563eb', fontWeight: 600 }}>
                        Requested: {reqItem.name?.toUpperCase() === 'TIMESHEET' ? 'Chronos (Time & Attendance)' :
                                   reqItem.name?.toUpperCase() === 'EMPLOYEE' ? 'Persona (HR Directory)' :
                                   reqItem.name?.toUpperCase() === 'WORKSPACE' ? 'GridHub (Projects)' :
                                   reqItem.name?.toUpperCase() === 'ATHENNA' ? 'Athenna AI Copilot' : reqItem.name}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: '#64748b' }}>
                        By {reqItem.userName || 'Tenant Admin'} · {timeAgo(reqItem.createdAt)}
                      </div>
                      {reqItem.note && (
                        <div style={{ fontSize: '0.75rem', color: '#475569', background: '#f8fafc', padding: '4px 8px', borderRadius: '4px', fontStyle: 'italic' }}>
                          "{reqItem.note}"
                        </div>
                      )}

                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px', marginTop: '4px' }}>
                        <button
                          type="button"
                          onClick={() => handleDeclinePlan(reqItem)}
                          disabled={isBusy}
                          style={{
                            padding: '4px 10px',
                            background: '#f1f5f9',
                            border: '1px solid #cbd5e1',
                            borderRadius: '5px',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            color: '#475569',
                            cursor: isBusy ? 'not-allowed' : 'pointer',
                          }}
                        >
                          Decline
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApprovePlan(reqItem)}
                          disabled={isBusy}
                          style={{
                            padding: '4px 12px',
                            background: '#16a34a',
                            border: 'none',
                            borderRadius: '5px',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            color: '#ffffff',
                            cursor: isBusy ? 'not-allowed' : 'pointer',
                          }}
                        >
                          {isBusy ? 'Saving…' : 'Approve Access'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          <QueryState query={inbox}>
            {inbox.data?.items.length ? (
              <ul>
                {inbox.data.items.map((item) => {
                  const look = describeNotification(item);
                  return (
                    <li key={item.id} className={`notification-item tone-${look.tone}${item.readAt ? '' : ' notification-unread'}`}>
                      <span className="notification-icon" aria-hidden="true">
                        {look.symbol}
                      </span>
                      <div className="notification-main">
                        <div className="notification-meta">
                          <small>{look.label}</small>
                          <time dateTime={item.createdAt} title={dateTime(item.createdAt)}>
                            {timeAgo(item.createdAt)}
                          </time>
                        </div>
                        <Link
                          to={notificationTarget(item)}
                          onClick={() => {
                            if (!item.readAt) read(item.id);
                            setOpen(false);
                          }}
                        >
                          {notificationTitle(item)}
                        </Link>
                        {item.rejectionReason && <p className="notification-reason">{item.rejectionReason}</p>}
                      </div>
                      {!item.readAt && (
                        <button className="notification-read" disabled={reading.isLoading} onClick={() => read(item.id)}>
                          Mark read
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyState
                title={unreadOnly ? 'All caught up' : 'No notifications'}
                variant="notifications"
              >
                {unreadOnly ? 'No unread notifications to review.' : 'Activity and assignments will appear here.'}
              </EmptyState>
            )}
            <Pagination data={inbox.data} busy={inbox.isFetching} onPage={setPage} />
          </QueryState>
        </section>
      )}
      {toastNotification && (
        <aside
          className="live-notification-toast"
          role="status"
          aria-live="polite"
        >
          <div className="live-toast-content">
            <span className="live-toast-icon">{toastNotification.symbol}</span>
            <div className="live-toast-body">
              <span className="live-toast-label">{toastNotification.label}</span>
              <p className="live-toast-title">{toastNotification.title}</p>
            </div>
            <Link
              to={toastNotification.target}
              className="live-toast-action"
              onClick={() => {
                read(toastNotification.id);
                setToastNotification(null);
              }}
            >
              View
            </Link>
            <button
              type="button"
              className="live-toast-close"
              aria-label="Dismiss notification"
              onClick={() => setToastNotification(null)}
            >
              ✕
            </button>
          </div>
        </aside>
      )}
    </div>
  );
}
