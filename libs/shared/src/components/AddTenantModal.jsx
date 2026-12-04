import { useState, useEffect } from 'react';
import { request } from '../services/api/client';
import '../styles/add-tenant-modal.scss';

// SVG Icons
const Icons = {
  Building: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="4" y="2" width="16" height="20" rx="2" ry="2" />
      <path d="M9 22v-4h6v4" />
      <path d="M8 6h.01" />
      <path d="M16 6h.01" />
      <path d="M8 10h.01" />
      <path d="M16 10h.01" />
      <path d="M8 14h.01" />
      <path d="M16 14h.01" />
    </svg>
  ),
  Link: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  ),
  Mail: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </svg>
  ),
  Globe: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="2" y1="12" x2="22" y2="12" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </svg>
  ),
  User: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  ),
  Clock: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  ),
  ChevronDown: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="6 9 12 15 18 9" />
    </svg>
  ),
  Check: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  ),
  Close: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  ),
  Spinner: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="animate-spin" style={{ animation: 'spin 1s linear infinite' }}>
      <circle cx="12" cy="12" r="10" strokeOpacity="0.25" stroke="currentColor" />
      <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" />
    </svg>
  ),
  // Portal Icons
  GridHub: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
    </svg>
  ),
  Chronos: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 15 15" />
    </svg>
  ),
  Persona: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  TalentDemand: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  AIWorkHub: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
      <path d="M5 3v4" />
      <path d="M19 17v4" />
    </svg>
  )
};

const PORTAL_DEFINITIONS = [
  {
    id: 'workspace',
    name: 'GridHub (Workspace)',
    desc: 'Projects, sprints & task boards',
    iconClass: 'icon-workspace',
    IconComp: Icons.GridHub
  },
  {
    id: 'timesheet',
    name: 'Chronos (Timesheets)',
    desc: 'Time tracking, logs & attendance',
    iconClass: 'icon-timesheet',
    IconComp: Icons.Chronos
  },
  {
    id: 'employee',
    name: 'Persona (Employees)',
    desc: 'HR directory, careers & skills',
    iconClass: 'icon-employee',
    IconComp: Icons.Persona
  },
  {
    id: 'talentdemand',
    name: 'TalentDemand (Talent)',
    desc: 'Talent acquisition & demands',
    iconClass: 'icon-talentdemand',
    IconComp: Icons.TalentDemand
  },
  {
    id: 'hub',
    name: 'AIWorkHub (Athenna AI)',
    desc: 'AI copilot, knowledge & agents',
    iconClass: 'icon-hub',
    IconComp: Icons.AIWorkHub
  }
];

