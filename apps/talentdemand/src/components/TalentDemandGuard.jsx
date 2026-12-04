import { Access } from '@shared/App';
import { useAuth } from '@shared/features/auth/context';
import { EmptyState } from '@shared/components/common';
import PortalLink from '@shared/components/PortalLink';
import { canAccessTalentDemandRoute } from '@shared/features/auth/talentDemandRoles';

export default function TalentDemandGuard({ allowedPersonas = [], permission, children }) {
  const { session, can } = useAuth();
  const allowed = canAccessTalentDemandRoute(session, can, { allowedPersonas, permission });

  return (
    <Access portal="talentdemand">
      {allowed ? (
        children
      ) : (
        <EmptyState title="Access restricted">
          Your role does not have access to this TalentDemand screen.{' '}
          <PortalLink to="/talent-demand">Return to your workspace</PortalLink>
        </EmptyState>
      )}
    </Access>
  );
}
