import { defineConfig } from '@playwright/test';
import path from 'node:path';

const { assertTestDatabaseUrl } = require('../backend/test/assert-test-db.js');
const databaseUrl = assertTestDatabaseUrl(process.env.TEST_DATABASE_URL, process.env.DATABASE_URL);
const frontend = 'http://127.0.0.1:3301';
const api = 'http://127.0.0.1:3300/api/v1';

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  use: {
    baseURL: frontend,
    channel: process.env.E2E_BROWSER_CHANNEL || undefined,
  },
  webServer: [
    {
      command: 'npx prisma migrate deploy && npm run build && npm run start:prod',
      cwd: path.resolve(__dirname, '../backend'),
      url: `${api}/auth/profile`,
      timeout: 180_000,
      env: {
        NODE_ENV: 'test',
        PORT: '3300',
        HOST: '127.0.0.1',
        DATABASE_URL: databaseUrl,
        FRONTEND_URL: frontend,
        SOCKET_CORS_ORIGIN: frontend,
        JWT_SECRET: 'neuroagenda-e2e-access-only',
        JWT_REFRESH_SECRET: 'neuroagenda-e2e-refresh-only',
      },
    },
    {
      command: 'npx next dev --hostname 127.0.0.1 --port 3301',
      cwd: __dirname,
      url: `${frontend}/login`,
      timeout: 90_000,
      env: { NEXT_PUBLIC_API_URL: api },
    },
  ],
});
