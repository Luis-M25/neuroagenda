import Link from 'next/link';
import { User } from 'lucide-react';
import { toast } from 'sonner';
import { adminsApi } from '@/lib/api-client';
import { apellidosDeRegistro, formatearNombrePropio, nombresDeRegistro } from '@/lib/nombres-persona';
import { ROUTES } from '@/lib/routes';
import { etiquetaDatoPaciente } from '@/lib/utils';
import { validateNombres, validatePhoneEcuador } from '@/lib/validators';
import { CampoIdentificacionValidada, CampoPasswordValidada, CampoValidado } from '@/components/validacion/CamposValidados';
import { ModalCuenta } from './ModalCuenta';
import { errorEmail, errorIdentificacion, errorPassword, soloErrores, type DatosCuenta } from '@/components/validacion/reglas-validacion';
import { useFormularioCuenta } from './use-formulario-cuenta';

const TIPO_ID_OPTS = ['CEDULA', 'PASAPORTE'];

type DatosAdmin = DatosCuenta & { telefono: string; direccion: string };

const VACIO: DatosAdmin = {
  nombres: '', apellidos: '', tipoIdentificacion: 'CEDULA', numeroIdentificacion: '',
  telefono: '', direccion: '', email: '', password: '',
};

function datosDe(a: any): DatosAdmin {
  const adm = a.administracion || a;
  return {
    ...VACIO,
    nombres: nombresDeRegistro(adm).nombres || a.nombres || '',
    apellidos: apellidosDeRegistro(adm).apellidos || a.apellidos || '',
    tipoIdentificacion: adm.tipoIdentificacion || a.tipoIdentificacion || 'CEDULA',
    numeroIdentificacion: adm.numeroIdentificacion || a.numeroIdentificacion || '',
    telefono: adm.telefono || a.telefono || '',
    direccion: adm.direccion || a.direccion || '',
  };
}

function validar(datos: DatosAdmin, esAlta: boolean) {
  return soloErrores({
    nombres: validateNombres(datos.nombres, 'Nombres').message,
    apellidos: validateNombres(datos.apellidos, 'Apellidos').message,
    numeroIdentificacion: errorIdentificacion(datos.tipoIdentificacion, datos.numeroIdentificacion),
    telefono: validatePhoneEcuador(datos.telefono, 'Teléfono').message,
    email: esAlta ? errorEmail(datos.email) : '',
    password: esAlta ? errorPassword(datos.password) : '',
  });
}

interface Props {
  /** Cuenta en edición; `null` para un alta. */
  admin: any | null;
  onClose: () => void;
  onGuardado: () => void;
}

export function ModalAdministrador({ admin, onClose, onGuardado }: Props) {
  const esAlta = !admin;
  const { datos, campo, enviar, guardando } = useFormularioCuenta<DatosAdmin>(
    () => (admin ? datosDe(admin) : VACIO),
    (actuales) => validar(actuales, esAlta),
  );
  const tipo = campo('tipoIdentificacion');

  const guardar = () => enviar(async (actuales) => {
    const { email, password, ...resto } = actuales;
    const perfil = {
      ...resto,
      nombres: formatearNombrePropio(resto.nombres),
      apellidos: formatearNombrePropio(resto.apellidos),
      numeroIdentificacion: resto.numeroIdentificacion.trim(),
    };
    if (admin) {
      await adminsApi.update(admin.id, perfil);
      toast.success('Administrador actualizado');
    } else {
      await adminsApi.create({ ...perfil, email, password } as Parameters<typeof adminsApi.create>[0]);
      toast.success('Administrador creado');
    }
    onGuardado();
  });

  return (
    <ModalCuenta titulo={esAlta ? 'Nuevo administrador' : 'Editar administrador'} accion={esAlta ? 'Crear' : 'Actualizar'}
      guardando={guardando} onGuardar={guardar} onClose={onClose} ancho="max-w-2xl">
      <h3 className="font-semibold text-neutral-900 flex items-center gap-2"><User size={16} /> Datos Básicos</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <CampoValidado label="Nombres" {...campo('nombres')} />
        <CampoValidado label="Apellidos" {...campo('apellidos')} />
        <label className="block text-sm font-medium text-neutral-700">
          Tipo ID
          <select name={tipo.name} value={tipo.value} onChange={tipo.onChange} className="mt-1 w-full border rounded-lg px-3 py-2">
            {TIPO_ID_OPTS.map((o) => <option key={o} value={o}>{etiquetaDatoPaciente(o)}</option>)}
          </select>
        </label>
        <CampoIdentificacionValidada label="Número ID" tipo={datos.tipoIdentificacion} {...campo('numeroIdentificacion')} />
        <CampoValidado label="Teléfono" {...campo('telefono')} />
        <CampoValidado label="Dirección" obligatorio={false} {...campo('direccion')} />
        {esAlta && (
          <>
            <CampoValidado label="Correo de acceso" type="email" {...campo('email')} />
            <CampoPasswordValidada {...campo('password')} />
          </>
        )}
      </div>

      <p className="border-t pt-4 text-sm text-neutral-500">
        Los permisos se configuran por rol en{' '}
        <Link href={ROUTES.admin.permisos} className="font-medium text-primary-700 hover:underline">Permisos</Link>.
      </p>
    </ModalCuenta>
  );
}
