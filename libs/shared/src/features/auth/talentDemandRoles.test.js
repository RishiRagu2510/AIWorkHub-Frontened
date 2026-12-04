import { describe, expect, it } from 'vitest';
import {
  resolveTalentDemandPersona,
  getTalentDemandCapabilities,
  canAccessTalentDemandRoute,
  getTalentDemandNavItems,
} from './talentDemandRoles';

const sessionWith = (role, roles = []) => ({
  user: { role, roles },
  roles,
});

describe('talentDemandRoles', () => {
  it('resolves all 6 TalentGrid personas including spaced and alias role names', () => {
    expect(resolveTalentDemandPersona(sessionWith('ADMIN'))).toBe('ADMIN');
    expect(resolveTalentDemandPersona(sessionWith('TA Manager'))).toBe('TA_MANAGER');
    expect(resolveTalentDemandPersona(sessionWith('TALENT_ACQUISITION_MANAGER'))).toBe('TA_MANAGER');
    expect(resolveTalentDemandPersona(sessionWith('Recruiter'))).toBe('RECRUITER');
    expect(resolveTalentDemandPersona(sessionWith('TALENT_ACQUISITION'))).toBe('RECRUITER');
    expect(resolveTalentDemandPersona(sessionWith('Portfolio Manager'))).toBe('PORTFOLIO_MANAGER');
    expect(resolveTalentDemandPersona(sessionWith('Interviewer'))).toBe('INTERVIEWER');
    expect(resolveTalentDemandPersona(sessionWith('Employee'))).toBe('EMPLOYEE');
    expect(resolveTalentDemandPersona(sessionWith('DEVELOPER'))).toBe('EMPLOYEE');
    expect(resolveTalentDemandPersona(sessionWith(null))).toBe('EMPLOYEE');
  });

  it('respects business hierarchy when a user holds multiple roles', () => {
    expect(resolveTalentDemandPersona(sessionWith('EMPLOYEE', ['EMPLOYEE', 'INTERVIEWER']))).toBe('INTERVIEWER');
    expect(resolveTalentDemandPersona(sessionWith('PORTFOLIO_MANAGER', ['PORTFOLIO_MANAGER', 'TA_MANAGER']))).toBe('TA_MANAGER');
    expect(resolveTalentDemandPersona(sessionWith('RECRUITER', ['RECRUITER', 'ADMIN']))).toBe('ADMIN');
  });

  it('assigns distinct capabilities per persona', () => {
    const adminCaps = getTalentDemandCapabilities(sessionWith('ADMIN'));
    expect(adminCaps.canApproveDemand).toBe(true);
    expect(adminCaps.canDeleteDemand).toBe(true);

    const taMgrCaps = getTalentDemandCapabilities(sessionWith('TA_MANAGER'));
    expect(taMgrCaps.canApproveDemand).toBe(true);
    expect(taMgrCaps.canCreateDemand).toBe(false);
    expect(taMgrCaps.canViewJobs).toBe(false);
    expect(taMgrCaps.canViewInterviews).toBe(false);
    expect(taMgrCaps.canViewPipeline).toBe(true);

    const recruiterCaps = getTalentDemandCapabilities(sessionWith('RECRUITER'));
    expect(recruiterCaps.canApproveDemand).toBe(false);
    expect(recruiterCaps.canDeleteDemand).toBe(false);
    expect(recruiterCaps.canCreateDemand).toBe(false);
    expect(recruiterCaps.canAdvancePipeline).toBe(true);
    expect(recruiterCaps.canManageJobs).toBe(true);

    const portfolioCaps = getTalentDemandCapabilities(sessionWith('PORTFOLIO_MANAGER'));
    expect(portfolioCaps.canCreateDemand).toBe(true);
    expect(portfolioCaps.canReviewBenchNomination).toBe(true);
    expect(portfolioCaps.canViewPipeline).toBe(false);
    expect(portfolioCaps.canAdvancePipeline).toBe(false);

    const interviewerCaps = getTalentDemandCapabilities(sessionWith('INTERVIEWER'));
    expect(interviewerCaps.canSubmitScorecard).toBe(true);
    expect(interviewerCaps.canAdvancePipeline).toBe(false);
    expect(interviewerCaps.canCreateDemand).toBe(false);

    const employeeCaps = getTalentDemandCapabilities(sessionWith('EMPLOYEE'));
    expect(employeeCaps.canViewOpportunities).toBe(true);
    expect(employeeCaps.canViewDemands).toBe(false);
    expect(employeeCaps.canSubmitScorecard).toBe(false);
  });

  it('grants route access when explicit permission matches even outside default personas', () => {
    const employee = sessionWith('EMPLOYEE');
    expect(
      canAccessTalentDemandRoute(employee, () => false, {
        allowedPersonas: ['ADMIN', 'TA_MANAGER', 'RECRUITER'],
        permission: 'DEMAND_PIPELINE_VIEW',
      })
    ).toBe(false);

    expect(
      canAccessTalentDemandRoute(employee, (p) => p === 'DEMAND_PIPELINE_VIEW', {
        allowedPersonas: ['ADMIN', 'TA_MANAGER', 'RECRUITER'],
        permission: 'DEMAND_PIPELINE_VIEW',
      })
    ).toBe(true);
  });

  it('returns tailored sidebar navigation items per persona', () => {
    const empNav = getTalentDemandNavItems(sessionWith('EMPLOYEE'), () => false).map((i) => i.to);
    expect(empNav).toEqual(['/talent-demand', '/talent-demand/opportunities']);

    const ivNav = getTalentDemandNavItems(sessionWith('INTERVIEWER'), () => false).map((i) => i.to);
    expect(ivNav).toEqual(['/talent-demand', '/talent-demand/interviews', '/talent-demand/opportunities']);

    const pmNav = getTalentDemandNavItems(sessionWith('PORTFOLIO_MANAGER'), () => false).map((i) => i.to);
    expect(pmNav).toEqual([
      '/talent-demand',
      '/talent-demand/demands',
      '/talent-demand/workforce',
      '/talent-demand/skills-heatmap',
    ]);
  });
});
