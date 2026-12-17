'use client';

import { X } from 'lucide-react';
import { cn, etiquetaDatoPaciente } from '@/lib/utils';
import { DialogoModal } from '@/components/ui/dialogo-modal';
import { UbicacionSelector } from '@/components/shared/UbicacionSelector';
import { TextoArea, TextoInput } from '@/components/forms/CampoConContador';
import { limiteIdentificacion } from '@/components/forms/limites-texto';
import { GRUPOS_SANGUINEOS } from '../../pacientes/hooks/usePacienteForm';
import type { usePacienteQuick } from '../../hooks/usePacienteQuick';

type PacienteQuick = ReturnType<typeof usePacienteQuick>;

const CAMPOS_SIMPLES = [
  ['fechaNacimiento', 'Fecha de nacimiento', 'date', true],
  ['telefono', 'Teléfono', 'tel', true],
  ['email', 'Correo electrónico', 'email', false],
  ['emergenciaNombre', 'Contacto de emergencia', 'text', true],
  ['emergenciaTelefono', 'Teléfono de emergencia', 'tel', true],
  ['emergenciaParentesco', 'Parentesco del contacto', 'text', true],
] as const;

/** Registro rápido de un paciente desde el asistente de citas. */
export function PacienteRapidoModal({ pacienteQuick: q }: { pacienteQuick: PacienteQuick }) {
  const { quickPaciente: datos, quickTouched: tocado, quickErrors: errores } = q;
  const cerrar = () => q.setShowQuickPaciente(false);
  const errorDe = (campo: string) => tocado[campo] && errores[campo];
  const claseNombre = (campo: string) => cn('w-full border rounded-lg px-3 py-2 text-sm outline-hidden', errorDe(campo) && 'border-danger-400');

  return (
    <DialogoModal tituloId="paciente-rapido-titulo" onClose={cerrar} className="max-w-4xl">
      <div className="flex items-center justify-between p-6 border-b">
        <h2 id="paciente-rapido-titulo" className="text-lg font-bold">Registro rápido de pacientes</h2>
        <button aria-label="Cerrar registro rápido" onClick={cerrar} className="p-2 hover:bg-neutral-100 rounded-lg"><X size={20} /></button>
      </div>
      <div className="p-6 space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="paciente-rapido-tipo" className="block text-sm font-medium text-neutral-700 mb-1">Tipo de identificación</label>
            <select id="paciente-rapido-tipo" name="tipoIdentificacion" value={datos.tipoIdentificacion} onChange={q.handleQuickChange} className="w-full border rounded-lg px-3 py-2 text-sm">
              <option value="CEDULA">Cédula</option><option value="PASAPORTE">Pasaporte</option>
            </select>
          </div>
          <div>
            <label htmlFor="paciente-rapido-identificacion" className="block text-sm font-medium text-neutral-700 mb-1">Número <span className="text-danger-600">*</span></label>
            <TextoInput id="paciente-rapido-identificacion" name="numeroIdentificacion"
              maxLength={limiteIdentificacion(datos.tipoIdentificacion)} value={datos.numeroIdentificacion}
              onChange={q.handleQuickChange} onBlur={() => q.handleQuickBlur('numeroIdentificacion')}
              aria-invalid={!!errorDe('numeroIdentificacion')} aria-describedby="paciente-rapido-identificacion-estado"
              className={claseNombre('numeroIdentificacion')} />
            <p id="paciente-rapido-identificacion-estado" role="status" className={cn('mt-1 min-h-4 text-xs', errorDe('numeroIdentificacion') ? 'text-danger-700' : 'text-neutral-600')}>
              {errorDe('numeroIdentificacion') || q.avisoCedula}
            </p>
          </div>
          {([['nombres', 'Nombres'], ['apellidos', 'Apellidos']] as const).map(([campo, etiqueta]) => (
            <div key={campo}>
              <label className="block text-sm font-medium text-neutral-700 mb-1">{etiqueta} <span className="text-danger-600">*</span></label>
              <TextoInput name={campo} value={datos[campo]} onChange={q.handleQuickChange} onBlur={() => q.handleQuickBlur(campo)} className={claseNombre(campo)} />
              {errorDe(campo) && <p className="mt-1 text-xs text-danger-700">{errores[campo]}</p>}
            </div>
          ))}
          {CAMPOS_SIMPLES.map(([campo, etiqueta, type, obligatorio]) => (
            <label key={campo} className="block text-sm font-medium text-neutral-700">
              {etiqueta} {obligatorio && <span className="text-danger-600">*</span>}
              <TextoInput type={type} name={campo} value={datos[campo]} onChange={q.handleQuickChange}
                onBlur={() => q.handleQuickBlur(campo)} aria-invalid={!!errorDe(campo)}
                className={cn('mt-1 w-full rounded-lg border px-3 py-2 text-sm', errorDe(campo) && 'border-danger-400')} />
              {errorDe(campo) && <span className="mt-1 block text-xs text-danger-700">{errores[campo]}</span>}
            </label>
          ))}
          <div>
            <label htmlFor="paciente-rapido-sangre" className="block text-sm font-medium text-neutral-700 mb-1">Grupo sanguíneo</label>
            <select id="paciente-rapido-sangre" name="grupoSanguineo" value={datos.grupoSanguineo} onChange={q.handleQuickChange} className="w-full border rounded-lg px-3 py-2 text-sm">
              {GRUPOS_SANGUINEOS.map((grupo) => <option key={grupo} value={grupo}>{etiquetaDatoPaciente(grupo)}</option>)}
            </select>
          </div>
        </div>
        <UbicacionSelector provincia={datos.provincia} canton={datos.canton} parroquia={datos.parroquia} zona={datos.zona} onChange={q.setQuickPacienteField} onBlur={q.handleQuickBlur} errors={errores} touched={tocado} />
        <div>
          <label htmlFor="paciente-rapido-direccion" className="block text-sm font-medium text-neutral-700 mb-1">Dirección</label>
          <TextoArea id="paciente-rapido-direccion" name="direccion" value={datos.direccion} onChange={q.handleQuickChange} onBlur={() => q.handleQuickBlur('direccion')} rows={2} className="w-full border rounded-lg px-3 py-2 text-sm outline-hidden" />
          {errorDe('direccion') && <p className="mt-1 text-xs text-danger-700">{errores.direccion}</p>}
        </div>
        {q.errorGuardado && <p role="alert" className="text-sm text-danger-700">{q.errorGuardado}</p>}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-3 border-t p-4 sm:p-6">
        <button onClick={cerrar} className="px-4 py-2 text-sm font-medium text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50">Cancelar</button>
        <button onClick={q.handleQuickSave} disabled={q.savingQuick || q.verificandoCedula || q.cedulaRegistrada} className="px-4 py-2 text-sm font-medium text-white bg-primary-800 rounded-lg hover:bg-primary-900 disabled:opacity-50 flex items-center gap-2">
          {q.savingQuick ? <><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" /> Guardando...</> : 'Guardar Paciente'}
        </button>
      </div>
    </DialogoModal>
  );
}
