import { toast } from 'sonner';
import { adminsApi } from '@/lib/api-client';
import { formatearNombrePropio } from '@/lib/nombres-persona';
import { CampoIdentificacionValidada, CampoPasswordValidada, CampoValidado } from '@/components/validacion/CamposValidados';
import { ModalCuenta } from './ModalCuenta';
import { errorEmail, errorIdentificacion, errorPassword, soloErrores } from '@/components/validacion/reglas-validacion';
import { useFormularioCuenta } from './use-formulario-cuenta';

const CUENTAS = {
  portero: { titulo: 'Nuevo portero', creado: 'Portero creado', crear: 'createPortero' },
  auditor: { titulo: 'Nuevo auditor', creado: 'Auditor creado', crear: 'createAuditor' },
  enfermero: { titulo: 'Nuevo enfermero', creado: 'Enfermero creado', crear: 'createEnfermero' },
} as const;

export type TipoCuentaOperativa = keyof typeof CUENTAS;

type DatosOperativa = {
  nombres: string;
  apellidos: string;
  numeroIdentificacion: string;
  email: string;
  password: string;
};

const VACIO: DatosOperativa = { nombres: '', apellidos: '', numeroIdentificacion: '', email: '', password: '' };

function validar(datos: DatosOperativa) {
  return soloErrores({
    nombres: datos.nombres.trim() ? '' : 'Los nombres son obligatorios.',
    apellidos: datos.apellidos.trim() ? '' : 'Los apellidos son obligatorios.',
    numeroIdentificacion: errorIdentificacion('CEDULA', datos.numeroIdentificacion),
    email: errorEmail(datos.email),
    password: errorPassword(datos.password),
  });
}

interface Props {
  tipo: TipoCuentaOperativa;
  onClose: () => void;
  onCreado: () => void;
}

/** Alta de portero, auditor y enfermero: piden los mismos datos. */
export function ModalCuentaOperativa({ tipo, onClose, onCreado }: Props) {
  const { titulo, creado, crear } = CUENTAS[tipo];
  const { campo, enviar, guardando } = useFormularioCuenta<DatosOperativa>(() => VACIO, validar);

  const guardar = () => enviar(async (datos) => {
    await adminsApi[crear]({
      ...datos,
      nombres: formatearNombrePropio(datos.nombres),
      apellidos: formatearNombrePropio(datos.apellidos),
      numeroIdentificacion: datos.numeroIdentificacion.trim(),
    });
    toast.success(creado);
    onCreado();
  });

  return (
    <ModalCuenta titulo={titulo} accion="Crear" guardando={guardando} onGuardar={guardar} onClose={onClose}>
      <CampoValidado label="Nombres" {...campo('nombres')} />
      <CampoValidado label="Apellidos" {...campo('apellidos')} />
      <CampoIdentificacionValidada label="Cédula" tipo="CEDULA" {...campo('numeroIdentificacion')} />
      <CampoValidado label="Correo electrónico" type="email" {...campo('email')} />
      <CampoPasswordValidada {...campo('password')} />
    </ModalCuenta>
  );
}
