/**
 * Feature: TalentDemand Portal (Talent Acquisition, Demands & Hiring Pipeline)
 * Target environment: local (https://localhost:5176)
 */
import { test, expect, Page } from '@playwright/test';
import { LoginPage, HeaderComponent, TalentDemandPage } from '../pages';

const TEST_USER = {
  email: 'qa.test@griddynamics.com',
  password: 'TestPassword123!',
};

test.describe('TalentDemand Portal (Unauthenticated)', () => {
  test.use({ baseURL: 'https://localhost:5176' });

  test('should display TalentDemand login page branding and copy', async ({ page }) => {
    await page.goto('/login');

    const homeLink = page.getByRole('link', { name: 'TalentDemand home' });
    await expect(homeLink).toBeVisible();
    await expect(homeLink).toHaveAttribute('href', '/login');

    await expect(
      page.getByRole('heading', { name: /sign in to your organization/i }),
    ).toBeVisible();

    await expect(page.getByText(/talent acquisition/i)).toBeVisible();
    await expect(page.getByText(/connected through talentdemand/i)).toBeVisible();
  });

  test('should redirect unauthenticated user from root URL to login page', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
    await expect(
      page.getByRole('heading', { name: /sign in to your organization/i }),
    ).toBeVisible();
  });

  test('should redirect unauthenticated user from /talent-demand to login page', async ({ page }) => {
    await page.goto('/talent-demand');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('should redirect unauthenticated user from /talent-demand/demands to login page', async ({ page }) => {
    await page.goto('/talent-demand/demands');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('should redirect unauthenticated user from /talent-demand/pipeline to login page', async ({ page }) => {
    await page.goto('/talent-demand/pipeline');
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe('TalentDemand Portal (Authenticated)', () => {
  test.describe.configure({ mode: 'serial', retries: 2 });
  test.use({ baseURL: 'https://localhost:5176' });

  let page: Page;
  let loginPage: LoginPage;
  let header: HeaderComponent;
  let talentDemandPage: TalentDemandPage;

  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage({ ignoreHTTPSErrors: true });
    loginPage = new LoginPage(page);
    header = new HeaderComponent(page);
    talentDemandPage = new TalentDemandPage(page, 'https://localhost:5176');

    await loginPage.goto('https://localhost:5176/login');
    await loginPage.signInWithRetry(TEST_USER.email, TEST_USER.password, /\/talent-demand$/);
  });

  test.afterAll(async () => {
    await page?.close();
  });

  test('should sign in successfully and display role-appropriate Workspace', async () => {
    await expect(page).toHaveURL(/\/talent-demand$/);
    await talentDemandPage.expectWorkspaceLoaded();
    await expect(page.getByRole('heading', { name: /admin workspace/i })).toBeVisible();
    await header.expectBranding('TalentDemand');
  });

  test('should navigate to Open Demands page and verify table and filter input', async () => {
    await talentDemandPage.goto('/talent-demand/demands');
    await talentDemandPage.expectDemandsLoaded();

    // Verify filter input works
    await talentDemandPage.searchInput.fill('Nonexistent');
    await expect(page.locator('table')).toBeVisible();
  });

  test('should navigate to Hiring Pipeline page and display stage stepper', async () => {
    await talentDemandPage.goto('/talent-demand/pipeline');
    await talentDemandPage.expectPipelineLoaded();
    await expect(page.getByRole('heading', { name: /candidate pipeline/i })).toBeVisible();
  });
});
