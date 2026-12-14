import { fireEvent, render, screen } from '@testing-library/react';
import { FiltroFechasDashboard } from './FiltroFechasDashboard';

const rango = { fechaInicio: '2026-01-01', fechaFin: '2026-01-01' };

function cambiar(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function pulsar(nombre: string) {
  fireEvent.click(screen.getByRole('button', { name: nombre }));
}

it('permite seleccionar un rango de inicio a fin en un solo calendario', () => {
  const onChange = jest.fn();
  render(<FiltroFechasDashboard rango={{ fechaInicio: '2026-01-10', fechaFin: '2026-01-16' }} onChange={onChange} />);

  pulsar('Seleccionar rango de fechas');
  fireEvent.click(screen.getByRole('button', { name: '12' }));
  fireEvent.click(screen.getByRole('button', { name: '17' }));
  expect(onChange).toHaveBeenCalledWith({ fechaInicio: '2026-01-12', fechaFin: '2026-01-17' });
});

it('rechaza una fecha incompleta en modo día', () => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-01-01T15:00:00Z'));
  try {
    const onChange = jest.fn();
    render(<FiltroFechasDashboard rango={rango} onChange={onChange} />);
    cambiar('Fecha', '');
    pulsar('Filtrar');
    expect(screen.getByRole('alert')).toHaveTextContent(/fecha válida/);
    expect(onChange).not.toHaveBeenCalled();
  } finally {
    jest.useRealTimers();
  }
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
