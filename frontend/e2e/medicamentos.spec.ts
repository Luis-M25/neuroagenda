import { expect, test as base, type Page } from '@playwright/test';
import { verificarDisenoAdaptable } from './diseno-admin';
const { withMedicamentosFixture } = require('../../backend/test/medicamentos-e2e-fixture.cjs');
type Cuenta = { email: string; password: string };
type Fixture = {
  admision: Cuenta; especialista: Cuenta; otroEspecialista: Cuenta; especialidad: string;
  especialidadId: string; citaId: string; nombreMedicamento: string;
};
const test = base.extend<{ datos: Fixture }>({
  datos: async ({}, use) => { await withMedicamentosFixture(use); },
});
test.use({ timezoneId: 'America/Guayaquil' });

async function entrar(page: Page, cuenta: Cuenta, destino: RegExp) {
  await page.goto('/login');
  await page.getByLabel(/correo electr/i).fill(cuenta.email);
  await page.getByLabel(/^Contraseña\b/).fill(cuenta.password);
  const login = page.waitForResponse((response) =>
    response.request().method() === 'POST' && response.url().endsWith('/auth/login'));
  await page.getByRole('button', { name: /iniciar sesión/i }).click();
  const response = await login;
  expect(response.ok()).toBe(true);
  await expect(page).toHaveURL(destino, { timeout: 25_000 });
  return { accessToken: (await response.json()).accessToken as string, api: response.url().replace('/auth/login', '') };
}

