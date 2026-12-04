import { routes as hubRoutes } from '@hub/routes';
import { routes as gridhubRoutes } from '@gridhub/routes';
import { routes as personaRoutes } from '@persona/routes';
import { routes as chronosRoutes } from '@chronos/routes';
import { routes as talentDemandRoutes } from '@talentdemand/routes';

export const allRoutes = (
  <>
    {hubRoutes}
    {gridhubRoutes}
    {personaRoutes}
    {chronosRoutes}
    {talentDemandRoutes}
  </>
);