export default function AddTenantModal({ open, onClose, onCreated }) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [manualSlug, setManualSlug] = useState(false);
  const [emailDomain, setEmailDomain] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminName, setAdminName] = useState('');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [locale, setLocale] = useState('en-IN');
  const [portals, setPortals] = useState(['workspace', 'timesheet', 'employee', 'talentdemand', 'hub']);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successData, setSuccessData] = useState(null);

  // Auto-slugify based on organization name
  useEffect(() => {
    if (!manualSlug && name) {
      setSlug(
        name
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
      );
    }
  }, [name, manualSlug]);

  // Reset state when opening
  useEffect(() => {
    if (open) {
      setName('');
      setSlug('');
      setManualSlug(false);
      setEmailDomain('');
      setAdminEmail('');
      setAdminName('');
      setTimezone('Asia/Kolkata');
      setLocale('en-IN');
      setPortals(['workspace', 'timesheet', 'employee', 'talentdemand', 'hub']);
      setError('');
      setSuccessData(null);
      setLoading(false);
    }
  }, [open]);

  // Handle Escape key to close
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !loading) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, loading, onClose]);

  if (!open) return null;

  const togglePortal = (portalId) => {
    setPortals((prev) =>
      prev.includes(portalId) ? prev.filter((p) => p !== portalId) : [...prev, portalId]
    );
  };

  const toggleAllPortals = () => {
    if (portals.length === PORTAL_DEFINITIONS.length) {
      setPortals([]);
    } else {
      setPortals(PORTAL_DEFINITIONS.map((p) => p.id));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const payload = {
        name: name.trim(),
        slug: slug.trim(),
        emailDomain: emailDomain.trim() || null,
        adminEmail: adminEmail.trim() || null,
        adminName: adminName.trim() || null,
        timezone,
        locale,
        portals,
        features: []
      };

      const result = await request('/api/platform/tenants', {
        method: 'POST',
        body: payload
      });

      setSuccessData(result);
      if (onCreated) onCreated(result);
    } catch (err) {
      setError(err?.message || err?.error || 'Failed to create tenant. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="tenant-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-tenant-modal-title"
      onClick={onClose}
    >
      <div
        className="tenant-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="tenant-modal-header">
          <div className="tenant-header-left">
            <div className="tenant-header-icon" aria-hidden="true">
              <Icons.Building />
            </div>
            <div className="tenant-header-titles">
              <div className="tenant-title-row">
                <h2 id="add-tenant-modal-title" className="tenant-modal-title">
                  Add New Tenant
                </h2>
                <span className="tenant-badge-pill">Enterprise</span>
              </div>
              <p className="tenant-modal-subtitle">
                Provision an isolated organization with standard roles, directories, and policies.
              </p>
            </div>
          </div>
          <button
            type="button"
            className="tenant-close-btn"
            onClick={onClose}
            aria-label="Close dialog"
            disabled={loading}
          >
            <Icons.Close />
          </button>
        </div>

        {/* Modal Body */}
        <div className="tenant-modal-body">
          {successData ? (
            <div className="tenant-success-view">
              <div className="tenant-success-icon-badge" aria-hidden="true">
                <Icons.Check />
              </div>
              <h3 className="tenant-success-title">Organization Provisioned</h3>
              <p className="tenant-success-subtitle">
                <strong>{successData.name}</strong> has been successfully registered with isolated tenant storage.
              </p>

              <div className="tenant-summary-card">
                <div className="tenant-summary-row">
                  <span className="tenant-summary-label">Tenant ID</span>
                  <span className="tenant-code-badge">#{successData.tenantId}</span>
                </div>
                <div className="tenant-summary-row">
                  <span className="tenant-summary-label">Identifier (Slug)</span>
                  <span className="tenant-code-badge">{successData.slug}</span>
                </div>
                <div className="tenant-summary-row">
                  <span className="tenant-summary-label">Email Domain</span>
                  <span className="tenant-summary-val">{successData.emailDomain || '—'}</span>
                </div>
                <div className="tenant-summary-row">
                  <span className="tenant-summary-label">Primary Admin</span>
                  <span className="tenant-summary-val">
                    {successData.adminEmail ? `${successData.adminEmail} (ADMIN)` : 'System Default'}
                  </span>
                </div>
                <div className="tenant-summary-row">
                  <span className="tenant-summary-label">Provisioned Portals</span>
                  <div className="tenant-portals-pills">
                    {successData.portals?.map((p) => (
                      <span key={p} className="tenant-pill">
                        {p}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'center', gap: '10px' }}>
                <button
                  type="button"
                  className="tenant-btn-submit"
                  onClick={onClose}
                  style={{ minWidth: '120px', justifyContent: 'center' }}
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form id="add-tenant-form" onSubmit={handleSubmit}>
              {error && (
                <div className="tenant-error-banner" role="alert">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
                  <span>{error}</span>
                </div>
              )}

              {/* Section 1: Organization Identity */}
              <div className="tenant-form-section">
                <div className="tenant-section-header">
                  <span className="tenant-section-title">Organization Identity</span>
                </div>

                <div className="tenant-field">
                  <label htmlFor="tenant-org-name" className="tenant-label">
                    Organization Name <span className="tenant-required">*</span>
                  </label>
                  <div className="tenant-input-wrap">
                    <span className="tenant-input-icon">
                      <Icons.Building />
                    </span>
                    <input
                      id="tenant-org-name"
                      type="text"
                      required
                      placeholder="e.g. Tata Consultancy Services"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="tenant-input"
                      autoFocus
                    />
                  </div>
                </div>

                <div className="tenant-grid-2">
                  <div className="tenant-field">
                    <label htmlFor="tenant-slug" className="tenant-label">
                      Tenant Slug <span className="tenant-required">*</span>
                    </label>
                    <div className="tenant-input-wrap">
                      <span className="tenant-input-icon">
                        <Icons.Link />
                      </span>
                      <input
                        id="tenant-slug"
                        type="text"
                        required
                        placeholder="e.g. tcs"
                        value={slug}
                        onChange={(e) => {
                          setManualSlug(true);
                          setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''));
                        }}
                        className="tenant-input"
                      />
                    </div>
                    <p className="tenant-hint">Unique identifier for URLs and routing</p>
                  </div>

                  <div className="tenant-field">
                    <label htmlFor="tenant-domain" className="tenant-label">
                      Corporate Email Domain <span className="tenant-optional">(Optional)</span>
                    </label>
                    <div className="tenant-input-wrap">
                      <span className="tenant-input-icon">
                        <Icons.Globe />
                      </span>
                      <input
                        id="tenant-domain"
                        type="text"
                        placeholder="e.g. tcs.com"
                        value={emailDomain}
                        onChange={(e) => setEmailDomain(e.target.value.toLowerCase().trim())}
                        className="tenant-input"
                      />
                    </div>
                    <p className="tenant-hint">Enables automated domain matching & SSO</p>
                  </div>
                </div>
              </div>

              {/* Section 2: Primary Administrator */}
              <div className="tenant-form-section">
                <div className="tenant-section-header">
                  <span className="tenant-section-title">Initial Administrator</span>
                </div>

                <div className="tenant-grid-2">
                  <div className="tenant-field">
                    <label htmlFor="tenant-admin-email" className="tenant-label">
                      Admin Email <span className="tenant-optional">(Optional)</span>
                    </label>
                    <div className="tenant-input-wrap">
                      <span className="tenant-input-icon">
                        <Icons.Mail />
                      </span>
                      <input
                        id="tenant-admin-email"
                        type="email"
                        placeholder="e.g. admin@tcs.com"
                        value={adminEmail}
                        onChange={(e) => setAdminEmail(e.target.value.trim())}
                        className="tenant-input"
                      />
                    </div>
                  </div>

                  <div className="tenant-field">
                    <label htmlFor="tenant-admin-name" className="tenant-label">
                      Admin Full Name <span className="tenant-optional">(Optional)</span>
                    </label>
                    <div className="tenant-input-wrap">
                      <span className="tenant-input-icon">
                        <Icons.User />
                      </span>
                      <input
                        id="tenant-admin-name"
                        type="text"
                        placeholder="e.g. TCS Administrator"
                        value={adminName}
                        onChange={(e) => setAdminName(e.target.value)}
                        className="tenant-input"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 3: Localization */}
              <div className="tenant-form-section">
                <div className="tenant-section-header">
                  <span className="tenant-section-title">Regional Defaults</span>
                </div>

                <div className="tenant-grid-2">
                  <div className="tenant-field">
                    <label htmlFor="tenant-timezone" className="tenant-label">
                      Timezone
                    </label>
                    <div className="tenant-input-wrap">
                      <span className="tenant-input-icon">
                        <Icons.Clock />
                      </span>
                      <select
                        id="tenant-timezone"
                        value={timezone}
                        onChange={(e) => setTimezone(e.target.value)}
                        className="tenant-select"
                      >
                        <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                        <option value="UTC">UTC</option>
                        <option value="America/New_York">America/New_York (EST/EDT)</option>
                        <option value="America/Chicago">America/Chicago (CST/CDT)</option>
                        <option value="America/Los_Angeles">America/Los_Angeles (PST/PDT)</option>
                        <option value="Europe/London">Europe/London (GMT/BST)</option>
                        <option value="Europe/Amsterdam">Europe/Amsterdam (CET/CEST)</option>
                        <option value="Asia/Singapore">Asia/Singapore (SGT)</option>
                        <option value="Asia/Tokyo">Asia/Tokyo (JST)</option>
                        <option value="Australia/Sydney">Australia/Sydney (AEST)</option>
                      </select>
                      <span className="tenant-select-arrow">
                        <Icons.ChevronDown />
                      </span>
                    </div>
                  </div>

                  <div className="tenant-field">
                    <label htmlFor="tenant-locale" className="tenant-label">
                      Locale
                    </label>
                    <div className="tenant-input-wrap">
                      <span className="tenant-input-icon">
                        <Icons.Globe />
                      </span>
                      <select
                        id="tenant-locale"
                        value={locale}
                        onChange={(e) => setLocale(e.target.value)}
                        className="tenant-select"
                      >
                        <option value="en-IN">en-IN (English - India)</option>
                        <option value="en-US">en-US (English - United States)</option>
                        <option value="en-GB">en-GB (English - United Kingdom)</option>
                        <option value="en-AU">en-AU (English - Australia)</option>
                        <option value="de-DE">de-DE (Deutsch - Germany)</option>
                        <option value="fr-FR">fr-FR (Français - France)</option>
                        <option value="ja-JP">ja-JP (日本語 - Japan)</option>
                      </select>
                      <span className="tenant-select-arrow">
                        <Icons.ChevronDown />
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 4: Portals Entitlement */}
              <div className="tenant-form-section">
                <div className="tenant-portals-header">
                  <div className="tenant-portals-meta">
                    <span className="tenant-section-title">Portals Entitlement</span>
                    <span className="tenant-portals-count">
                      {portals.length} of {PORTAL_DEFINITIONS.length} active
                    </span>
                  </div>
                  <button
                    type="button"
                    className="tenant-toggle-all-btn"
                    onClick={toggleAllPortals}
                  >
                    {portals.length === PORTAL_DEFINITIONS.length ? 'Deselect All' : 'Select All'}
                  </button>
                </div>

                <div className="tenant-portals-grid">
                  {PORTAL_DEFINITIONS.map((p) => {
                    const isSelected = portals.includes(p.id);
                    const { IconComp } = p;
                    return (
                      <div
                        key={p.id}
                        role="checkbox"
                        aria-checked={isSelected}
                        tabIndex={0}
                        className={`tenant-portal-card ${isSelected ? 'is-selected' : ''}`}
                        onClick={() => togglePortal(p.id)}
                        onKeyDown={(e) => {
                          if (e.key === ' ' || e.key === 'Enter') {
                            e.preventDefault();
                            togglePortal(p.id);
                          }
                        }}
                      >
                        <div className="tenant-portal-left">
                          <div className={`tenant-portal-icon-box ${p.iconClass}`} aria-hidden="true">
                            <IconComp />
                          </div>
                          <div className="tenant-portal-info">
                            <strong className="tenant-portal-name">{p.name}</strong>
                            <span className="tenant-portal-desc">{p.desc}</span>
                          </div>
                        </div>

                        <div className="tenant-portal-check" aria-hidden="true">
                          {isSelected && <Icons.Check />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </form>
          )}
        </div>

        {/* Modal Actions Footer */}
        {!successData && (
          <div className="tenant-modal-footer">
            <span className="tenant-footer-note">
              <span className="tenant-required">*</span> Required fields
            </span>
            <div className="tenant-footer-actions">
              <button
                type="button"
                className="tenant-btn-cancel"
                onClick={onClose}
                disabled={loading}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="add-tenant-form"
                className="tenant-btn-submit"
                disabled={loading || !name.trim() || !slug.trim()}
              >
                {loading ? (
                  <>
                    <Icons.Spinner />
                    <span>Provisioning...</span>
                  </>
                ) : (
                  <span>Provision Tenant</span>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
