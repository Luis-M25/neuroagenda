import { fireEvent, render, screen } from '@testing-library/react';
import { ConfirmacionCitaFields } from './ConfirmacionCitaFields';
import { INITIAL_WIZARD } from '../hooks/useAppointmentWizard';

const base = { ...INITIAL_WIZARD };

describe('Confirmación por correo en el paso 3', () => {
  it('ofrece el correo registrado del paciente y lo usa al marcar la casilla', () => {
    const onCambiar = jest.fn();
    render(<ConfirmacionCitaFields wizard={base} correoPaciente="paciente@example.test" onCambiar={onCambiar} disabled={false} />);

    expect(screen.getByText('(paciente@example.test)')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: /Notificar por correo/ }));
    expect(onCambiar).toHaveBeenCalledWith({ notificarCorreo: true, correoConfirmacion: 'paciente@example.test' });
  });

  it('sin correo registrado deja la casilla deshabilitada y permite agregarlo', () => {
    const onCambiar = jest.fn();
    render(<ConfirmacionCitaFields wizard={base} correoPaciente={null} onCambiar={onCambiar} disabled={false} />);

    expect(screen.getByRole('checkbox', { name: /Notificar por correo/ })).toBeDisabled();
    expect(screen.getByText(/no tiene correo registrado/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Agregar correo' }));
    expect(onCambiar).toHaveBeenCalledWith({ notificarCorreo: true });
  });

  it('al agregar un correo nuevo ofrece guardarlo en el registro, sin marcar por defecto', () => {
    const onCambiar = jest.fn();
    render(<ConfirmacionCitaFields wizard={{ ...base, notificarCorreo: true, correoConfirmacion: 'nuevo@example.test' }}
      correoPaciente={undefined} onCambiar={onCambiar} disabled={false} />);

    expect(screen.getByLabelText('Correo del paciente')).toHaveValue('nuevo@example.test');
    const guardar = screen.getByRole('checkbox', { name: 'Guardar este correo en el registro del paciente' });
    expect(guardar).not.toBeChecked();
    fireEvent.click(guardar);
    expect(onCambiar).toHaveBeenCalledWith({ guardarCorreoPaciente: true });
  });
});
