import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FormInput } from '@/components/forms/FormInput';

describe('FormInput Component', () => {
  it('debe renderizar correctamente', () => {
    render(
      <FormInput
        label="Email"
        type="email"
        placeholder="usuario@ejemplo.com"
      />,
    );

    expect(screen.getByText('Email')).toBeInTheDocument();
    const input = screen.getByPlaceholderText('usuario@ejemplo.com');
    expect(input).toBeInTheDocument();
  });

  it('debe mostrar asterisco para campos requeridos', () => {
    render(<FormInput label="Nombre" required />);

    const label = screen.getByText((content: string, element: Element | null) => {
      return element?.tagName.toLowerCase() === 'label' && content.includes('Nombre');
    });

    expect(label).toBeInTheDocument();
    expect(label.querySelector('span')?.textContent).toBe('*');
  });

  it('debe mostrar mensaje de error', () => {
    render(
      <FormInput
        label="Email"
        error="Email inválido"
        touched={true}
      />,
    );

    expect(screen.getByText('Email inválido')).toBeInTheDocument();
  });

  it('debe mostrar help text', () => {
    render(
      <FormInput
        label="Contraseña"
        helpText="Mínimo 8 caracteres"
      />,
    );

    expect(screen.getByText('Mínimo 8 caracteres')).toBeInTheDocument();
  });

  it('debe ser deshabilitado cuando disabled=true', () => {
    const { container } = render(
      <FormInput label="Campo deshabilitado" disabled />,
    );

    const input = container.querySelector('input');
    expect(input).toBeDisabled();
  });

  it('debe actualizar el valor cuando se tipea', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <FormInput label="Test" defaultValue="" />,
    );

    const input = container.querySelector('input') as HTMLInputElement;
    await user.type(input, 'nuevo valor');

    expect(input.value).toBe('nuevo valor');
  });

  it('muestra el contador cerca del límite, aplica el límite y lo restablece con el formulario', async () => {
    const user = userEvent.setup();
    render(<form><FormInput label="Código" maxLength={3} defaultValue="A" /><button type="reset">Restablecer</button></form>);
    const input = screen.getByRole('textbox', { name: 'Código' });
    // Lejos del límite no se ve, pero el lector de pantalla lo anuncia.
    expect(screen.queryByText('1/3')).not.toBeInTheDocument();
    expect(input).toHaveAccessibleDescription('1 de 3 caracteres');
    await user.type(input, 'BCD');
    expect(input).toHaveValue('ABC');
    expect(screen.getByText('3/3')).toBeInTheDocument();
    expect(input).toHaveAccessibleDescription('3 de 3 caracteres');
    await user.click(screen.getByRole('button', { name: 'Restablecer' }));
    expect(input).toHaveValue('A');
    expect(screen.queryByText('1/3')).not.toBeInTheDocument();
  });

  it('no recorta datos precargados ni agrega contador a un valor numérico', () => {
    render(<><FormInput label="Código" value="ABCDE" maxLength={3} onChange={() => {}} /><FormInput label="Edad" type="number" /></>);
    expect(screen.getByRole('textbox', { name: 'Código' })).toHaveValue('ABCDE');
    expect(screen.getByText('5/3')).toBeInTheDocument();
    expect(screen.getByRole('spinbutton', { name: 'Edad' })).not.toHaveAttribute('maxlength');
  });

  it('debe soportar diferentes tipos de input', () => {
    const { container: containerEmail } = render(
      <FormInput label="Email" type="email" />,
    );
    const { container: containerPassword } = render(
      <FormInput label="Password" type="password" />,
    );

    const emailInput = containerEmail.querySelector('input[type="email"]');
    const passwordInput = containerPassword.querySelector('input[type="password"]');

    expect(emailInput).toBeInTheDocument();
    expect(passwordInput).toBeInTheDocument();
  });

  it('no debe mostrar error sin touched', () => {
    render(
      <FormInput
        label="Email"
        error="Error message"
        touched={false}
      />,
    );

    expect(screen.queryByText('Error message')).not.toBeInTheDocument();
  });
});
