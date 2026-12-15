import { expect, type Page } from '@playwright/test';

const vistas = [
  { ruta: '/admin', tablaAdaptable: true },
  { ruta: '/admin/pacientes', tablaAdaptable: true, accion: 'Nuevo paciente' },
  { ruta: '/admin/especialistas', tablaAdaptable: true, accion: 'Nuevo especialista' },
  { ruta: '/admin/horarios', tablaAdaptable: false, accion: 'Nuevo bloque' },
  { ruta: '/admin/citas', tablaAdaptable: true, accion: 'Nueva cita' },
];

async function seleccionarHorario(page: Page) {
  const nuevo = page.getByRole('button', { name: 'Nuevo bloque', exact: true });
  await expect(nuevo).toBeDisabled();
  const filtros = page.getByRole('form', { name: 'Filtros de búsqueda' });
  await filtros.getByRole('button', { name: 'Especialista', exact: true }).press('Enter');
  await filtros.getByRole('button', { name: /^Especialista Pruebas/ }).click();
  await expect(nuevo).toBeEnabled();

  const tabla = page.getByRole('table', { name: 'Horario semanal' });
  await expect(tabla.getByRole('columnheader')).toHaveCount(8);
  await expect(tabla.locator('tbody tr').first().getByRole('cell')).toHaveCount(7);
  await tabla.getByRole('button', { name: 'Agregar bloque el domingo' }).click();
  await expect(page.locator('select[name="diaSemana"]')).toHaveValue('0');
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
}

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
    const compacta = vista.ruta !== '/admin';
    const esCitas = vista.ruta === '/admin/citas';
    const esHorarios = vista.ruta === '/admin/horarios';
    if (esHorarios) await seleccionarHorario(page);
    for (const width of compacta ? [360, 768, 1366, 1920] : [360, 768, 1920]) {
      await page.setViewportSize({ width, height: width === 1366 ? 600 : 800 });
      const tabla = page.getByRole('table').first();
      const fila = tabla.locator('tbody tr').first();
      await expect(fila).toBeVisible();
      if (vista.tablaAdaptable) await expect(fila).toHaveCSS('display', width < 1280 ? 'grid' : 'table-row');
      if (width === 1920) {
        const ancho = (await tabla.boundingBox())!.width;
        // Todas las páginas usan el ancho disponible, con un tope común de 1600 px.
        expect(ancho).toBeGreaterThan(1350);
        expect(ancho).toBeLessThanOrEqual(1600);
      }
      if (width === 1366) {
        expect((await tabla.boundingBox())!.y).toBeLessThan(350);
        await expect(fila).toBeInViewport();
      }
      if (vista.accion) {
        const accion = page.getByRole('button', { name: vista.accion, exact: true });
        await expect(accion).toBeVisible();
        const cajaAccion = (await accion.boundingBox())!;
        const cajaCampana = (await campana.boundingBox())!;
        // La campana no debe tapar la acción principal (barra superior en móvil, menú lateral en escritorio).
        const separadas = cajaAccion.y >= cajaCampana.y + cajaCampana.height || cajaAccion.x >= cajaCampana.x + cajaCampana.width
          || cajaCampana.x >= cajaAccion.x + cajaAccion.width || cajaCampana.y >= cajaAccion.y + cajaAccion.height;
        expect(separadas, `${vista.ruta} a ${width}px`).toBe(true);
      }
      if (esCitas) {
        const filtros = page.getByRole('form', { name: 'Filtros de búsqueda' });
        const buscar = await filtros.getByRole('searchbox', { name: 'Buscar paciente' }).boundingBox();
        const desde = await filtros.getByLabel('Fecha inicial').boundingBox();
        const hasta = await filtros.getByLabel('Fecha final').boundingBox();
        expect(buscar?.height).toBeGreaterThanOrEqual(width < 640 ? 44 : 32);
        expect([desde?.height, hasta?.height]).toEqual([buscar?.height, buscar?.height]);
        expect(buscar?.width).toBeGreaterThan(desde!.width);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
    if (compacta) {
      const filtros = page.getByRole('form', { name: 'Filtros de búsqueda' });
      const resumen = page.locator('summary').filter({ hasText: 'Filtros de búsqueda' });
      await resumen.click();
      await expect(filtros).toBeHidden();
      await resumen.press('Enter');
      await expect(filtros).toBeVisible();
    }
  }

  const filtros = page.getByRole('form', { name: 'Filtros de búsqueda' });
  await filtros.getByRole('button', { name: 'Hoy', exact: true }).click();
  const hoy = await filtros.getByLabel('Fecha inicial').inputValue();
  expect(hoy).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  await expect(filtros.getByLabel('Fecha final')).toHaveValue(hoy);
  await filtros.getByRole('button', { name: 'Esta semana', exact: true }).click();
  const inicioSemana = await filtros.getByLabel('Fecha inicial').inputValue();
  const finSemana = await filtros.getByLabel('Fecha final').inputValue();
  expect(new Date(`${inicioSemana}T00:00:00Z`).getUTCDay()).toBe(1);
  expect(new Date(`${finSemana}T00:00:00Z`).getUTCDay()).toBe(0);
  const estado = filtros.getByRole('button', { name: 'Confirmada', exact: true });
  await estado.click();
  await expect(estado).toHaveAttribute('aria-pressed', 'true');
  await expect(filtros.getByLabel('Estado de la cita')).toHaveValue('CONFIRMADA');
  await filtros.getByRole('button', { name: 'Limpiar filtros' }).click();
  await expect(filtros.getByLabel('Fecha inicial')).toHaveValue('');
  await expect(filtros.getByLabel('Estado de la cita')).toHaveValue('');

  const primeraFila = page.getByRole('table', { name: 'Citas', exact: true }).locator('tbody tr').first();
  const mas = primeraFila.getByRole('button', { name: 'Más acciones' });
  await mas.click();
  const cancelar = primeraFila.getByRole('button', { name: 'Cancelar cita', exact: true });
  await expect(cancelar).toBeVisible();
  await cancelar.press('Escape');
  await expect(cancelar).toBeHidden();
  await expect(mas).toBeFocused();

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
