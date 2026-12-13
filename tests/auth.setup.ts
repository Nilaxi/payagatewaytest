import { test as setup, expect } from '@playwright/test';
import 'dotenv/config';

const loginUrl = 'https://dapp04-itsadminportal.its-connect.dev/Login.aspx';
const homeUrl = 'https://dapp04-itsadminportal.its-connect.dev/HomePage.aspx';
export const authFile = 'playwright/.auth/admin.json';

setup('authenticate as admin', async ({ page }) => {
  await page.goto(loginUrl);
  await page.locator('#txtUserName').fill(process.env.ADMIN_USERNAME!);
  await page.locator('#txtPassword').fill(process.env.ADMIN_PASSWORD!);
  await page.locator('#btnLogIn').click();
  await expect(page).toHaveURL(homeUrl);

  await page.context().storageState({ path: authFile });
});
