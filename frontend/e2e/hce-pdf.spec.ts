import { expect, test } from '@playwright/test';

const { withMedicamentosFixture } = require('../../backend/test/medicamentos-e2e-fixture.cjs');

test('guarda observaciones y signos vitales y genera la historia clínica firmada', async ({ page }, info) => {
  test.setTimeout(90_000);
  await withMedicamentosFixture(async ({ especialista, citaId, consultaId }: {
    especialista: { email: string; password: string }; citaId: string; consultaId: string;
  }) => {
    await page.goto('/login');
    await page.getByLabel(/correo electr/i).fill(especialista.email);
    await page.getByLabel(/^Contraseña\b/).fill(especialista.password);
    const login = page.waitForResponse((res) => res.request().method() === 'POST' && res.url().endsWith('/auth/login'));
    await page.getByRole('button', { name: /iniciar sesion/i }).click();
    const sesion = await login;
    expect(sesion.ok()).toBeTruthy();
    const api = sesion.url().replace('/auth/login', '');
    const headers = { Authorization: `Bearer ${(await sesion.json()).accessToken}` };
    await expect(page).toHaveURL(/\/especialista$/);
    await page.goto(`/especialista/mis-citas/${citaId}/atencion`);
    await expect(page.getByRole('button', { name: /próxima cita/i })).toHaveCount(0);

    const observaciones = page.getByRole('button', { name: /^\d+\. Observaciones$/ });
    await observaciones.click();
    const nota = page.getByRole('textbox', { name: 'Observaciones generales de la consulta' });
    await nota.fill('Observación clínica sintética.');
    await page.locator('section').filter({ has: nota }).getByRole('button', { name: 'Guardar observaciones' }).click();
    await expect(nota).not.toBeEditable();

    await page.getByRole('textbox', { name: 'FC', exact: true }).fill('72');
    await page.getByRole('textbox', { name: 'T°', exact: true }).fill('36,5');
    await page.getByRole('textbox', { name: 'Dolor (0-10)', exact: true }).fill('0');
    await page.getByRole('textbox', { name: 'Peso (kg)', exact: true }).fill('70');
    await page.getByRole('textbox', { name: 'Talla (cm)', exact: true }).fill('175');
    const medicion = page.waitForResponse((res) => res.request().method() === 'POST' && res.url().endsWith('/signo-vital'));
    await page.getByRole('button', { name: 'Agregar medición' }).click();
    const guardada = await medicion;
    expect(guardada.ok(), await guardada.text()).toBeTruthy();
    expect(await guardada.json()).toMatchObject({ frecuenciaCardiaca: 72, temperatura: 36.5, dolorEVA: 0, imc: 22.9 });
    await page.reload();
    await observaciones.click();
    await expect(nota).toHaveValue('Observación clínica sintética.');
    await expect(page.getByRole('textbox', { name: 'Dolor (0-10)', exact: true })).toHaveValue('0');

    const consultaUrl = `${api}/hce/consulta/${consultaId}`;
    const actualizada = await page.request.patch(consultaUrl, { headers, data: { enfermedadActual: 'Enfermedad actual sintética.' } });
    expect(actualizada.ok(), await actualizada.text()).toBeTruthy();
    const diagnostico = { codigo: 'Z00', descripcion: 'Diagnóstico sintético', estado: 'PRESUNTIVO' };
    const anonimo = await page.request.post(`${consultaUrl}/diagnostico`, { data: diagnostico });
    expect(anonimo.status()).toBe(401);
    const creado = await page.request.post(`${consultaUrl}/diagnostico`, { headers, data: diagnostico });
    expect(creado.ok(), await creado.text()).toBeTruthy();
    const diagnosticoId = (await creado.json()).id;
    const firma = await page.request.post(`${consultaUrl}/firmar`, { headers, data: { password: especialista.password } });
    expect(firma.ok(), await firma.text()).toBeTruthy();
    expect((await firma.json()).pdfPendiente).toBe(false);
    const confirmar = await page.request.patch(`${api}/hce/diagnostico/${diagnosticoId}/confirmar`, { headers });
    expect(confirmar.status()).toBe(409);
    const pdf = await page.request.get(`${consultaUrl}/pdf`, { headers });
    expect(pdf.ok()).toBeTruthy();
    const contenido = await pdf.body();
    expect(contenido.subarray(0, 5).toString()).toBe('%PDF-');
    await info.attach('historia-clinica-sintetica', { body: contenido, contentType: 'application/pdf' });
  });
});
