import { defineConfig } from '@playwright/test'

const isHeaded = process.env.HEADED === '1'
const qaBaseUrl = process.env.QA_BASE_URL

export default defineConfig({
  testDir: 'e2e',
  expect: {
    timeout: 10_000,
  },
  workers: isHeaded ? 1 : undefined,
  reporter: 'list',
  use: {
    baseURL: qaBaseUrl ?? 'http://localhost:5173',
    headless: !isHeaded,
    launchOptions: {
      slowMo: isHeaded ? Number(process.env.SLOWMO ?? 800) : 0,
    },
    trace: 'retain-on-failure',
    screenshot: qaBaseUrl ? 'on' : 'off',
  },
  projects: [
    {
      name: 'default',
      testIgnore: /.*\.nondet\.test\.ts/,
    },
    {
      name: 'nondet',
      testMatch: /.*\.nondet\.test\.ts/,
      workers: 1,
    },
  ],
  webServer: qaBaseUrl
    ? undefined
    : {
        command: 'pnpm dev',
        url: 'http://localhost:5173',
        reuseExistingServer: !process.env.CI,
      },
})
