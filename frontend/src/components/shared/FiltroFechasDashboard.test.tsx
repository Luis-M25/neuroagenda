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
  cambiar('Fecha desde', '2026-01-12');
  pulsar('Filtrar');
  expect(screen.getByRole('alert')).toHaveTextContent(/posterior a Desde/);
  expect(onChange).not.toHaveBeenCalled();

  cambiar('Fecha hasta', '2026-01-17');
  pulsar('Filtrar');
  expect(onChange).toHaveBeenCalledWith({ fechaInicio: '2026-01-12', fechaFin: '2026-01-17' });
});

it('convierte semanas ISO a lunes y domingo, incluso al cambiar de año', () => {
  const onChange = jest.fn();
  render(<FiltroFechasDashboard rango={rango} onChange={onChange} />);
  pulsar('Semana');
  expect(screen.getByLabelText('Semana desde')).toHaveValue('2026-W01');
  cambiar('Semana hasta', '2026-W02');
  pulsar('Filtrar');
  expect(onChange).toHaveBeenCalledWith({ fechaInicio: '2025-12-29', fechaFin: '2026-01-11' });
});

it('incluye el último día del mes, también en febrero bisiesto', () => {
  const onChange = jest.fn();
  render(<FiltroFechasDashboard rango={rango} onChange={onChange} />);
  pulsar('Mes');
  cambiar('Mes desde', '2023-12');
  cambiar('Mes hasta', '2024-02');
  pulsar('Filtrar');
  expect(onChange).toHaveBeenCalledWith({ fechaInicio: '2023-12-01', fechaFin: '2024-02-29' });
});
