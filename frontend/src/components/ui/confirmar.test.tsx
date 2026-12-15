import { act, fireEvent, render, screen } from '@testing-library/react';
import { ConfirmacionHost, confirmar } from './confirmar';

beforeAll(() => {
  // jsdom no implementa <dialog>.
  HTMLDialogElement.prototype.showModal = jest.fn(function (this: HTMLDialogElement) { this.setAttribute('open', ''); });
  HTMLDialogElement.prototype.close = jest.fn(function (this: HTMLDialogElement) { this.removeAttribute('open'); });
});

it('muestra el diálogo propio y resuelve según el botón pulsado', async () => {
  render(<ConfirmacionHost />);
  let respuesta!: Promise<boolean>;
  act(() => { respuesta = confirmar({ titulo: '¿Eliminar la sede «Norte»?', mensaje: 'Esta acción no se puede deshacer.', confirmar: 'Eliminar', peligro: true }); });

  const dialogo = await screen.findByRole('dialog', { name: '¿Eliminar la sede «Norte»?' });
  expect(dialogo).toHaveTextContent('Esta acción no se puede deshacer.');
  expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus();
  fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }));
  await expect(respuesta).resolves.toBe(true);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  act(() => { respuesta = confirmar({ titulo: '¿Desbloquear a este paciente?', confirmar: 'Desbloquear' }); });
  fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }));
  await expect(respuesta).resolves.toBe(false);
});
