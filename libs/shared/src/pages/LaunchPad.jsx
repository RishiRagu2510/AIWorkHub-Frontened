import LandingShell from '../components/LandingShell';
import { Icon } from '../components/Icon';
import PlanSummary from '../components/PlanSummary';
import PortalLogo from '../components/PortalLogo';
import { useAuth } from '../features/auth/context';
import { portalCatalog } from '../features/auth/planCatalog';
import { portalUrl } from '../utils/portals';
import '../styles/launch-pad.scss';

// What a person needs, besides the company's plan, to be useful in each portal.
const needs = { workspace: 'PROJECT_VIEW', employee: 'EMPLOYEE_VIEW', timesheet: 'TIMESHEET_VIEW', talentdemand: null, hub: null };

// Portal color scheme, badges, telemetry tags, and footer info matching our workspace portals
const portalMeta = {
  workspace: {
    tag: 'Projects & Sprints',
    badgeClass: 'tag-gridhub',
    accentClass: 'accent-gridhub',
    actionText: 'Open GridHub',
  },
  employee: {
    tag: 'HR & Directory',
    badgeClass: 'tag-persona',
    accentClass: 'accent-persona',
    actionText: 'Open Persona',
  },
  timesheet: {
    tag: 'Time & Attendance',
    badgeClass: 'tag-chronos',
    accentClass: 'accent-chronos',
    actionText: 'Open Chronos',
  },
  talentdemand: {
    tag: 'Talent Acquisition & Pipeline',
    badgeClass: 'tag-talentdemand',
    accentClass: 'accent-talentdemand',
    actionText: 'Open TalentDemand',
  },
  hub: {
    tag: 'AI Assistant & Central Hub',
    badgeClass: 'tag-hub',
    accentClass: 'accent-hub',
    actionText: 'Launch AIWorkHub',
  },
};

export function availablePortals({ canAccessPortal, can }) {
  return portalCatalog.filter((p) => canAccessPortal(p.id) && (!needs[p.id] || can(needs[p.id])));
}

export default function LaunchPad() {
  const { session, can, canAccessPortal } = useAuth();
  const portals = availablePortals({ canAccessPortal, can });
  const name = session?.user?.name || session?.user?.email || 'User';

  return (
    <LandingShell>
            <div className="launch-pad-hero-section">
        <h1 className="hero-greeting">Welcome, {name}</h1>
        <p className="hero-description">
          Choose a workspace portal to manage sprints, view the employee directory, record billable timecards, or collaborate with Athenna AI.
        </p>
      </div>

      {portals.length === 0 ? (
        <section className="launch-pad-empty" aria-label="No portals available">
          <h2>Nothing to open yet</h2>
          <p>
            Your account does not have access to any portal. Ask your company administrator to give you a role, or to check your company&apos;s plan.
          </p>
        </section>
      ) : (
        <nav aria-label="Portals">
          <ul className="launch-pad-grid">
            {portals.map((p) => {
              const meta = portalMeta[p.id] || {
                tag: 'Workspace',
                badgeClass: '',
                accentClass: '',
                actionText: `Open ${p.name}`,
              };
              return (
                <li key={p.id}>
                  <a className={`launch-pad-card ${meta.accentClass}`} href={portalUrl(p.to)}>
                    <div className="launch-pad-card-top">
                      <div className={`portal-logo-wrapper${p.id === 'talentdemand' ? ' portal-logo-wrapper--talentdemand' : ''}`}>
                        {p.id === 'talentdemand' ? <Icon name="brand" size={26} /> : <PortalLogo portal={p.id} />}
                      </div>
                      <span className={`portal-tag ${meta.badgeClass}`}>{meta.tag}</span>
                    </div>

                    <div className="launch-pad-card-body">
                      <div className="card-title-row">
                        <strong>{p.name}</strong>
                      </div>
                      <span className="card-desc">{p.what}</span>
                    </div>

                    <div className="launch-pad-card-footer">
                      <div className="action-link-group">
                        <span className="launch-link-label">{meta.actionText || `Open ${p.name}`}</span>
                        <span className="launch-arrow" aria-hidden="true">→</span>
                      </div>
                    </div>
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
      )}

      <PlanSummary isOwner={false} />
    </LandingShell>
  );
}
