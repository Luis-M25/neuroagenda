import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { toast } from 'sonner';
import { adminsApi } from '@/lib/api-client';
import { meetsBackendPasswordPolicy } from '@/lib/validators';
import { ModalAdministrador } from './ModalAdministrador';
import { ModalCuentaOperativa } from './ModalCuentaOperativa';
import { REQUISITOS_PASSWORD } from '@/components/validacion/reglas-validacion';

jest.mock('@/lib/api-client', () => ({
  adminsApi: {
    create: jest.fn(), update: jest.fn(), getAcceso: jest.fn(() => new Promise(() => {})),
    createPortero: jest.fn(), createAuditor: jest.fn(), createEnfermero: jest.fn(),
  },
}));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const CEDULA_VALIDA = '1710034065';

const campo = (nombre: RegExp) => screen.getByLabelText(nombre, { selector: 'input' });
const escribir = (nombre: RegExp, value: string) => fireEvent.change(campo(nombre), { target: { value } });
const requisitos = () => within(screen.getByRole('list', { name: 'Requisitos de la contraseña' }));

const altas = [
  ['administrador', /^Número ID/, () => render(<ModalAdministrador admin={null} onClose={jest.fn()} onGuardado={jest.fn()} />)],
  ['portero', /^Cédula/, () => render(<ModalCuentaOperativa tipo="portero" onClose={jest.fn()} onCreado={jest.fn()} />)],
  ['auditor', /^Cédula/, () => render(<ModalCuentaOperativa tipo="auditor" onClose={jest.fn()} onCreado={jest.fn()} />)],
  ['enfermero', /^Cédula/, () => render(<ModalCuentaOperativa tipo="enfermero" onClose={jest.fn()} onCreado={jest.fn()} />)],
] as const;

beforeEach(() => jest.clearAllMocks());

