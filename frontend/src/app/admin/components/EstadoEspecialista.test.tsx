import { render, screen } from '@testing-library/react';
import { AvisoEstadoEspecialista, sufijoEstado } from './EstadoEspecialista';

const especialistas = [
  { id: 'u1', especialista: { id: 'e1', estado: 'HABILITADO' } },
  { id: 'u2', especialista: { id: 'e2', estado: 'DESHABILITADO' } },
  { id: 'u3', especialista: { id: 'e3', estado: 'SUSPENDIDO_TEMPORAL' } },
];

describe('estado del especialista en las pantallas de gestión', () => {
  it('marca solo a quien no está habilitado', () => {
    expect(sufijoEstado('HABILITADO')).toBe('');
    expect(sufijoEstado(undefined)).toBe('');
    expect(sufijoEstado('DESHABILITADO')).toBe(' · Deshabilitado');
    expect(sufijoEstado('SUSPENDIDO_TEMPORAL')).toBe(' · Suspendido');
  });

  it('avisa al elegir un especialista deshabilitado o suspendido', () => {
    const { rerender } = render(<AvisoEstadoEspecialista especialistas={especialistas} especialistaId="e2" />);
    expect(screen.getByRole('status')).toHaveTextContent('está deshabilitado');
    rerender(<AvisoEstadoEspecialista especialistas={especialistas} especialistaId="e3" />);
    expect(screen.getByRole('status')).toHaveTextContent('está suspendido');
  });

  it('no muestra aviso para un habilitado, sin selección o desconocido', () => {
    const { container, rerender } = render(<AvisoEstadoEspecialista especialistas={especialistas} especialistaId="e1" />);
    expect(container).toBeEmptyDOMElement();
    rerender(<AvisoEstadoEspecialista especialistas={especialistas} especialistaId="" />);
    expect(container).toBeEmptyDOMElement();
    rerender(<AvisoEstadoEspecialista especialistas={especialistas} especialistaId="otro" />);
    expect(container).toBeEmptyDOMElement();
  });
});
