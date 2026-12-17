import { act, renderHook } from '@testing-library/react';
import { usePacienteForm } from './usePacienteForm';

jest.mock('@/lib/api-client', () => ({ pacientesApi: { getAll: jest.fn().mockResolvedValue([]) } }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

it('al editar un paciente carga en nombre propio sus nombres y los del contacto de emergencia', () => {
  const { result } = renderHook(() => usePacienteForm());

  act(() => result.current.openEdit({
    id: 'p1', nombres: 'JUAN CARLOS', apellidos: 'de la torre', emergenciaNombre: 'rosa VERA',
  }));

  expect(result.current.form).toMatchObject({
    nombres: 'Juan Carlos', apellidos: 'De la Torre', primerNombre: 'Juan', segundoNombre: 'Carlos',
    emergenciaNombre: 'Rosa Vera',
  });
});
