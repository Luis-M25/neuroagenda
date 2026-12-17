import { fireEvent, render, screen } from '@testing-library/react';
import { construirPayloadPaciente } from '../hooks/payload-paciente';
import type { PacienteForm } from '../hooks/usePacienteForm';
import { AlergiasFicha } from './AlergiasFicha';

it('agrega en la ficha una alergia con nombre y descripción, una a la vez', () => {
  const onChange = jest.fn();
  render(<AlergiasFicha nombres={['Penicilina']} onChange={onChange} />);
  const nombre = screen.getByLabelText('Nombre de la alergia');

  fireEvent.change(nombre, { target: { value: 'Polen, polvo' } });
  expect(screen.getByRole('alert')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Agregar alergia' })).toBeDisabled();

  fireEvent.change(nombre, { target: { value: 'Polen' } });
  fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Estornudos, tos' } });
  fireEvent.click(screen.getByRole('button', { name: 'Agregar alergia' }));
  expect(onChange).toHaveBeenCalledWith(['Penicilina', 'Polen'], [{ nombre: 'Polen', descripcion: 'Estornudos, tos' }]);
});

it('no pierde lo escrito si se sale del campo sin pulsar «Agregar»', () => {
  const onChange = jest.fn();
  render(<AlergiasFicha nombres={[]} onChange={onChange} />);
  const nombre = screen.getByLabelText('Nombre de la alergia');
  fireEvent.change(nombre, { target: { value: 'Látex' } });
  fireEvent.blur(nombre, { relatedTarget: screen.getByLabelText('Descripción') });
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.blur(nombre, { relatedTarget: null });
  expect(onChange).toHaveBeenCalledWith(['Látex'], [{ nombre: 'Látex', descripcion: '' }]);
});

it('envía la descripción aparte de la lista de nombres solo si se escribió alguna', () => {
  const base = { alergias: 'Penicilina', telefono: '', telefonoSecundario: '', email: '', emergenciaTelefono: '', laboralTelefono: '' };
  expect(construirPayloadPaciente(base as PacienteForm)).not.toHaveProperty('alergiasNuevas');
  const nuevas = [{ nombre: 'Penicilina', descripcion: 'Ronchas' }];
  expect(construirPayloadPaciente({ ...base, alergiasNuevas: nuevas } as PacienteForm))
    .toMatchObject({ alergias: ['Penicilina'], alergiasNuevas: nuevas });
});
