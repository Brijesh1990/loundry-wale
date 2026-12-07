import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 12_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:5179',
    channel: 'chrome',
    headless: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: '.venv\\Scripts\\python.exe -m app.scripts.run_e2e_server',
      cwd: '../backend',
      url: 'http://127.0.0.1:8009/api/v1/categories',
      reuseExistingServer: false,
      timeout: 30_000,
      env: { E2E_PORT: '8009' },
    },
    {
      command: 'npm.cmd run dev -- --host 127.0.0.1 --port 5179',
      url: 'http://127.0.0.1:5179',
      reuseExistingServer: false,
      timeout: 30_000,
      env: { VITE_API_PROXY_TARGET: 'http://127.0.0.1:8009' },
    },
  ],
})
