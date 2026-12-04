import { lazy } from 'react';
import { Route, Navigate } from 'react-router';
import { Access } from '@shared/App';
import TalentDemandGuard from './components/TalentDemandGuard';

function safeLazy(importFn) {
  return lazy(async () => {
    try {
      const mod = await importFn();
      sessionStorage.removeItem('chunk_reload_' + window.location.pathname);
      return mod;
    } catch (err) {
      const isChunkError =
        err?.name === 'TypeError' ||
        err?.message?.includes('Failed to fetch dynamically imported module') ||
        err?.message?.includes('Importing a module script failed');
      const key = 'chunk_reload_' + window.location.pathname;
      if (isChunkError && !sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, 'true');
        window.location.reload();
        return new Promise(() => {});
      }
      sessionStorage.removeItem(key);
      throw err;
    }
  });
}

const TalentDemandHome = safeLazy(() => import('./pages/TalentDemandHome'));
const OpenDemands = safeLazy(() => import('./pages/OpenDemands'));
const HiringPipeline = safeLazy(() => import('./pages/HiringPipeline'));
const JobPostings = safeLazy(() => import('./pages/JobPostings'));
const WorkforceAllocation = safeLazy(() => import('./pages/WorkforceAllocation'));
const SkillsHeatmap = safeLazy(() => import('./pages/SkillsHeatmap'));
const InterviewerWorkspace = safeLazy(() => import('./pages/InterviewerWorkspace'));
const OpportunitiesBoard = safeLazy(() => import('./pages/OpportunitiesBoard'));
const CareersPage = safeLazy(() => import('./pages/CareersPage'));

export const routes = (
  <>
    <Route path="talentdemand" element={<Navigate to="/talent-demand" replace />} />
    <Route
      path="talent-demand"
      element={
        <Access portal="talentdemand">
          <TalentDemandHome />
        </Access>
      }
    />
    <Route
      path="talent-demand/demands"
      element={
        <TalentDemandGuard
          allowedPersonas={['ADMIN', 'TA_MANAGER', 'RECRUITER', 'PORTFOLIO_MANAGER']}
          permission="DEMAND_VIEW"
        >
          <OpenDemands />
        </TalentDemandGuard>
      }
    />
    <Route
      path="talent-demand/jobs"
      element={
        <TalentDemandGuard
          allowedPersonas={['ADMIN', 'TA_MANAGER', 'RECRUITER']}
          permission="DEMAND_JOB_VIEW"
        >
          <JobPostings />
        </TalentDemandGuard>
      }
    />
    <Route
      path="talent-demand/pipeline"
      element={
        <TalentDemandGuard
          allowedPersonas={['ADMIN', 'TA_MANAGER', 'RECRUITER']}
          permission="DEMAND_PIPELINE_VIEW"
        >
          <HiringPipeline />
        </TalentDemandGuard>
      }
    />
    <Route
      path="talent-demand/workforce"
      element={
        <TalentDemandGuard
          allowedPersonas={['ADMIN', 'TA_MANAGER', 'RECRUITER', 'PORTFOLIO_MANAGER']}
          permission="DEMAND_WORKFORCE_VIEW"
        >
          <WorkforceAllocation />
        </TalentDemandGuard>
      }
    />
    <Route
      path="talent-demand/skills-heatmap"
      element={
        <TalentDemandGuard
          allowedPersonas={['ADMIN', 'TA_MANAGER', 'RECRUITER', 'PORTFOLIO_MANAGER']}
          permission="DEMAND_SKILLS_VIEW"
        >
          <SkillsHeatmap />
        </TalentDemandGuard>
      }
    />
    <Route
      path="talent-demand/interviews"
      element={
        <TalentDemandGuard
          allowedPersonas={['ADMIN', 'TA_MANAGER', 'RECRUITER', 'INTERVIEWER']}
          permission="DEMAND_INTERVIEW_VIEW"
        >
          <InterviewerWorkspace subpage />
        </TalentDemandGuard>
      }
    />
    <Route
      path="talent-demand/opportunities"
      element={
        <Access portal="talentdemand">
          <OpportunitiesBoard />
        </Access>
      }
    />
    <Route
      path="careers"
      element={<CareersPage />}
    />
    <Route
      path="careers/jobs/:jobId"
      element={<CareersPage />}
    />
    <Route
      path="talent-demand/careers"
      element={<CareersPage />}
    />
  </>
);
