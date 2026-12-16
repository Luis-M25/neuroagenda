import { act, renderHook, waitFor } from '@testing-library/react';
import { useCarga, type OpcionesCarga } from '@/hooks/useCarga';

type Props = { clave: string | null; opciones?: OpcionesCarga<string> };

function pendiente<T>() {
  let resolver!: (valor: T) => void;
  let rechazar!: (motivo: unknown) => void;
  const promesa = new Promise<T>((res, rej) => { resolver = res; rechazar = rej; });
  return { promesa, resolver, rechazar };
}

function montar(cargar: jest.Mock, props: Props) {
  return renderHook(({ clave, opciones }: Props) => useCarga(clave, cargar, opciones), { initialProps: props });
}

describe('useCarga', () => {
  it('empieza cargando y expone los datos al responder', async () => {
    const cargar = jest.fn().mockResolvedValue('sedes');
    const { result } = montar(cargar, { clave: 'sedes' });

    expect(result.current).toMatchObject({ cargando: true, datos: undefined, error: undefined });
    await waitFor(() => expect(result.current.cargando).toBe(false));
    expect(result.current.datos).toBe('sedes');
    expect(cargar).toHaveBeenCalledTimes(1);
    expect(cargar.mock.calls[0][0]).toBeInstanceOf(AbortSignal);
  });

  it('no pide nada con clave nula', () => {
    const cargar = jest.fn().mockResolvedValue('x');
    const { result } = montar(cargar, { clave: null });

    expect(result.current).toMatchObject({ cargando: false, datos: undefined, error: undefined });
    expect(cargar).not.toHaveBeenCalled();
  });

  it('vuelve a cargar al cambiar la clave y descarta la respuesta tardía de la anterior', async () => {
    const primera = pendiente<string>();
    const cargar = jest.fn().mockReturnValueOnce(primera.promesa).mockResolvedValueOnce('B');
    const { result, rerender } = montar(cargar, { clave: 'A' });
    const senalA: AbortSignal = cargar.mock.calls[0][0];

    rerender({ clave: 'B' });
    expect(senalA.aborted).toBe(true);
    await waitFor(() => expect(result.current.datos).toBe('B'));

    await act(async () => primera.resolver('A'));
    expect(result.current).toMatchObject({ datos: 'B', cargando: false });
  });

  it('oculta los datos de otra clave salvo que se pida conservarlos', async () => {
    const segunda = pendiente<string>();
    const cargar = jest.fn().mockResolvedValueOnce('A').mockReturnValueOnce(segunda.promesa);
    const { result, rerender } = montar(cargar, { clave: 'A' });
    await waitFor(() => expect(result.current.datos).toBe('A'));

    rerender({ clave: 'B' });
    expect(result.current).toMatchObject({ cargando: true, datos: undefined });
    rerender({ clave: 'B', opciones: { conservarAnteriores: true } });
    expect(result.current).toMatchObject({ cargando: true, datos: 'A' });

    await act(async () => segunda.resolver('B'));
    expect(result.current).toMatchObject({ cargando: false, datos: 'B' });
  });

  it('recargar vuelve a pedir la misma clave y conserva los datos mientras tanto', async () => {
    const recarga = pendiente<string>();
    const cargar = jest.fn().mockResolvedValueOnce('v1').mockReturnValueOnce(recarga.promesa);
    const { result } = montar(cargar, { clave: 'lista' });
    await waitFor(() => expect(result.current.datos).toBe('v1'));

    act(() => result.current.recargar());
    expect(result.current).toMatchObject({ cargando: true, datos: 'v1' });
    expect(cargar).toHaveBeenCalledTimes(2);

    await act(async () => recarga.resolver('v2'));
    expect(result.current).toMatchObject({ cargando: false, datos: 'v2' });
  });

  it('informa el error y conserva los datos si falla una recarga', async () => {
    const alError = jest.fn();
    const cargar = jest.fn().mockResolvedValueOnce('v1').mockRejectedValueOnce(new Error('Sin conexión'));
    const { result } = montar(cargar, { clave: 'lista', opciones: { alError } });
    await waitFor(() => expect(result.current.datos).toBe('v1'));

    act(() => result.current.recargar());
    await waitFor(() => expect(result.current.cargando).toBe(false));
    expect(result.current.error?.message).toBe('Sin conexión');
    expect(result.current.datos).toBe('v1');
    expect(alError).toHaveBeenCalledWith(expect.objectContaining({ message: 'Sin conexión' }));
  });

  it('convierte en Error los rechazos que no lo son y no muestra datos de otra clave', async () => {
    const cargar = jest.fn().mockResolvedValueOnce('A').mockRejectedValueOnce('caída');
    const { result, rerender } = montar(cargar, { clave: 'A' });
    await waitFor(() => expect(result.current.datos).toBe('A'));

    rerender({ clave: 'B' });
    await waitFor(() => expect(result.current.cargando).toBe(false));
    expect(result.current.error).toBeInstanceOf(Error);
    expect(result.current.error?.message).toBe('caída');
    expect(result.current.datos).toBeUndefined();
  });

  it('entrega cada respuesta a alCargar', async () => {
    const alCargar = jest.fn();
    const cargar = jest.fn().mockResolvedValue('datos');
    montar(cargar, { clave: 'x', opciones: { alCargar } });

    await waitFor(() => expect(alCargar).toHaveBeenCalledWith('datos'));
  });

  describe('con retraso', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('espera antes de pedir y solo pide la última clave', async () => {
      const cargar = jest.fn().mockResolvedValue('resultado');
      const { result, rerender } = montar(cargar, { clave: 'an', opciones: { retraso: 300 } });
      expect(result.current.cargando).toBe(true);

      act(() => jest.advanceTimersByTime(200));
      rerender({ clave: 'ana', opciones: { retraso: 300 } });
      act(() => jest.advanceTimersByTime(200));
      expect(cargar).not.toHaveBeenCalled();

      await act(async () => { jest.advanceTimersByTime(100); });
      expect(cargar).toHaveBeenCalledTimes(1);
      expect(result.current).toMatchObject({ cargando: false, datos: 'resultado' });
    });
  });

  it('cancela la petición al desmontar', () => {
    const cargar = jest.fn().mockReturnValue(new Promise(() => {}));
    const { unmount } = montar(cargar, { clave: 'x' });
    const senal: AbortSignal = cargar.mock.calls[0][0];

    unmount();
    expect(senal.aborted).toBe(true);
  });
});
