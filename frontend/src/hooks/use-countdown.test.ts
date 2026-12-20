import { act, renderHook } from '@testing-library/react';
import { useCountdown } from './use-countdown';

describe('useCountdown', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-14T12:00:00Z'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('descuenta contra la hora final', () => {
    const fin = Date.now() + 5_000;
    const { result } = renderHook(() => useCountdown(fin));

    expect(result.current).toBe(5);

    act(() => {
      jest.advanceTimersByTime(2_000);
    });
    expect(result.current).toBe(3);

    act(() => {
      jest.advanceTimersByTime(4_000);
    });
    expect(result.current).toBe(0);
  });

  it('se recalcula con el reloj y no acumula deriva por ticks', () => {
    const fin = Date.now() + 10_000;
    const { result } = renderHook(() => useCountdown(fin));

    act(() => {
      jest.setSystemTime(Date.now() + 7_300);
      jest.advanceTimersByTime(250);
    });

    expect(result.current).toBe(3);
  });

  it('devuelve 0 cuando no hay bloqueo', () => {
    const { result } = renderHook(() => useCountdown(null));

    expect(result.current).toBe(0);

    act(() => {
      jest.advanceTimersByTime(5_000);
    });
    expect(result.current).toBe(0);
  });
});
