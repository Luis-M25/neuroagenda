import { act, renderHook } from '@testing-library/react';
import type { ChangeEvent } from 'react';
import { pacientesApi } from '@/lib/api-client';
import type { Paciente } from '@/types/api';
import { usePacienteQuick } from './usePacienteQuick';

jest.mock('@/lib/api-client', () => ({
  pacientesApi: { findByIdentificacion: jest.fn(), create: jest.fn() },
}));

const buscarPaciente = jest.mocked(pacientesApi.findByIdentificacion);
const pacienteRegistrado = { id: 'paciente-de-prueba' } as Paciente;

function escribirCedula(value: string) {
  return { currentTarget: { name: 'numeroIdentificacion', value } } as ChangeEvent<HTMLInputElement>;
}

describe('Verificación de cédula en creación rápida', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    jest.useRealTimers();
    jest.resetAllMocks();
  });

  it('no consulta una cédula inválida y detecta una registrada antes de guardar', async () => {
    buscarPaciente.mockResolvedValue(pacienteRegistrado);
    const { result } = renderHook(() => usePacienteQuick());
    act(() => result.current.openQuickPaciente());
    act(() => result.current.handleQuickChange(escribirCedula('1300000008')));
    await act(async () => { jest.runOnlyPendingTimers(); });
    expect(buscarPaciente).not.toHaveBeenCalled();

    act(() => result.current.handleQuickChange(escribirCedula('1300000005')));
    expect(result.current.verificandoCedula).toBe(true);
    await act(async () => { jest.runOnlyPendingTimers(); });
    expect(buscarPaciente).toHaveBeenCalledWith('1300000005', expect.objectContaining({ cache: 'no-store' }));
    expect(result.current.quickErrors.numeroIdentificacion).toMatch(/ya existe/i);
    await act(async () => result.current.handleQuickSave());
    expect(pacientesApi.create).not.toHaveBeenCalled();
  });

  it('ignora la respuesta de una cédula que el usuario ya corrigió', async () => {
    let resolverAnterior!: (paciente: Paciente) => void;
    buscarPaciente
      .mockImplementationOnce(() => new Promise((resolve) => { resolverAnterior = resolve; }))
      .mockResolvedValueOnce(null);
    const { result } = renderHook(() => usePacienteQuick());
    act(() => result.current.openQuickPaciente());
    act(() => result.current.handleQuickChange(escribirCedula('1300000005')));
    act(() => { jest.runOnlyPendingTimers(); });
    const signal = buscarPaciente.mock.calls[0][1]?.signal;

    act(() => result.current.handleQuickChange(escribirCedula('1700000001')));
    expect(signal?.aborted).toBe(true);
    await act(async () => { jest.runOnlyPendingTimers(); });
    expect(buscarPaciente).toHaveBeenCalledTimes(2);
    await act(async () => { resolverAnterior(pacienteRegistrado); });
    expect(result.current.quickErrors.numeroIdentificacion).toBe('');
    expect(result.current.verificandoCedula).toBe(false);
  });
});
