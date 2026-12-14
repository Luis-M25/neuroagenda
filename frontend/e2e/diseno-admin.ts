import { expect, type Page } from '@playwright/test';

const vistas = [
  { ruta: '/admin', tablaAdaptable: true },
  { ruta: '/admin/pacientes', tablaAdaptable: true, accion: 'Nuevo paciente' },
  { ruta: '/admin/especialistas', tablaAdaptable: false, accion: 'Nuevo especialista' },
  { ruta: '/admin/citas', tablaAdaptable: true, accion: 'Nueva cita' },
];

export async function verificarDisenoAdaptable(page: Page) {
  const original = page.viewportSize();
  await page.setViewportSize({ width: 360, height: 520 });
  await page.getByRole('button', { name: 'Abrir menú' }).click();
  await expect(page.locator('#navegacion-principal')).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar menú' }).click();
  await expect(page.locator('#navegacion-principal')).toBeHidden();

  const campana = page.getByRole('button', { name: 'Notificaciones', exact: true });
  for (const vista of vistas) {
    await page.goto(vista.ruta);
    for (const width of [360, 768, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      if (vista.tablaAdaptable) {
        const tabla = page.getByRole('table').first();
        await expect(tabla.getByRole('cell').first()).toBeVisible();
        await expect(tabla.locator('tbody tr').first()).toHaveCSS('display', width < 1280 ? 'grid' : 'table-row');
        if (width === 1920) expect((await tabla.boundingBox())?.width).toBeGreaterThan(1350);
      }
      if (vista.accion) {
        const accion = page.getByRole('button', { name: vista.accion, exact: true });
        await expect(accion).toBeVisible();
        const cajaAccion = (await accion.boundingBox())!;
        const cajaCampana = (await campana.boundingBox())!;
        expect(cajaAccion.y, `${vista.ruta} a ${width}px`).toBeGreaterThanOrEqual(cajaCampana.y + cajaCampana.height);
      }
      if (vista.ruta === '/admin/citas') {
        const filtros = page.getByRole('form', { name: 'Filtros de citas' });
        const buscar = await filtros.getByRole('searchbox', { name: 'Buscar paciente' }).boundingBox();
        const desde = await filtros.getByLabel('Fecha inicial').boundingBox();
        const hasta = await filtros.getByLabel('Fecha final').boundingBox();
        expect(buscar?.height).toBeGreaterThanOrEqual(40);
        expect([desde?.height, hasta?.height]).toEqual([buscar?.height, buscar?.height]);
        expect(buscar?.width).toBeGreaterThan(desde!.width);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
  }

  await page.setViewportSize({ width: 360, height: 520 });
  await page.getByRole('button', { name: 'Nueva cita', exact: true }).click();
  const wizard = page.getByRole('dialog', { name: 'Nueva cita' });
  await expect(wizard.getByRole('button', { name: 'Siguiente' })).toBeInViewport();
  await expect(wizard.getByRole('button', { name: 'Cerrar nueva cita' })).toBeInViewport();
  expect((await wizard.boundingBox())?.width).toBe(360);
  await wizard.getByRole('button', { name: 'Cerrar nueva cita' }).click();
  await expect(wizard).toBeHidden();
  if (original) await page.setViewportSize(original);
}
