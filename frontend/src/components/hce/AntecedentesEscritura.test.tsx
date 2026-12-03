import { fireEvent, render, screen, within } from '@testing-library/react';
import { apiClient } from '@/lib/api/client';
import { AntecedentesEscritura, useAntecedentesEspecializados } from './AntecedentesEscritura';
import { AntecedentesVisualizacion } from './AntecedentesVisualizacion';

jest.mock('@/lib/api/client', () => ({ apiClient: jest.fn() }));

const bloque = (modulo: string, campos: Record<string, string>) => ({
  modulo: `evaluacion_especializada_${modulo}`, titulo: modulo, campos,
});

it('conserva el borrador entre pestañas y lo muestra en Visualización solo cuando la consulta está firmada', async () => {
  const datos = { estructuraDinamicaFamiliar: 'Registro familiar anterior' };
  const bloques = [
    bloque('medicos', { perdidaVisualAuditiva: 'Historial de pérdida visual y/o auditiva', dispositivos: 'Uso de dispositivos electrónicos' }),
    bloque('vocales', { disfonia: 'Disfonía', antecedentesVocales: 'Otros antecedentes vocales' }),
    bloque('postnatal', { hitoMotorGrueso: 'Edad del hito motor grueso', otrosPostnatales: 'Otros' }),
    bloque('familiar', { estructuraDinamicaFamiliar: 'Registro anterior', estructuraFamiliar: 'Estructura de la familia actual', dinamicaFamiliar: 'Dinámica de la familia actual' }),
  ];
  const api = jest.mocked(apiClient);
  const actualizado = { ...datos, disfonia: 'Detalle de prueba', hitoMotorGrueso: 'Edad anotada' };
  api.mockImplementation(async (url, options) => {
    if (options?.method === 'PATCH') return actualizado as never;
    if (url.includes('antecedentes-visualizacion')) return { bloques, anteriores: [], firmados: [] } as never;
    return { limite: 1000, bloques, datos } as never;
  });

  function Pantalla({ firmada }: { firmada: boolean }) {
    const estado = useAntecedentesEspecializados('consulta-prueba');
    return (
      <>
        <section aria-label="Visualización"><AntecedentesVisualizacion pacienteId="paciente-prueba" firmada={firmada} /></section>
        <AntecedentesEscritura consultaId="consulta-prueba" editable={!firmada} estado={estado} />
      </>
    );
  }
  const { rerender } = render(<Pantalla firmada={false} />);
  await screen.findByRole('textbox', { name: /uso de dispositivos electrónicos/i });
  fireEvent.click(screen.getByRole('checkbox', { name: 'Disfonía' }));
  fireEvent.change(screen.getByRole('textbox', { name: /detalle de disfonía/i }), { target: { value: 'Detalle de prueba' } });
  const vista = within(screen.getByRole('region', { name: 'Visualización' }));
  expect(vista.queryByText('Detalle de prueba')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Historia Personal' }));
  const hitos = within(screen.getByRole('group', { name: 'Edad de alcance de logros referenciales' }));
  fireEvent.change(hitos.getByRole('textbox', { name: /motor grueso/i }), { target: { value: 'Edad anotada' } });
  expect(screen.getByRole('textbox', { name: /^otros/i })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Guardar antecedentes' }));
  expect(await screen.findByRole('button', { name: 'Guardar antecedentes' })).toBeDisabled();
  expect(vista.queryByText('Detalle de prueba')).not.toBeInTheDocument();
  expect(api).toHaveBeenLastCalledWith(expect.any(String), {
    method: 'PATCH', body: JSON.stringify({ disfonia: 'Detalle de prueba', hitoMotorGrueso: 'Edad anotada' }),
  });
  api.mockResolvedValueOnce({
    bloques,
    anteriores: [{ id: 'anterior', ambito: 'PERSONAL', tipo: 'ENFERMEDAD', descripcion: 'Antecedente anterior de prueba' }],
    firmados: [
      { id: 'consulta-prueba', especialidad: 'Terapia Ocupacional', fecha: '2026-12-01T15:00:00Z', datos: actualizado },
      { id: 'consulta-previa', especialidad: 'Fonoaudiología', fecha: '2026-11-30T15:00:00Z', datos: { disfonia: 'Segundo registro' } },
    ],
  });
  rerender(<Pantalla firmada />);
  await vista.findByText('Detalle de prueba');
  const disfonia = vista.getByText('Disfonía:', { selector: 'dt' });
  expect(vista.getAllByText('Disfonía:', { selector: 'dt' })).toHaveLength(1);
  const aportes = within(disfonia.parentElement!);
  expect(aportes.getAllByRole('listitem')).toHaveLength(2);
  expect(aportes.getByText('Terapia Ocupacional').closest('li')).toHaveTextContent('Detalle de prueba');
  expect(aportes.getByText('Fonoaudiología').closest('li')).toHaveTextContent('Segundo registro');
  expect(vista.queryByText('Consultas firmadas')).not.toBeInTheDocument();
  expect(vista.queryByText('Registros anteriores')).not.toBeInTheDocument();
  expect(vista.queryByText('Antecedente anterior de prueba')).not.toBeInTheDocument();
  expect(vista.getByText('Registro familiar anterior')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Guardar antecedentes' })).not.toBeInTheDocument();
});
