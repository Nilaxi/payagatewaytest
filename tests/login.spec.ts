import { test, expect } from './fixtures';
import 'dotenv/config';

const loginUrl = 'https://dapp04-itsadminportal.its-connect.dev/Login.aspx';
const homeUrl = 'https://dapp04-itsadminportal.its-connect.dev/HomePage.aspx';

test.beforeEach(async ({ page }) => {
  await page.goto(loginUrl);
});

test('Admin Portal - opens the login page', async ({ page }) => {
  await expect(page).toHaveURL(loginUrl);
  await expect(page.locator('#txtUserName')).toBeVisible();
  await expect(page.locator('#txtPassword')).toBeVisible();
});

test('Admin Portal - language selection', async ({ page }) => {
  const language = page.locator('#ddlCulture');
  await expect(language).toHaveValue('en-GB');
  await expect(language.locator('option')).toHaveText(['en-GB', 'fr-FR']);
  await language.selectOption('fr-FR');
  await expect(language).toHaveValue('fr-FR');
});

test('Admin Portal - provides a forgot password link', async ({ page }) => {
  await expect(page.getByRole('link', { name: 'Forgot Password?' }))
    .toHaveAttribute('href', 'ForgotPassword.aspx');
});

test('Admin Portal - opens the forgot password page', async ({ page }) => {
  await page.getByRole('link', { name: 'Forgot Password?' }).click();
  await expect(page).toHaveURL(/ForgotPassword\.aspx$/);
  await expect(page.getByRole('heading', { name: 'Forgot Password' })).toBeVisible();
  await expect(page.locator('#txtUserName')).toBeVisible();
  await expect(page.locator('#txtEmailId')).toBeVisible();
});

test('Admin Portal - requires password when only username is entered', async ({ page }) => {
  await page.locator('#txtUserName').fill('testuser');
  await page.locator('#btnLogIn').click();
  await expect(page.getByText('Password is required.')).toBeVisible();
  await expect(page).toHaveURL(loginUrl);
});

test('Admin Portal - requires username when only password is entered', async ({ page }) => {
  await page.locator('#txtPassword').fill('testuser@123');
  await page.locator('#btnLogIn').click();
  await expect(page.getByText('Username is required.')).toBeVisible();
  await expect(page).toHaveURL(loginUrl);
});

test('Admin Portal - rejects incorrect username and password', async ({ page }) => {
  await page.locator('#txtUserName').fill('testuser');
  await page.locator('#txtPassword').fill('testuser@123');
  await page.locator('#btnLogIn').click();
  await expect(page.locator('#lblUserMessage'))
    .toContainText('User name or password is incorrect.');
  await expect(page).toHaveURL(loginUrl);
});

test('Admin Portal - valid username and password', async ({ page }) => {
  await page.locator('#txtUserName').fill(process.env.ADMIN_USERNAME!);
  await page.locator('#txtPassword').fill(process.env.ADMIN_PASSWORD!);
  await page.locator('#btnLogIn').click();
  await expect(page).toHaveURL(homeUrl);
  await expect(page.getByText(/^Transactions?$/i).first()).toBeVisible();
  await expect(
    page.getByRole('heading', { name: /Welcome to the .* ITS Admin Portal/ }),
  ).toBeVisible();
});
