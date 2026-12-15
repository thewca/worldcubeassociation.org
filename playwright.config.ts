import { defineConfig, devices } from '@playwright/test';

/**
 * Read environment variables from file.
 * https://github.com/motdotla/dotenv
 */
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
dotenv.config({ path: path.resolve(__dirname, '.env.test'), quiet: true });

// A production build always runs as production, so Next does not read `.env.test` there by itself.
//   The standalone server does not serve static assets on its own, so they are copied over like in the Dockerfile.
const nextServer = process.env.CI
  ? {
      command:
        'yarn build && cp -r public .next/standalone/ && cp -r .next/static .next/standalone/.next/ && node .next/standalone/server.js',
      env: {
        ...dotenv.parse(fs.readFileSync(path.resolve(__dirname, 'next-frontend/.env.test'))),
        NODE_ENV: 'production',
        MEDIA_BUCKET_CDN: 'https://assets-nextjs.worldcubeassociation.org',
        NEW_RELIC_ENABLED: 'false',
      },
      timeout: 20 * 60 * 1000,
    }
  : {
      command: 'yarn dev',
      env: { NODE_ENV: 'test' },
    };

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: './system-tests',
  /* Run tests in files in parallel */
  fullyParallel: true,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,
  /* Opt out of parallel tests on CI. */
  workers: process.env.CI ? 1 : undefined,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: process.env.CI ? [['list'], ['html']] : 'html',
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Base URL to use in actions like `await page.goto('/')`. */
    baseURL: process.env.PW_TEST_BASE_URL,

    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: 'on-first-retry',
  },

  /* Configure projects for major browsers */
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },

    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
      testIgnore: 'console-errors.spec.ts',
    },

    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
      testIgnore: 'console-errors.spec.ts',
    },

    /* Test against mobile viewports. */
    // {
    //   name: 'Mobile Chrome',
    //   use: { ...devices['Pixel 5'] },
    // },
    // {
    //   name: 'Mobile Safari',
    //   use: { ...devices['iPhone 12'] },
    // },

    /* Test against branded browsers. */
    // {
    //   name: 'Microsoft Edge',
    //   use: { ...devices['Desktop Edge'], channel: 'msedge' },
    // },
    // {
    //   name: 'Google Chrome',
    //   use: { ...devices['Desktop Chrome'], channel: 'chrome' },
    // },
  ],

  /* Run your local dev server (or a production build on CI) before starting the tests */
  // Rails first: these start in order, and NextJS' health check renders a page, which discovers
  //   the OIDC provider from Rails at boot.
  webServer: [
    {
      command: 'bin/rails server',
      env: { RAILS_ENV: 'test' },
      name: 'Rails',
      url: process.env.PW_TEST_BACKEND_HEALTH_URL,
      reuseExistingServer: !process.env.CI,
    },
    {
      cwd: 'next-frontend',
      command: nextServer.command,
      env: { ...nextServer.env, PORT: '3001', BETTER_AUTH_URL: process.env.PW_TEST_BASE_URL! },
      timeout: nextServer.timeout,
      name: 'NextJS',
      url: process.env.PW_TEST_FRONTEND_HEALTH_URL,
      reuseExistingServer: !process.env.CI,
    },
  ],
});
