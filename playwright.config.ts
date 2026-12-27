import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4389';
export default defineConfig({
  testDir: 'tests',
  workers: 2,
  use: {
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL,
    reducedMotion: 'reduce',
  },
  webServer: {
    command: 'npm run preview -- --ignore-lock --host 127.0.0.1 --port 4389',
    url: baseURL,
    reuseExistingServer: false,
  },
});
