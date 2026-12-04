/**
 * Role & persona resolution, capabilities, route permissions, and sidebar navigation
 * for the TalentDemand (TalentGrid) portal.
 */

export const TALENT_DEMAND_PERSONAS = {
  ADMIN: 'ADMIN',
  TA_MANAGER: 'TA_MANAGER',
  RECRUITER: 'RECRUITER',
  PORTFOLIO_MANAGER: 'PORTFOLIO_MANAGER',
  INTERVIEWER: 'INTERVIEWER',
  EMPLOYEE: 'EMPLOYEE',
};

export const PERSONA_META = {
  ADMIN: {
    id: 'ADMIN',
    label: 'Admin',
    workspaceTitle: 'Admin Workspace',
    badge: 'System & Access Administration',
    description: 'Manage users, roles, permissions, accounts, business units and talent operations',
  },
  TA_MANAGER: {
    id: 'TA_MANAGER',
    label: 'TA Manager',
    workspaceTitle: 'TA Manager Workspace',
    badge: 'Talent Acquisition Leadership',
    description: 'Oversee recruitment operations, approve demands & job postings, and monitor pipelines',
  },
  RECRUITER: {
    id: 'RECRUITER',
    label: 'Recruiter',
    workspaceTitle: 'Recruiter Workspace',
    badge: 'Talent Acquisition Hub',
    description: 'Job postings, applicant sourcing, candidate pipeline and interview operations',
  },
  PORTFOLIO_MANAGER: {
    id: 'PORTFOLIO_MANAGER',
    label: 'Portfolio Manager',
    workspaceTitle: 'Portfolio Workspace',
    badge: 'Portfolio & Account Oversight',
    description: 'Manage project workforce demands, review bench nominations and monitor allocations',
  },
  INTERVIEWER: {
    id: 'INTERVIEWER',
    label: 'Interviewer',
    workspaceTitle: 'Interviewer Workspace',
    badge: 'Interview Panel & Evaluation',
    description: 'Participate in scheduled candidate interviews and submit structured scorecards',
  },
  EMPLOYEE: {
    id: 'EMPLOYEE',
    label: 'Employee',
    workspaceTitle: 'My Workforce Hub',
    badge: 'Employee Workforce Portal',
    description: 'View your profile, assigned projects, and open internal opportunities',
  },
};

const ROLE_ALIASES = {
  ADMIN: 'ADMIN',
  SUPER_ADMIN: 'ADMIN',
  COMPANY_ADMIN: 'ADMIN',
  SYSTEM_ADMIN: 'ADMIN',
  OWNER: 'ADMIN',

  TA_MANAGER: 'TA_MANAGER',
  TALENT_ACQUISITION_MANAGER: 'TA_MANAGER',
  TALENT_MANAGER: 'TA_MANAGER',
  RECRUITMENT_MANAGER: 'TA_MANAGER',
  HR_MANAGER: 'TA_MANAGER',
  HR: 'TA_MANAGER',
  HUMAN_RESOURCE: 'TA_MANAGER',

  RECRUITER: 'RECRUITER',
  TALENT_ACQUISITION: 'RECRUITER',
  TALENT_PARTNER: 'RECRUITER',
  TA_SPECIALIST: 'RECRUITER',
  SOURCER: 'RECRUITER',

  PORTFOLIO_MANAGER: 'PORTFOLIO_MANAGER',
  DELIVERY_MANAGER: 'PORTFOLIO_MANAGER',
  ACCOUNT_MANAGER: 'PORTFOLIO_MANAGER',
  ENGINEERING_MANAGER: 'PORTFOLIO_MANAGER',
  PROJECT_MANAGER: 'PORTFOLIO_MANAGER',
  MANAGER: 'PORTFOLIO_MANAGER',

  INTERVIEWER: 'INTERVIEWER',
  TECH_INTERVIEWER: 'INTERVIEWER',
  INTERVIEW_PANEL: 'INTERVIEWER',
  PANELIST: 'INTERVIEWER',
  EVALUATOR: 'INTERVIEWER',

  EMPLOYEE: 'EMPLOYEE',
  DEVELOPER: 'EMPLOYEE',
  STAFF: 'EMPLOYEE',
  MEMBER: 'EMPLOYEE',
  USER: 'EMPLOYEE',
};

