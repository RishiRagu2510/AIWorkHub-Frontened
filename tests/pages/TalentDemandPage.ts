import { Locator, Page, expect } from '@playwright/test';

export class TalentDemandPage {
  readonly page: Page;
  readonly baseUrl: string;

  // Recruiter Workspace Locators
  readonly heading: Locator;
  readonly badgeTag: Locator;
  readonly kpiGrid: Locator;
  readonly viewAllDemandsBtn: Locator;
  readonly openPipelineBtn: Locator;

  // Open Demands Locators
  readonly searchInput: Locator;
  readonly demandsTable: Locator;
  readonly priorityPills: Locator;

  // Hiring Pipeline Locators
  readonly stepper: Locator;
  readonly candidateFocusCard: Locator;

  constructor(page: Page, baseUrl: string = 'https://localhost:5176') {
    this.page = page;
    this.baseUrl = baseUrl;

    this.heading = page.getByRole('heading', { level: 1 });
    this.badgeTag = page.locator('.tg-badge-tag');
    this.kpiGrid = page.locator('.tg-kpi-grid');
    this.viewAllDemandsBtn = page.getByRole('link', { name: /view all demands/i });
    this.openPipelineBtn = page.getByRole('link', { name: /open pipeline/i });

    this.searchInput = page.locator('input[type="search"]');
    this.demandsTable = page.locator('.tg-table-wrapper table');
    this.priorityPills = page.locator('.tg-filter-pill');

    this.stepper = page.locator('.tg-stepper');
    this.candidateFocusCard = page.locator('.tg-panel');
  }

  async goto(path: string = '/talent-demand') {
    await this.page.goto(`${this.baseUrl}${path}`);
    await this.page.waitForLoadState('domcontentloaded');
  }

  async expectWorkspaceLoaded() {
    await expect(this.heading).toHaveText(/(Admin|TA Manager|Recruiter|Portfolio|Interviewer) Workspace|My Workforce Hub/i);
    await expect(this.kpiGrid).toBeVisible();
  }

  async expectDemandsLoaded() {
    await expect(this.heading).toHaveText(/Open Demands/i);
    await expect(this.demandsTable).toBeVisible();
  }

  async expectPipelineLoaded() {
    await expect(this.stepper).toBeVisible();
  }
}
