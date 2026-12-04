import { useState, useMemo } from 'react';
import { useScheduleInterviewMutation } from '@shared/services/api/recruitment';
import {
  useEmployeesQuery,
  useEmployeeReferencesQuery,
} from '@shared/services/api/employees';

export default function ScheduleInterviewModal({ isOpen, onClose, candidate, onScheduled }) {
  const [scheduleInterview, { isLoading: isScheduling }] = useScheduleInterviewMutation();
  const { data: employeesPage, isLoading: loadingEmployees } = useEmployeesQuery(
    { page: 1, pageSize: 50 },
    { skip: !isOpen }
  );
  const { data: refs = [] } = useEmployeeReferencesQuery(undefined, { skip: !isOpen });

  const [roundType, setRoundType] = useState('Technical Round 1 (Coding & Algorithms)');
  const [date, setDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  });
  const [time, setTime] = useState('14:30');
  const [duration, setDuration] = useState('60 minutes');
  const [timezone, setTimezone] = useState('IST (UTC+05:30)');
  const [meetingLink, setMeetingLink] = useState('');

  const [interviewerSearch, setInterviewerSearch] = useState('');
  const [selectedEmails, setSelectedEmails] = useState([]);
  const [customEmail, setCustomEmail] = useState('');
  const [errorMessage, setErrorMessage] = useState(null);
  const [successInfo, setSuccessInfo] = useState(null);

  const refMap = useMemo(() => {
    const map = new Map();
    if (Array.isArray(refs)) {
      for (const r of refs) map.set(r.id, r.name);
    }
    return map;
  }, [refs]);

  const directoryInterviewers = useMemo(() => {
    const items = employeesPage?.items;
    if (!Array.isArray(items)) return [];
    return items
      .filter((emp) => emp.workEmail && emp.employmentStatus === 'ACTIVE')
      .map((emp) => ({
        id: String(emp.id),
        name: `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || emp.workEmail,
        role:
          refMap.get(emp.designationId) ||
          refMap.get(emp.departmentId) ||
          emp.employeeCode ||
          '',
        email: emp.workEmail,
      }));
  }, [employeesPage, refMap]);

  const filteredInterviewers = useMemo(() => {
    if (!interviewerSearch.trim()) return directoryInterviewers;
    const q = interviewerSearch.toLowerCase();
    return directoryInterviewers.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        i.role.toLowerCase().includes(q) ||
        i.email.toLowerCase().includes(q)
    );
  }, [directoryInterviewers, interviewerSearch]);

  const toggleInterviewerEmail = (email) => {
    setSelectedEmails((prev) =>
      prev.includes(email) ? prev.filter((item) => item !== email) : [...prev, email]
    );
  };

  const addCustomEmail = () => {
    const trimmed = customEmail.trim();
    if (!trimmed) return;
    if (!selectedEmails.includes(trimmed)) {
      setSelectedEmails((prev) => [...prev, trimmed]);
    }
    setCustomEmail('');
  };

  if (!isOpen || !candidate) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage(null);

    const effectiveEmails =
      selectedEmails.length > 0
        ? selectedEmails
        : customEmail.trim()
        ? [customEmail.trim()]
        : [];

    if (effectiveEmails.length === 0) {
      setErrorMessage('Please select or enter at least one interviewer email.');
      return;
    }

    try {
      const scheduledDateTime = new Date(`${date}T${time}:00Z`).toISOString();
      const applicationId = candidate.applicationId || candidate.id;

      const payload = {
        applicationId: Number(applicationId),
        roundName: roundType,
        scheduledAt: scheduledDateTime,
        interviewerEmail: effectiveEmails[0],
        meetingLink: meetingLink.trim(),
      };

      const result = await scheduleInterview(payload).unwrap();
      setSuccessInfo(result);

      if (onScheduled) {
        onScheduled(result);
      }

      setTimeout(() => {
        setSuccessInfo(null);
        onClose();
      }, 1800);
    } catch (err) {
      setErrorMessage(
        err?.data?.message ||
          err?.message ||
          'Failed to schedule interview round. Please check server connection.'
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.55)',
        backdropFilter: 'blur(3px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: '24px',
        animation: 'fadeIn 0.15s ease',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '780px',
          background: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          boxShadow: '0 20px 40px -15px rgba(15, 23, 42, 0.25)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          maxHeight: '90vh',
        }}
      >
        {/* Modal Header */}
        <div
          style={{
            padding: '20px 24px',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: '#ffffff',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '10px',
                background: '#fef3c7',
                color: '#b45309',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '22px',
                fontWeight: 700,
              }}
            >
              📅
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, color: '#0f172a' }}>
                Schedule Interview
              </h2>
              <p style={{ margin: '3px 0 0', fontSize: '0.85rem', color: '#64748b' }}>
                {[candidate.name, candidate.role, `D-${candidate.demandId}`].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '8px',
              border: 'none',
              background: '#f1f5f9',
              color: '#64748b',
              fontSize: '18px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 600,
            }}
          >
            ✕
          </button>
        </div>

        {/* Modal Feedback Alert */}
        {errorMessage && (
          <div
            style={{
              margin: '16px 24px 0',
              padding: '12px 16px',
              background: '#fef2f2',
              border: '1px solid #fecaca',
              borderRadius: '8px',
              color: '#b91c1c',
              fontSize: '0.85rem',
            }}
          >
            ⚠️ {errorMessage}
          </div>
        )}

        {successInfo && (
          <div
            style={{
              margin: '16px 24px 0',
              padding: '12px 16px',
              background: '#ecfdf5',
              border: '1px solid #a7f3d0',
              borderRadius: '8px',
              color: '#065f46',
              fontSize: '0.85rem',
              fontWeight: 600,
            }}
          >
            ✓ Interview successfully scheduled!{successInfo.meetingLink ? ` Meeting link: ${successInfo.meetingLink}` : ''}
          </div>
        )}

        {/* Two-Column Modal Body */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
          <div
            style={{
              padding: '24px',
              overflowY: 'auto',
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '24px',
            }}
          >
            {/* Left Column: Interview Details */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, color: '#1e293b' }}>
                Interview Details
              </h3>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#64748b' }}>
                  Round Type
                </label>
                <select
                  value={roundType}
                  onChange={(e) => setRoundType(e.target.value)}
                  style={{
                    padding: '9px 12px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.9rem',
                    color: '#1e293b',
                    background: '#ffffff',
                    fontWeight: 500,
                  }}
                >
                  <option value="Technical Round 1 (Coding & Algorithms)">Technical Round 1 (Coding & Algorithms)</option>
                  <option value="Technical Round 2 (System Design)">Technical Round 2 (System Design)</option>
                  <option value="Hiring Manager / Architecture Review">Hiring Manager / Architecture Review</option>
                  <option value="Culture Fit & Team Collaboration">Culture Fit & Team Collaboration</option>
                  <option value="HR & Offer Negotiation">HR & Offer Negotiation</option>
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#64748b' }}>
                    Date
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                    style={{
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.88rem',
                      color: '#1e293b',
                    }}
                  />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#64748b' }}>
                    Time
                  </label>
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    required
                    style={{
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.88rem',
                      color: '#1e293b',
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#64748b' }}>
                    Duration
                  </label>
                  <select
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    style={{
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.88rem',
                      background: '#ffffff',
                    }}
                  >
                    <option value="30 minutes">30 minutes</option>
                    <option value="45 minutes">45 minutes</option>
                    <option value="60 minutes">60 minutes</option>
                    <option value="90 minutes">90 minutes</option>
                  </select>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#64748b' }}>
                    Time Zone
                  </label>
                  <select
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    style={{
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.88rem',
                      background: '#ffffff',
                    }}
                  >
                    <option value="IST (UTC+05:30)">IST (UTC+05:30)</option>
                    <option value="UTC (UTC+00:00)">UTC (UTC+00:00)</option>
                    <option value="EST (UTC-05:00)">EST (UTC-05:00)</option>
                    <option value="PST (UTC-08:00)">PST (UTC-08:00)</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#64748b' }}>
                  Meeting Platform / Link (Optional)
                </label>
                <input
                  type="url"
                  value={meetingLink}
                  onChange={(e) => setMeetingLink(e.target.value)}
                  placeholder="https://meet.google.com/..."
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.85rem',
                    color: '#1e293b',
                  }}
                />
                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                  Leave blank to request backend Google Meet provisioning, or paste a custom URL.
                </span>
              </div>
            </div>

            {/* Right Column: Interviewers */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, color: '#1e293b' }}>
                  Interviewers ({selectedEmails.length} selected)
                </h3>
              </div>

              {/* Manual interviewer email */}
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  type="email"
                  placeholder="Enter interviewer email..."
                  value={customEmail}
                  onChange={(e) => setCustomEmail(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomEmail();
                    }
                  }}
                  style={{
                    flex: 1,
                    padding: '8px 12px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.86rem',
                    background: '#ffffff',
                  }}
                />
                <button
                  type="button"
                  onClick={addCustomEmail}
                  style={{
                    padding: '8px 12px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    background: '#f8fafc',
                    color: '#334155',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Add
                </button>
              </div>

              {/* Search directory */}
              <input
                type="search"
                placeholder="Filter organization directory..."
                value={interviewerSearch}
                onChange={(e) => setInterviewerSearch(e.target.value)}
                style={{
                  padding: '8px 12px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.86rem',
                  background: '#f8fafc',
                }}
              />

              {/* Selected Chips */}
              {selectedEmails.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {selectedEmails.map((email) => {
                    const match = directoryInterviewers.find((d) => d.email === email);
                    return (
                      <span
                        key={email}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '4px 10px',
                          borderRadius: '999px',
                          background: '#fef3c7',
                          color: '#92400e',
                          fontSize: '0.8rem',
                          fontWeight: 600,
                        }}
                      >
                        <span>{match ? match.name : email}</span>
                        <button
                          type="button"
                          onClick={() => toggleInterviewerEmail(email)}
                          style={{
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            padding: 0,
                            color: '#92400e',
                            fontWeight: 700,
                          }}
                        >
                          ×
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}

              {/* Directory Interviewers List */}
              <div
                style={{
                  border: '1px solid #e2e8f0',
                  borderRadius: '10px',
                  overflowY: 'auto',
                  maxHeight: '220px',
                  background: '#ffffff',
                }}
              >
                {loadingEmployees ? (
                  <div style={{ padding: '16px', textAlign: 'center', color: '#64748b', fontSize: '0.84rem' }}>
                    Loading employees...
                  </div>
                ) : filteredInterviewers.length === 0 ? (
                  <div style={{ padding: '16px', textAlign: 'center', color: '#64748b', fontSize: '0.84rem' }}>
                    No matching directory employees. Add an interviewer email above.
                  </div>
                ) : (
                  filteredInterviewers.map((intv, idx) => {
                    const isChecked = selectedEmails.includes(intv.email);
                    return (
                      <div
                        key={intv.id}
                        onClick={() => toggleInterviewerEmail(intv.email)}
                        style={{
                          padding: '10px 14px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          borderTop: idx > 0 ? '1px solid #f1f5f9' : 'none',
                          background: isChecked ? '#f8fafc' : '#ffffff',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {}}
                            style={{
                              width: '16px',
                              height: '16px',
                              cursor: 'pointer',
                              accentColor: '#ea580c',
                            }}
                          />
                          <div>
                            <div style={{ fontSize: '0.88rem', fontWeight: 600, color: '#0f172a' }}>
                              {intv.name}
                            </div>
                            <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                              {[intv.role, intv.email].filter(Boolean).join(' · ')}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Modal Footer */}
          <div
            style={{
              padding: '16px 24px',
              borderTop: '1px solid #e2e8f0',
              background: '#f8fafc',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: '12px',
            }}
          >
            <button
              type="button"
              onClick={onClose}
              disabled={isScheduling}
              style={{
                padding: '9px 18px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#475569',
                fontSize: '0.9rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isScheduling}
              style={{
                padding: '9px 22px',
                borderRadius: '8px',
                border: 'none',
                background: '#ea580c',
                color: '#ffffff',
                fontSize: '0.9rem',
                fontWeight: 600,
                cursor: isScheduling ? 'not-allowed' : 'pointer',
                boxShadow: '0 2px 4px rgba(234, 88, 12, 0.25)',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              {isScheduling ? 'Scheduling Round…' : 'Schedule'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