// Business hierarchy when a user holds multiple roles.
const PERSONA_PRIORITY = [
  'ADMIN',
  'TA_MANAGER',
  'RECRUITER',
  'PORTFOLIO_MANAGER',
  'INTERVIEWER',
  'EMPLOYEE',
];

export function normalizeRoleCode(raw) {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');
}

export function extractSessionRoles(session) {
  const user = session?.user;
  const list = [
    user?.role,
    ...(Array.isArray(user?.roles) ? user.roles : []),
    ...(Array.isArray(session?.roles) ? session.roles : []),
  ]
    .filter(Boolean)
    .map(normalizeRoleCode);

  return Array.from(new Set(list));
}

/**
 * Resolves the highest-priority TalentDemand persona for the signed-in user.
 * Defaults to EMPLOYEE when the user has an unmapped role.
 */
export function resolveTalentDemandPersona(session) {
  const codes = extractSessionRoles(session);
  const matched = new Set();

  for (const code of codes) {
    if (ROLE_ALIASES[code]) {
      matched.add(ROLE_ALIASES[code]);
      continue;
    }
    if (code.includes('ADMIN')) matched.add('ADMIN');
    else if (code.includes('TA_MANAGER') || code.includes('TALENT_ACQUISITION_MANAGER') || code.includes('RECRUITMENT_MANAGER')) matched.add('TA_MANAGER');
    else if (code.includes('RECRUIT') || code.includes('TALENT_ACQUISITION')) matched.add('RECRUITER');
    else if (code.includes('PORTFOLIO') || code.includes('MANAGER')) matched.add('PORTFOLIO_MANAGER');
    else if (code.includes('INTERVIEW')) matched.add('INTERVIEWER');
    else if (code) matched.add('EMPLOYEE');
  }

  for (const candidate of PERSONA_PRIORITY) {
    if (matched.has(candidate)) return candidate;
  }

  return 'EMPLOYEE';
}

const CAPABILITY_RULES = {
  canViewDemands: { personas: ['ADMIN', 'TA_MANAGER', 'RECRUITER', 'PORTFOLIO_MANAGER'], permissions: ['DEMAND_VIEW'] },
  canCreateDemand: { personas: ['ADMIN', 'PORTFOLIO_MANAGER'], permissions: ['DEMAND_CREATE'] },
  canSubmitDemand: { personas: ['ADMIN', 'PORTFOLIO_MANAGER'], permissions: ['DEMAND_SUBMIT', 'DEMAND_UPDATE'] },
  canApproveDemand: { personas: ['ADMIN', 'TA_MANAGER'], permissions: ['DEMAND_APPROVE'] },
  canOpenExternalDemand: { personas: ['ADMIN', 'TA_MANAGER', 'RECRUITER'], permissions: ['DEMAND_OPEN_EXTERNAL', 'DEMAND_MANAGE'] },
  canDeleteDemand: { personas: ['ADMIN', 'TA_MANAGER'], permissions: ['DEMAND_DELETE'] },

  canMatchBench: { personas: ['ADMIN', 'TA_MANAGER', 'RECRUITER'], permissions: ['DEMAND_BENCH_MATCH'] },
  canNominateBench: { personas: ['ADMIN', 'TA_MANAGER', 'RECRUITER'], permissions: ['DEMAND_BENCH_NOMINATE'] },
  canReviewBenchNomination: { personas: ['ADMIN', 'PORTFOLIO_MANAGER'], permissions: ['DEMAND_BENCH_REVIEW'] },

  canViewJobs: { personas: ['ADMIN', 'RECRUITER'], permissions: ['DEMAND_JOB_VIEW'] },
  canManageJobs: { personas: ['ADMIN', 'RECRUITER'], permissions: ['DEMAND_JOB_MANAGE'] },

  canViewPipeline: { personas: ['ADMIN', 'TA_MANAGER', 'RECRUITER'], permissions: ['DEMAND_PIPELINE_VIEW'] },
  canAddApplicant: { personas: ['ADMIN', 'RECRUITER'], permissions: ['DEMAND_CANDIDATE_CREATE'] },
  canAdvancePipeline: { personas: ['ADMIN', 'RECRUITER'], permissions: ['DEMAND_PIPELINE_ADVANCE'] },
  canRejectApplication: { personas: ['ADMIN', 'RECRUITER'], permissions: ['DEMAND_PIPELINE_REJECT'] },
  canScheduleInterview: { personas: ['ADMIN', 'RECRUITER'], permissions: ['DEMAND_INTERVIEW_SCHEDULE'] },
  canManageOffer: { personas: ['ADMIN', 'RECRUITER'], permissions: ['DEMAND_OFFER_MANAGE'] },

  canViewInterviews: { personas: ['ADMIN', 'RECRUITER', 'INTERVIEWER'], permissions: ['DEMAND_INTERVIEW_VIEW'] },
  canSubmitScorecard: { personas: ['ADMIN', 'RECRUITER', 'INTERVIEWER'], permissions: ['DEMAND_INTERVIEW_SCORECARD'] },

  canViewWorkforce: { personas: ['ADMIN', 'TA_MANAGER', 'RECRUITER', 'PORTFOLIO_MANAGER'], permissions: ['DEMAND_WORKFORCE_VIEW'] },
  canViewSkillsHeatmap: { personas: ['ADMIN', 'TA_MANAGER', 'RECRUITER', 'PORTFOLIO_MANAGER'], permissions: ['DEMAND_SKILLS_VIEW'] },
  canViewOpportunities: { personas: ['ADMIN', 'TA_MANAGER', 'RECRUITER', 'PORTFOLIO_MANAGER', 'INTERVIEWER', 'EMPLOYEE'], permissions: [] },
};

