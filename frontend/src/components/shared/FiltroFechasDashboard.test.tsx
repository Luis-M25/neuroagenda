import { fireEvent, render, screen } from '@testing-library/react';
import { FiltroFechasDashboard } from './FiltroFechasDashboard';

const rango = { fechaInicio: '2026-01-01', fechaFin: '2026-01-01' };

function cambiar(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function pulsar(nombre: string) {
  fireEvent.click(screen.getByRole('button', { name: nombre }));
}

it('permite filtrar por días e impide un rango invertido', () => {
  const onChange = jest.fn();
  render(<FiltroFechasDashboard rango={rango} onChange={onChange} />);
  cambiar('Desde', '2026-01-12');
  pulsar('Filtrar');
  expect(screen.getByRole('alert')).toHaveTextContent(/posterior a Desde/);
  expect(onChange).not.toHaveBeenCalled();

  cambiar('Hasta', '2026-01-17');
  pulsar('Filtrar');
  expect(onChange).toHaveBeenCalledWith({ fechaInicio: '2026-01-12', fechaFin: '2026-01-17' });
});

it('rechaza un rango con fechas incompletas', () => {
  const onChange = jest.fn();
  render(<FiltroFechasDashboard rango={rango} onChange={onChange} />);
  cambiar('Desde', '');
  pulsar('Filtrar');
  expect(screen.getByRole('alert')).toHaveTextContent(/fecha válida/);
  expect(onChange).not.toHaveBeenCalled();
});

it('aplica los atajos de hoy, semana y mes con fechas estándar', () => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-01-14T15:00:00Z'));
  try {
    const onChange = jest.fn();
    render(<FiltroFechasDashboard rango={rango} onChange={onChange} />);

    pulsar('Hoy');
    expect(onChange).toHaveBeenLastCalledWith({ fechaInicio: '2026-01-14', fechaFin: '2026-01-14' });

    pulsar('Esta semana');
    expect(onChange).toHaveBeenLastCalledWith({ fechaInicio: '2026-01-08', fechaFin: '2026-01-14' });

    pulsar('Este mes');
    expect(onChange).toHaveBeenLastCalledWith({ fechaInicio: '2025-12-16', fechaFin: '2026-01-14' });
  } finally {
    jest.useRealTimers();
  }
});
