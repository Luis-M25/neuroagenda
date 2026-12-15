import { act, renderHook } from '@testing-library/react';
import { ApiError } from '@/lib/api/client';
import { especialistasApi } from '@/lib/api/especialistas.api';
import { useValidarIdentificacion } from './use-validar-identificacion';

jest.mock('@/lib/api/especialistas.api', () => ({
  especialistasApi: { validarIdentificacion: jest.fn() },
}));

const validar = jest.mocked(especialistasApi.validarIdentificacion);

describe('useValidarIdentificacion', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    validar.mockReset();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('no consulta si la cédula está incompleta o es inválida', () => {
    const { result, rerender } = renderHook(({ numero }) => useValidarIdentificacion('CEDULA', numero, true), {
      initialProps: { numero: '3019827' },
    });

    rerender({ numero: '3019827349' });
    act(() => jest.advanceTimersByTime(500));

    expect(result.current.estado.estado).toBe('invalida');
    expect(validar).not.toHaveBeenCalled();
  });

  it('descarta la respuesta de una cédula anterior aunque llegue después de la actual', async () => {
    let rechazarConsultaAnterior!: (error: Error) => void;
    validar.mockImplementationOnce(() => new Promise<void>((_resolve, reject) => {
      rechazarConsultaAnterior = reject;
    })).mockResolvedValueOnce(undefined);
    const { result, rerender } = renderHook(({ numero }) => useValidarIdentificacion('CEDULA', numero, true), {
      initialProps: { numero: '3019827348' },
    });
    act(() => jest.advanceTimersByTime(400));
    const signalAnterior = validar.mock.calls[0][2];

    rerender({ numero: '3021729847' });
    expect(result.current.estado.estado).toBe('consultando');
    expect(signalAnterior.aborted).toBe(true);
    await act(async () => { jest.advanceTimersByTime(400); });
    expect(result.current.estado.estado).toBe('disponible');

    await act(async () => {
      rechazarConsultaAnterior(new ApiError({ statusCode: 409, field: 'numeroIdentificacion', message: 'Documento registrado' }));
    });
    expect(result.current.estado.estado).toBe('disponible');
  });
});