export function getTalentDemandCapabilities(session, can = () => false) {
  const persona = resolveTalentDemandPersona(session);
  const check = (rule) => {
    if (rule.personas.includes(persona)) return true;
    return rule.permissions.some((perm) => Boolean(can(perm)));
  };

  const capabilities = { persona, meta: PERSONA_META[persona] };
  for (const [key, rule] of Object.entries(CAPABILITY_RULES)) {
    capabilities[key] = check(rule);
  }
  return capabilities;
}

export function canAccessTalentDemandRoute(session, can, { allowedPersonas = [], permission } = {}) {
  const persona = resolveTalentDemandPersona(session);
  if (allowedPersonas.length === 0 || allowedPersonas.includes(persona)) return true;
  if (permission && typeof can === 'function' && can(permission)) return true;
  return false;
}

export function getTalentDemandNavItems(session, can) {
  const caps = getTalentDemandCapabilities(session, can);
  const items = [
    {
      to: '/talent-demand',
      label: caps.meta.workspaceTitle,
      icon: 'dashboard',
      end: true,
      visible: true,
    },
    {
      to: '/talent-demand/demands',
      label: caps.persona === 'PORTFOLIO_MANAGER' ? 'Workforce Demands' : 'Open Demands',
      icon: 'folder',
      visible: caps.canViewDemands,
    },
    {
      to: '/talent-demand/jobs',
      label: 'Job Postings',
      icon: 'file',
      visible: caps.canViewJobs,
    },
    {
      to: '/talent-demand/pipeline',
      label: 'Hiring Pipeline',
      icon: 'user',
      visible: caps.canViewPipeline && caps.persona !== 'TA_MANAGER',
    },
    {
      to: '/talent-demand/interviews',
      label: 'Interviews & Scorecards',
      icon: 'clock',
      visible: caps.canViewInterviews && (caps.persona === 'INTERVIEWER' || caps.persona === 'TA_MANAGER' || caps.persona === 'ADMIN'),
    },
    {
      to: '/talent-demand/workforce',
      label: 'Workforce & Allocations',
      icon: 'user',
      visible: caps.canViewWorkforce,
    },
    {
      to: '/talent-demand/skills-heatmap',
      label: 'Skills Heatmap',
      icon: 'chart',
      visible: caps.canViewSkillsHeatmap,
    },
    {
      to: '/talent-demand/opportunities',
      label: caps.persona === 'EMPLOYEE' ? 'Internal Opportunities' : 'Open Opportunities',
      icon: 'issues',
      visible: caps.persona === 'EMPLOYEE' || caps.persona === 'INTERVIEWER',
    },
  ];

  return items.filter((item) => item.visible);
}
