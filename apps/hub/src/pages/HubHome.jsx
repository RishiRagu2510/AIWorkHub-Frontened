import React from 'react';
import AthennaWorkspaceChat from '@shared/components/AthennaWorkspaceChat';
import PlanRestricted from '@shared/components/PlanRestricted';
import { FeatureGuard } from '@shared/features/auth/FeatureGuard';
import { ATHENNA } from '@shared/features/auth/features';
import '@shared/styles/hub-home.scss';

export default function HubHome() {
  return (
    <div className="hub-home-page" aria-label="AIWorkHub Autonomous Workspace Copilot">
      <FeatureGuard feature={ATHENNA} fallback={<PlanRestricted feature={ATHENNA} />}>
        <AthennaWorkspaceChat />
      </FeatureGuard>
    </div>
  );
}
