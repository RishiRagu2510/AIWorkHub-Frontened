import { lazy, Suspense } from 'react';
import { useAuth } from '@shared/features/auth/context';
import { resolveTalentDemandPersona } from '@shared/features/auth/talentDemandRoles';
import { LoadingState } from '@shared/components/common';

const AdminWorkspace = lazy(() => import('./AdminWorkspace'));
const TAManagerWorkspace = lazy(() => import('./TAManagerWorkspace'));
const RecruiterWorkspace = lazy(() => import('./RecruiterWorkspace'));
const PortfolioManagerWorkspace = lazy(() => import('./PortfolioManagerWorkspace'));
const InterviewerWorkspace = lazy(() => import('./InterviewerWorkspace'));
const EmployeeWorkforceWorkspace = lazy(() => import('./EmployeeWorkforceWorkspace'));

export default function TalentDemandHome() {
  const { session } = useAuth();
  const persona = resolveTalentDemandPersona(session);

  let Screen = EmployeeWorkforceWorkspace;
  switch (persona) {
    case 'ADMIN':
      Screen = AdminWorkspace;
      break;
    case 'TA_MANAGER':
      Screen = TAManagerWorkspace;
      break;
    case 'RECRUITER':
      Screen = RecruiterWorkspace;
      break;
    case 'PORTFOLIO_MANAGER':
      Screen = PortfolioManagerWorkspace;
      break;
    case 'INTERVIEWER':
      Screen = InterviewerWorkspace;
      break;
    case 'EMPLOYEE':
    default:
      Screen = EmployeeWorkforceWorkspace;
      break;
  }

  return (
    <Suspense fallback={<LoadingState />}>
      <Screen />
    </Suspense>
  );
}
