import { defineConfig, devices } from '@playwright/test';
import 'dotenv/config';

const { deviceScaleFactor: _deviceScaleFactor, ...desktopChrome } = devices['Desktop Chrome'];

const chromeSettings = {
  ...desktopChrome,
  viewport: null,
  launchOptions: {
    args: ['--start-maximized', '--window-size=1600,900'],
  },
  geolocation: { latitude: 51.5072, longitude: -0.1276 },
  timezoneId: 'Europe/London',
  permissions: ['geolocation'],
};

export default defineConfig({
  testDir: './tests',
  globalSetup: './tests/global-setup.ts',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [
    ['list'],
    ['html', {
      outputFolder: 'playwright-report',
      open: 'never',
      title: 'Paya Gateway Admin Portal',
    }],
  ],
  outputDir: 'playwright/.results',
  use: {
    trace: 'retain-on-failure',
    screenshot: 'off',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },

  projects: [
    {
      name: 'setup',
      testMatch: /auth\.setup\.ts/,
      use: { ...chromeSettings, trace: 'off' },
    },

    {
      name: 'chromium-auth',
      testMatch: /.*\.auth\.spec\.ts/,
      dependencies: ['setup'],
      use: {
        ...chromeSettings,
        storageState: 'playwright/.auth/admin.json',
      },
    },

    {
      name: 'chromium-guest',
      testMatch: /login\.spec\.ts/,
      use: { ...chromeSettings },
    },
  ],
});
