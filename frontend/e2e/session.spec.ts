import { expect, test as base, type Page } from '@playwright/test';

const { withSessionUsers } = require('../../backend/test/session-e2e-fixture.cjs');
type Credentials = { email: string; password: string };
type Users = { portero: Credentials; auditor: Credentials };

const test = base.extend<{ users: Users }>({
  users: async ({}, use) => { await withSessionUsers(use); },
});

async function login(page: Page, credentials: Credentials) {
  await page.getByLabel(/correo electr/i).fill(credentials.email);
  await page.getByLabel(/^Contraseña\b/).fill(credentials.password);
  await page.getByRole('button', { name: /iniciar sesion/i }).click();
}

test('redirige sin sesión, inicia como portero, restaura al recargar y cierra sesión', async ({ page, users }) => {
  await page.goto('/portero');
  await expect(page).toHaveURL(/\/login$/);
  await login(page, users.portero);
  await expect(page).toHaveURL(/\/portero$/);
  await expect(page.getByText(users.portero.email)).toBeVisible();

  const refreshCookie = (await page.context().cookies()).find((cookie) => cookie.name === 'refreshToken');
  expect(refreshCookie).toMatchObject({ httpOnly: true, sameSite: 'Strict' });
  const stored = await page.evaluate(() => ({
    token: localStorage.getItem('accessToken'),
    user: localStorage.getItem('user'),
  }));
  expect(stored).toEqual({ token: null, user: null });

  const refreshed = page.waitForResponse((response) =>
    response.url().endsWith('/auth/refresh') && response.status() < 300);
  await page.reload();
  await refreshed;
  await expect(page.getByText(users.portero.email)).toBeVisible();

  await page.getByRole('button', { name: 'Salir' }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect((await page.context().cookies()).some((cookie) => cookie.name === 'refreshToken')).toBe(false);
  await page.goto('/portero');
  await expect(page).toHaveURL(/\/login$/);
});

test('envía al auditor a su panel y rechaza la navegación al panel de portería', async ({ page, users }) => {
  await page.goto('/login');
  await login(page, users.auditor);
  await expect(page).toHaveURL(/\/auditor$/);
  const auditorPanel = page.getByRole('heading', { name: 'Auditoría de Historias Clínicas' });
  await expect(auditorPanel).toBeVisible();

  await page.goto('/portero');
  await expect(page).toHaveURL(/\/auditor$/);
  await expect(auditorPanel).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Portero', exact: true })).toHaveCount(0);
});