describe.each(altas)('alta de %s: validación mientras se escribe', (_tipo, cedula, abrir) => {
  it('avisa de la cédula solo cuando hay datos suficientes, sin salir del campo', () => {
    abrir();

    escribir(cedula, '17100');
    expect(screen.getByText('5 de 10 dígitos.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(campo(cedula)).not.toHaveAttribute('aria-invalid');

    escribir(cedula, '1710034064');
    expect(screen.getByRole('alert')).toHaveTextContent('El dígito verificador de la cédula no es válido.');
    expect(campo(cedula)).toHaveAttribute('aria-invalid', 'true');
    expect(campo(cedula)).toHaveAccessibleDescription(/dígito verificador/);

    escribir(cedula, CEDULA_VALIDA);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('Cédula válida.')).toBeInTheDocument();

    escribir(cedula, '17A');
    expect(screen.getByRole('alert')).toHaveTextContent('10 dígitos');
  });

  it('actualiza los requisitos de la contraseña con cada tecla', () => {
    abrir();
    expect(requisitos().getAllByText(': pendiente')).toHaveLength(5);

    escribir(/^Contraseña/, 'a');
    expect(requisitos().getAllByText(': cumplido')).toHaveLength(1);
    expect(screen.getByText('1 de 5 requisitos')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    escribir(/^Contraseña/, 'abcdefgh1');
    expect(screen.getByRole('alert')).toHaveTextContent('una mayúscula');
    expect(campo(/^Contraseña/)).toHaveAttribute('aria-invalid', 'true');

    escribir(/^Contraseña/, 'Abcdef1_');
    expect(requisitos().getAllByText(': cumplido')).toHaveLength(5);
    expect(screen.getByText('La contraseña cumple los requisitos.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('al reabrir no conserva valores, errores ni estados', () => {
    const vista = abrir();
    escribir(cedula, '1710034064');
    escribir(/^Contraseña/, 'abcdefgh');
    fireEvent.click(screen.getByRole('button', { name: 'Crear' }));
    expect(screen.getAllByRole('alert').length).toBeGreaterThan(2);

    vista.unmount();
    abrir();

    expect(campo(cedula)).toHaveValue('');
    expect(campo(/^Contraseña/)).toHaveValue('');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(requisitos().getAllByText(': pendiente')).toHaveLength(5);
  });
});

describe('envío', () => {
  function rellenar(cedula: RegExp) {
    escribir(/^Nombres/, 'ana maría');
    escribir(/^Apellidos/, 'PÉREZ LUNA');
    escribir(cedula, CEDULA_VALIDA);
    escribir(/^Correo/, 'ana@example.com');
    escribir(/^Contraseña/, 'Abcdef1_');
  }

  it('no envía con errores y los muestra en cada campo', () => {
    render(<ModalCuentaOperativa tipo="auditor" onClose={jest.fn()} onCreado={jest.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Crear' }));

    expect(screen.getAllByRole('alert')).toHaveLength(5);
    expect(toast.error).toHaveBeenCalledWith('Corrija los errores antes de guardar');
    expect(adminsApi.createAuditor).not.toHaveBeenCalled();
  });

  it('envía el portero con los nombres formateados', async () => {
    const onCreado = jest.fn();
    render(<ModalCuentaOperativa tipo="portero" onClose={jest.fn()} onCreado={onCreado} />);
    rellenar(/^Cédula/);
    fireEvent.click(screen.getByRole('button', { name: 'Crear' }));

    await waitFor(() => expect(onCreado).toHaveBeenCalled());
    expect(adminsApi.createPortero).toHaveBeenCalledWith({
      nombres: 'Ana María', apellidos: 'Pérez Luna', numeroIdentificacion: CEDULA_VALIDA,
      email: 'ana@example.com', password: 'Abcdef1_',
    });
  });

  it('envía el administrador con pasaporte', async () => {
    const onGuardado = jest.fn();
    render(<ModalAdministrador admin={null} onClose={jest.fn()} onGuardado={onGuardado} />);
    rellenar(/^Número ID/);
    escribir(/^Número ID/, 'AB12');
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'PASAPORTE' } });
    expect(screen.getByText('Mínimo 6 caracteres.')).toBeInTheDocument();
    escribir(/^Número ID/, 'AB12345');
    expect(screen.getByText('Formato de pasaporte válido.')).toBeInTheDocument();
    escribir(/^Teléfono/, '0991234567');
    fireEvent.click(screen.getByRole('button', { name: 'Crear' }));

    await waitFor(() => expect(onGuardado).toHaveBeenCalled());
    expect(adminsApi.create).toHaveBeenCalledWith({
      nombres: 'Ana María', apellidos: 'Pérez Luna', tipoIdentificacion: 'PASAPORTE', numeroIdentificacion: 'AB12345',
      telefono: '0991234567', direccion: '', email: 'ana@example.com', password: 'Abcdef1_',
    });
  });

  it('al editar no pide ni envía correo o contraseña', async () => {
    const onGuardado = jest.fn();
    const admin = {
      id: 'a1',
      administracion: { nombres: 'Ana', apellidos: 'Pérez', numeroIdentificacion: CEDULA_VALIDA, telefono: '0991234567' },
    };
    render(<ModalAdministrador admin={admin} onClose={jest.fn()} onGuardado={onGuardado} />);
    expect(screen.queryByLabelText(/^Contraseña/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Actualizar' }));

    await waitFor(() => expect(onGuardado).toHaveBeenCalled());
    expect(adminsApi.update).toHaveBeenCalledWith('a1', {
      nombres: 'Ana', apellidos: 'Pérez', tipoIdentificacion: 'CEDULA', numeroIdentificacion: CEDULA_VALIDA,
      telefono: '0991234567', direccion: '',
    });
  });

  it('muestra el rechazo del servidor, como un duplicado, y deja el formulario abierto', async () => {
    jest.mocked(adminsApi.createEnfermero).mockRejectedValueOnce(new Error('El email ya esta registrado'));
    const onCreado = jest.fn();
    render(<ModalCuentaOperativa tipo="enfermero" onClose={jest.fn()} onCreado={onCreado} />);
    rellenar(/^Cédula/);
    fireEvent.click(screen.getByRole('button', { name: 'Crear' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('El email ya esta registrado'));
    expect(onCreado).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Crear' })).toBeEnabled();
  });
});

it('la lista de requisitos equivale a la política del backend', () => {
  const casos = ['', 'Abcdef1!', 'abcdefg1!', 'ABCDEFG1!', 'Abcdefgh!', 'Abcdefg1', 'Abc1!', 'Abcdef1_', 'Abcdef1 ', 'Abcdef1-'];
  for (const password of casos) {
    expect([password, REQUISITOS_PASSWORD.every((r) => r.cumple(password))])
      .toEqual([password, meetsBackendPasswordPolicy(password)]);
  }
});
