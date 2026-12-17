import { fireEvent, render, screen, within } from '@testing-library/react';
import { apiClient } from '@/lib/api/client';
import { useAuth } from '@/lib/auth-context';
import { TablasTrazabilidadHce } from './TablasTrazabilidadHce';

jest.mock('@/lib/api/client', () => ({ apiClient: jest.fn() }));
jest.mock('@/lib/auth-context', () => ({ useAuth: jest.fn() }));

const consultar = jest.mocked(apiClient);
const registro = { fecha: '2026-12-04T15:00:00.000Z', autor: 'Autora ficticia' };
const alergia = {
  id: 'alergia-prueba', tipo: 'MEDICAMENTO', gravedad: 'MODERADA', descripcion: 'Descripción ficticia',
  registro, actualizacion: { ...registro, autor: 'Editor ficticio' },
};

function iniciarSesion(rol: string) {
  jest.mocked(useAuth).mockReturnValue({ user: { id: 'usuario-prueba', rol } } as ReturnType<typeof useAuth>);
}

beforeEach(() => jest.resetAllMocks());

it('muestra en la misma fila el contenido, el autor y la última edición de una alergia', async () => {
  iniciarSesion('ADMIN');
  consultar.mockResolvedValue({ clinico: true, alergias: [alergia], antecedentes: [], examenes: [] });
  render(<TablasTrazabilidadHce pacienteId="paciente-prueba" />);
  const tabla = await screen.findByRole('table', { name: 'Alergias' });
  const fila = within(tabla).getByRole('row', { name: /Descripción ficticia/ });
  // MEDICAMENTO y MODERADA eran valores por defecto: no se muestran.
  expect(fila).not.toHaveTextContent(/medicamento|moderada/i);
  expect(fila).toHaveTextContent('Autora ficticia');
  expect(fila).toHaveTextContent('Editor ficticio');
  expect(fila.querySelector('time')).toHaveAttribute('datetime', registro.fecha);
});

it('muestra solo la trazabilidad en Admisión y permite reintentar ante un fallo', async () => {
  iniciarSesion('ADMISION');
  consultar.mockRejectedValueOnce(new Error('No disponible')).mockResolvedValueOnce({
    clinico: false, alergias: [{ ...alergia, actualizacion: null }], antecedentes: [], examenes: [],
  });
  render(<TablasTrazabilidadHce pacienteId="paciente-prueba" />);
  await screen.findByRole('alert');
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
  const tabla = await screen.findByRole('table', { name: 'Alergias' });
  expect(tabla).not.toHaveTextContent(/MODERADA|MEDICAMENTO|Descripción ficticia/);
  expect(tabla).toHaveTextContent('Autora ficticia');
  expect(tabla).toHaveTextContent('Sin actualizaciones');
});

it('no consulta la tabla administrativa desde una cuenta de especialista', () => {
  iniciarSesion('ESPECIALISTA');
  const { container } = render(<TablasTrazabilidadHce pacienteId="paciente-prueba" />);
  expect(container).toBeEmptyDOMElement();
  expect(consultar).not.toHaveBeenCalled();
});