test('admisión gestiona el catálogo y el especialista escribe la cantidad de la receta', async ({ page, browser, datos }) => {
  test.setTimeout(120_000);
  await entrar(page, datos.admision, /\/admin$/);
  await test.step('el panel, las listas y el formulario de citas se adaptan al ancho', () => verificarDisenoAdaptable(page));
  await page.goto('/admin/hce/configuracion');
  await expect(page.getByRole('heading', { name: 'Módulos por especialidad' })).toBeVisible();
  const tarjeta = page.getByRole('button', { name: new RegExp(datos.especialidad) });
  const indicador = tarjeta.locator('[aria-hidden="true"][style]');
  await expect(indicador).toBeVisible();
  const color = await indicador.evaluate((elemento) => getComputedStyle(elemento).backgroundColor);
  expect(color).not.toBe('rgb(107, 114, 128)');
  expect(color).not.toBe('rgba(0, 0, 0, 0)');
  await tarjeta.click();
  const tituloEspecialidad = page.getByRole('heading', { name: datos.especialidad, exact: true });
  await expect(tituloEspecialidad.locator('..').locator('[aria-hidden="true"][style]')).toHaveCSS('background-color', color);
  await page.getByRole('button', { name: 'Volver a especialidades' }).click();
  await page.getByRole('button', { name: /^Privacidad de diagnósticos/ }).click();
  await expect(page.getByRole('heading', { name: 'Privacidad de diagnósticos entre especialidades' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Módulos por especialidad' })).toHaveCount(0);
  const permisos = page.getByRole('button', { name: /^Permisos del catálogo/ });
  const medicamentos = page.getByRole('button', { name: /^Medicamentos/ });
  await expect(permisos).toHaveCount(0);
  await medicamentos.click();
  await expect(page.getByLabel('Especialidad del catálogo')).toHaveCount(0);
  const agregar = page.getByRole('button', { name: 'Agregar medicamento', exact: true });
  await agregar.click();
  await expect(page.getByRole('dialog', { name: 'Nuevo medicamento' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(agregar).toBeFocused();
  await agregar.click();
  await expect(page.getByLabel('Concentración')).toBeVisible();
  await expect(page.getByLabel('Forma farmacéutica')).toBeVisible();
  await expect(page.getByLabel('Presentación')).toHaveCount(0);
  await expect(page.getByLabel('Dosis')).toHaveCount(0);
  const dialogoNuevo = page.getByRole('dialog', { name: 'Nuevo medicamento' });
  const nombreCampo = dialogoNuevo.getByLabel('Medicamento (DCI)');
  const formaCampo = dialogoNuevo.getByLabel('Forma farmacéutica');
  const cantidadCampo = dialogoNuevo.getByLabel('Cantidad en números');
  const letrasCampo = dialogoNuevo.getByLabel('Cantidad en letras');
  const viewportCatalogo = page.viewportSize()!;
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: viewportCatalogo.height });
    const nombre = (await nombreCampo.boundingBox())!;
    const forma = (await formaCampo.boundingBox())!;
    const cantidad = (await cantidadCampo.boundingBox())!;
    const letras = (await letrasCampo.boundingBox())!;
    expect([forma.height, cantidad.height, letras.height]).toEqual([nombre.height, nombre.height, nombre.height]);
    if (width === 1280) {
      expect(forma.y).toBe(nombre.y);
      expect(letras.y).toBe(cantidad.y);
    }
  }
  await page.setViewportSize(viewportCatalogo);
  for (const [label, value] of [
    ['Medicamento (DCI)', datos.nombreMedicamento], ['Concentración', '500 mg'], ['Cantidad en números', '2'],
  ]) {
    await page.getByLabel(label, { exact: false }).fill(value);
  }
  await expect(page.getByLabel('Cantidad en letras')).toHaveValue('dos');
  await page.getByRole('button', { name: 'Guardar medicamento' }).click();
  const fila = page.getByRole('listitem').filter({ hasText: datos.nombreMedicamento });
  await expect(fila).toContainText('2 (dos)');
  const contexto = await browser.newContext({ timezoneId: 'America/Guayaquil' });
  try {
    const especialista = await contexto.newPage();
    const { accessToken, api } = await entrar(especialista, datos.especialista, /\/especialista$/);
    const headers = { Authorization: `Bearer ${accessToken}` };
    const catalogo = `${api}/hce/medicamentos`;
    const propios = `${catalogo}/mi-catalogo`;
    const ruta = `/especialista/mis-citas/${datos.citaId}/atencion`;
    await especialista.goto(ruta);
    await test.step('Vacunas alinea la fecha con los campos de texto y ajusta el ancho', async () => {
      const viewport = especialista.viewportSize()!;
      await especialista.getByRole('button', { name: /Vacunas$/ }).click();
      const vacuna = especialista.getByRole('textbox', { name: 'Vacuna', exact: true });
      const fecha = especialista.getByLabel('Fecha de aplicación', { exact: true });
      try {
        for (const width of [360, 768, 1440]) {
          await especialista.setViewportSize({ width, height: viewport.height });
          const cajaVacuna = (await vacuna.boundingBox())!;
          const cajaFecha = (await fecha.boundingBox())!;
          expect(cajaFecha.height).toBe(cajaVacuna.height);
          expect(cajaFecha.width).toBeLessThan(cajaVacuna.width);
          expect(cajaFecha.x + cajaFecha.width).toBeLessThanOrEqual(width);
          if (width >= 768) expect(cajaFecha.y).toBe(cajaVacuna.y);
        }
      } finally {
        await especialista.setViewportSize(viewport);
      }
    });
    await test.step('Consulta completa los campos compatibles y bloquea los incompatibles', async () => {
      const consulta = especialista.locator('section').filter({ has: especialista.getByRole('combobox', { name: 'Tipo de consulta' }) });
      await consulta.getByRole('button', { name: 'Editar', exact: true }).click();
      const tipo = especialista.getByRole('combobox', { name: 'Tipo de consulta' });
      const modalidad = especialista.getByRole('combobox', { name: 'Modalidad' });
      const atencion = especialista.getByRole('combobox', { name: 'Tipo de atención' });
      await atencion.selectOption('Domiciliaria');
      await expect(modalidad).toHaveValue('Presencial');
      await modalidad.selectOption('Virtual');
      await expect(atencion).toHaveValue('Atención remota');
      await expect(atencion).toBeDisabled();
      await expect(atencion.getByRole('option', { name: 'A domicilio' })).toBeDisabled();
      await tipo.selectOption('Llamada telefónica');
      await expect(modalidad).toHaveValue('Virtual');
      await expect(modalidad).toBeDisabled();
      await tipo.selectOption('Control');
      await modalidad.selectOption('Presencial');
      await expect(atencion).toHaveValue('Atención en el instituto');
      await expect(atencion.getByRole('option', { name: 'A domicilio' })).toBeEnabled();
    });
    await test.step('los módulos funcionales aparecen una sola vez y conservan el registro', async () => {
      const ocupacion = especialista.getByRole('button', { name: /^\d+\. Historial ocupacional — Escritura$/i });
      const escritura = especialista.locator('section').filter({ has: ocupacion });
      const publicado = especialista.getByRole('button', { name: /^\d+\. Historial ocupacional — Visualización$/i });
      const visualizacion = especialista.locator('section').filter({ has: publicado });
      await expect(ocupacion).toBeVisible();
      await ocupacion.click();
      await escritura.getByRole('textbox', { name: '1. Historial ocupacional', exact: true }).fill('Historial sintético');
      await escritura.getByRole('textbox', { name: '2. Perfil ocupacional', exact: true }).fill('Perfil sintético');
      await escritura.getByRole('button', { name: 'Guardar registro', exact: true }).click();
      await publicado.click();
      const registro = visualizacion.getByRole('listitem').filter({ has: especialista.getByText(/^Registro 1 ·/) });
      await expect(registro).toBeVisible();
      const actividad = especialista.getByRole('button', { name: /^\d+\. Actividad y funcionalidad$/i });
      await expect(actividad).toHaveCount(1);
      await actividad.click();
      const texto = especialista.getByRole('textbox', { name: 'Actividades diarias, autonomía y participación', exact: true });
      await texto.fill('Nota funcional sintética');
      const guardada = especialista.waitForResponse((res) => res.request().method() === 'PUT' && res.url().endsWith('/actividad-funcional-unificada'));
      await especialista.getByRole('button', { name: 'Guardar actividad y funcionalidad' }).click();
      expect((await guardada).ok()).toBe(true);
      await expect(especialista.getByRole('button', { name: 'Editar actividad y funcionalidad' })).toBeVisible();
      await especialista.reload();
      await publicado.click();
      await expect(registro.getByText('Historial sintético', { exact: true })).toBeVisible();
      await expect(registro.getByText('Perfil sintético', { exact: true })).toBeVisible();
      await actividad.click();
      await expect(texto).toHaveValue('Nota funcional sintética');
    });
    await test.step('la evaluación se guarda como nota independiente de una consulta subsecuente', async () => {
      const condicion = especialista.getByRole('combobox', { name: 'Condición de consulta' });
      const tipo = especialista.getByRole('combobox', { name: 'Tipo de consulta' });
      const enfermedad = especialista.getByRole('textbox', { name: 'Enfermedad actual (obligatoria)', exact: true });
      const evaluacion = especialista.getByRole('textbox', { name: 'Evaluación', exact: true });
      await expect(enfermedad).toHaveValue('Cuadro previo de prueba');
      await expect(enfermedad).not.toBeEditable();
      const enfermedadSeccion = especialista.locator('section').filter({ has: enfermedad });
      await expect(especialista.locator('section[data-orden] > h3 > button').filter({ hasText: /^\d+\. (Evaluación|Enfermedad actual)/ }))
        .toHaveText([/^\d+\. Evaluación$/, /^\d+\. Enfermedad actual$/]);
      await expect(condicion.getByRole('option', { name: 'Primera vez' })).toBeDisabled();
      const consulta = especialista.locator('section').filter({ has: tipo });
      await consulta.getByRole('button', { name: 'Editar', exact: true }).click();
      await tipo.selectOption('Llamada telefónica');
      await condicion.selectOption('Primera vez');
      await expect(condicion).toHaveValue('Primera vez');
      await expect(evaluacion).toBeDisabled();
      await tipo.selectOption('Control');
      await expect(condicion).toHaveValue('Subsecuente');
      await enfermedadSeccion.getByRole('button', { name: 'Cambiar enfermedad actual', exact: true }).click();
      await enfermedad.fill('Enfermedad actual de prueba');
      await enfermedadSeccion.getByRole('button', { name: 'Guardar enfermedad actual', exact: true }).click();
      await expect(enfermedadSeccion.getByRole('button', { name: 'Cambiar enfermedad actual', exact: true })).toBeVisible();
      await expect(enfermedad).not.toBeEditable();
      const nota = 'Evaluación de seguimiento de prueba';
      await evaluacion.fill(nota);
      const seccion = especialista.locator('section').filter({ has: evaluacion });
      await expect(evaluacion).toHaveAccessibleDescription(`${nota.length} de 5000 caracteres`);
      const guardada = especialista.waitForResponse((res) =>
        res.request().method() === 'PATCH' && /\/hce\/consulta\/[^/]+$/.test(res.url()));
      await seccion.getByRole('button', { name: 'Guardar', exact: true }).click();
      const respuesta = await guardada;
      expect(respuesta.ok(), await respuesta.text()).toBe(true);
      await expect(seccion.getByRole('button', { name: 'Editar', exact: true })).toBeVisible();
      await expect(evaluacion).not.toBeEditable();
      await consulta.getByRole('button', { name: 'Guardar', exact: true }).click();
      await expect(consulta.getByRole('button', { name: 'Editar', exact: true })).toBeVisible();
      await especialista.reload();
      await expect(evaluacion).toHaveValue('Evaluación de seguimiento de prueba');
      await expect(enfermedad).toHaveValue('Enfermedad actual de prueba');
      await expect(tipo).toBeDisabled();
    });
    await test.step('el examen físico se puede corregir después de recargar', async () => {
      const examenFisico = especialista.getByRole('button', { name: /^\d+\. Examen Físico$/i });
      const region = especialista.getByRole('combobox', { name: 'Región', exact: true });
      const seccion = especialista.locator('section').filter({ has: region });
      const corregir = seccion.getByRole('button', { name: 'Corregir Abdomen', exact: true });
      await examenFisico.click();
      await region.selectOption('Abdomen');
      await seccion.getByRole('radio', { name: 'Sin patología', exact: true }).check();
      await seccion.getByRole('textbox', { name: 'Descripción', exact: true }).fill('Examen sintético');
      await seccion.getByRole('button', { name: 'Agregar región', exact: true }).click();
      await expect(corregir).toBeVisible();
      await especialista.reload();
      await examenFisico.click();
      await corregir.click();
      await expect(seccion.getByRole('textbox', { name: 'Descripción', exact: true })).toHaveValue('Examen sintético');
    });
    await test.step('el examen y sus resultados reaparecen al recargar', async () => {
      const formulario = especialista.getByRole('form', { name: 'Registrar examen' });
      await formulario.getByLabel(/Nombre del examen/).fill('Examen de laboratorio sintético');
      await formulario.getByLabel(/^Resultados/).fill('Resultado sintético');
      await formulario.getByRole('button', { name: 'Guardar examen', exact: true }).click();
      await expect(especialista.getByText('Resultado sintético', { exact: true })).toBeVisible();
      await especialista.reload();
      await expect(especialista.getByRole('heading', { name: 'Examen de laboratorio sintético' })).toBeVisible();
    });
    await especialista.getByRole('button', { name: /^\d+\. Receta$/ }).click();
    const selector = especialista.getByRole('button', { name: 'Buscar medicamento del catálogo' });
    const agregarReceta = especialista.getByRole('button', { name: 'Agregar medicamento', exact: true });
    await expect(agregarReceta).toBeDisabled();
    await especialista.setViewportSize({ width: 360, height: 720 });
    expect(await selector.evaluate((element) => {
      const limites = element.getBoundingClientRect();
      return limites.left >= 0 && limites.right <= window.innerWidth;
    })).toBe(true);
    await especialista.setViewportSize({ width: 1280, height: 800 });
    await expect(especialista.getByText('Gestionar catálogo compartido de medicamentos')).toHaveCount(0);
    const { items } = await (await especialista.request.get(propios, { headers })).json();
    const item = items.find((item: { medicamento: string }) => item.medicamento === datos.nombreMedicamento);
    const { id, activo, version, cantidadLetras, ...medicamento } = item;
    expect(cantidadLetras).toBe('dos');
    const otroContexto = await browser.newContext();
    try {
      const otroLogin = await otroContexto.request.post(`${api}/auth/login`, { data: datos.otroEspecialista });
      expect(otroLogin.ok()).toBe(true);
      const otro = await (await otroContexto.request.get(propios, {
        headers: { Authorization: `Bearer ${(await otroLogin.json()).accessToken}` },
      })).json();
      expect(otro.items).toEqual(expect.arrayContaining([expect.objectContaining({ id })]));
    } finally {
      await otroContexto.close();
    }
    expect((await especialista.request.put(`${catalogo}/${id}`, { headers, data: medicamento })).status()).toBe(403);

    await selector.click();
    await especialista.getByRole('textbox', { name: 'Buscar medicamento del catálogo' }).fill('ficticio');
    await especialista.getByRole('button', { name: `${datos.nombreMedicamento} — 500 mg — Comprimidos — Oral` }).click();
    await expect(especialista.getByText('500 mg · Comprimidos', { exact: true })).toBeVisible();
    const cantidadReceta = especialista.getByLabel('Cantidad en números');
    await expect(cantidadReceta).toHaveValue('');
    await expect(agregarReceta).toBeDisabled();
    await expect(especialista.getByText('Posología de prueba')).toHaveCount(0);
    const dosis = especialista.getByRole('textbox', { name: /^Dosis/ });
    await expect(dosis).toBeVisible();
    await dosis.fill('Posología de prueba');
    await especialista.getByRole('textbox', { name: /^Frecuencia/ }).fill('Frecuencia de prueba');
    await especialista.getByRole('textbox', { name: /^Duración/ }).fill('Duración de prueba');
    await expect(agregarReceta).toBeDisabled();
    await cantidadReceta.fill('7');
    await expect(especialista.getByText('En letras: siete', { exact: true })).toBeVisible();
    await expect(agregarReceta).toBeEnabled();
    await agregarReceta.click();
    await expect(especialista.getByText('Medicamento #2', { exact: true })).toBeVisible();
    await expect(agregarReceta).toBeDisabled();
    await especialista.getByTitle('Eliminar medicamento').last().click();
    expect((await especialista.request.patch(`${catalogo}/${id}/estado`, { headers, data: { activo: false } })).status()).toBe(403);
    await expect(especialista.getByRole('dialog', { name: 'Firmar receta' })).toHaveCount(0);
    await especialista.getByRole('button', { name: 'Firmar y Emitir Receta Médica' }).click();
    const firma = especialista.getByRole('dialog', { name: 'Firmar receta' });
    await firma.getByLabel('Contraseña').fill(datos.especialista.password);
    const emitida = especialista.waitForResponse((response) =>
      response.request().method() === 'POST' && /\/hce\/consulta\/[^/]+\/receta$/.test(response.url()));
    await firma.getByRole('button', { name: 'Confirmar firma' }).click();
    const resultado = await emitida;
    expect(resultado.ok()).toBe(true);
    const receta = await resultado.json();
    expect(receta.firmada).toBe(true);
    expect(receta.items[0]).toMatchObject({
      dosis: 'Posología de prueba', cantidad: '7', cantidadLetras: 'siete', concentracion: '500 mg',
    });
    const pdf = await especialista.request.get(`${api}/hce/receta/${receta.id}/pdf`, { headers });
    expect(pdf.ok()).toBe(true);
    expect((await pdf.body()).subarray(0, 5).toString()).toBe('%PDF-');
    await fila.getByRole('button', { name: 'Editar', exact: true }).click();
    const editor = page.getByRole('dialog', { name: 'Editar medicamento' });
    await editor.getByLabel('Cantidad en números').fill('3');
    await expect(editor.getByLabel('Cantidad en letras')).toHaveValue('tres');
    await editor.getByRole('button', { name: 'Guardar medicamento' }).click();
    await expect(fila).toContainText('3 (tres)');
    const guardada = await (await especialista.request.get(`${api}/hce/receta/${receta.id}`, { headers })).json();
    expect(guardada.hashDocumento).toBe(receta.hashDocumento);
    expect(guardada.items).toEqual(receta.items);

    await medicamentos.click();
    await fila.getByRole('button', { name: 'Desactivar', exact: true }).click();
    await expect(fila).toContainText('(inactivo)');
    const vigentes = await (await especialista.request.get(propios, { headers })).json();
    expect(vigentes.items).not.toEqual(expect.arrayContaining([expect.objectContaining({ id })]));
  } finally {
    await contexto.close();
  }
});
