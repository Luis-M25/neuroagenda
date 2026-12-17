'use client';

import type { ReactNode } from 'react';
import { BotonRegistro } from '@/components/auditoria/BotonRegistro';
import { Activity, Calendar, Download, Eye, FileText, Stethoscope } from 'lucide-react';
import { hceApi } from '@/lib/api-client';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import OptometriaInformeForm from '@/components/hce/OptometriaInformeForm';
import type { ConsultaHCE } from './consulta-hce';

export function DetalleConsulta({ consulta: c }: { consulta: ConsultaHCE }) {
  const camposExamen: [string, any, any][] = [
    ['General', c.efEstadoGeneral, c.efObsGeneral],
    ['Cardiovascular', c.efCardiovascular, c.efObsCardio],
    ['Respiratorio', c.efRespiratorio, c.efObsResp],
    ['Abdomen', c.efAbdomen, c.efObsAbdomen],
    ['Neurológico', c.efNeurologico, c.efObsNeuro],
    ['Extremidades', c.efExtremidades, c.efObsExtrem],
    ['Piel', c.efPiel, c.efObsPiel],
    ['Cabeza/Cuello', c.efCabezaCuello, c.efObsCabeza],
  ];
  const hayExamenFisico = camposExamen.some(([, estado, observacion]) =>
    Boolean(observacion) || Boolean(estado && estado !== 'NO_EVALUADO'),
  );

  return (
    <div className="space-y-5">
    <div className="flex justify-end"><BotonRegistro entidad="ConsultaHCE" id={c.id} titulo={'consulta completa'} datos={c} /></div>
      {(c.motivoConsulta || c.enfermedadActual) && (
        <Seccion titulo="Consulta" icono={<Stethoscope size={15} className="text-primary-600" />}>
          <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            {c.motivoConsulta && (
              <Campo etiqueta="Motivo" valor={c.motivoConsulta} />
            )}
            {c.enfermedadActual && (
              <Campo etiqueta="Enfermedad actual" valor={c.enfermedadActual} />
            )}
          </div>
        </Seccion>
      )}

      {c.especialista?.especialidad === 'Optometría' && c.optometriaInforme && (
        <Seccion titulo="Historia Clínica Optometría" icono={<Eye size={15} className="text-primary-600" />}>
          <div className="rounded-lg border bg-white p-3">
            <OptometriaInformeForm consultaId={c.id} editable={false} />
          </div>
          {c.firmada && (
            <button
              type="button"
              onClick={() => hceApi.descargarDevolucionPdf(c.id).catch((e: any) => toast.error(e.message))}
              className="inline-flex items-center gap-1 rounded bg-sky-100 px-2.5 py-1.5 text-xs text-sky-700 hover:bg-sky-200 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary-700"
            >
              <Download size={12} aria-hidden="true" /> Devolución de resultados
            </button>
          )}
        </Seccion>
      )}

      {c.signosVitales?.length > 0 && (
        <Seccion titulo="Signos vitales" icono={<Activity size={15} className="text-primary-600" />}>
          {c.signosVitales.map((signo: any) => (
            <div key={signo.id} className="flex flex-wrap gap-x-4 gap-y-1 rounded-lg border bg-white p-3 text-sm">
              {signo.presionArterial && <span>PA: <strong>{signo.presionArterial}</strong></span>}
              {signo.frecuenciaCardiaca && <span>FC: <strong>{signo.frecuenciaCardiaca}</strong></span>}
              {signo.temperatura && <span>T°: <strong>{signo.temperatura}°C</strong></span>}
              {signo.peso && <span>Peso: <strong>{signo.peso}kg</strong></span>}
              {signo.talla && <span>Talla: <strong>{signo.talla}cm</strong></span>}
              {signo.imc && <span>IMC: <strong>{signo.imc}</strong></span>}
              {signo.dolorEVA != null && <span>Dolor: <strong>{signo.dolorEVA}/10</strong></span>}
              <BotonRegistro entidad="SignoVital" id={signo.id} titulo={'signos vitales'} datos={signo} />
            </div>
          ))}
        </Seccion>
      )}

      {hayExamenFisico && (
        <Seccion titulo="Examen físico" icono={<Stethoscope size={15} className="text-primary-600" />}>
          <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
            {camposExamen.filter(([, estado, observacion]) =>
              Boolean(observacion) || Boolean(estado && estado !== 'NO_EVALUADO'),
            ).map(([etiqueta, estado, observacion]) => (
              <div key={etiqueta} className="rounded-lg border bg-white p-2">
                {estado && estado !== 'NO_EVALUADO' && (
                  <>
                    <span className="text-xs font-medium text-neutral-600">{etiqueta}: </span>
                    <span className={cn(
                      'text-xs font-semibold',
                      estado === 'NORMAL' ? 'text-success-600' : estado === 'ALTERADO' ? 'text-danger-600' : 'text-neutral-400',
                    )}>
                      {estado}
                    </span>
                  </>
                )}
                {observacion && <p className="mt-0.5 text-xs text-neutral-500">{observacion}</p>}
              </div>
            ))}
          </div>
        </Seccion>
      )}

      <Seccion titulo="Diagnósticos" icono={<Activity size={15} className="text-primary-600" />}>
        {c.diagnosticos?.map((diagnostico: any) => (
          <div key={diagnostico.id} className="rounded-lg border bg-white p-3 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-neutral-500">
                {diagnostico.sistema || 'CIE10'}
              </span>
              <span className="rounded bg-info-50 px-1.5 py-0.5 font-mono text-xs font-semibold text-info-700">
                {diagnostico.codigo || diagnostico.codigoCIE10}
              </span>
              <span className="text-neutral-900">{diagnostico.descripcion}</span>
              <span className={cn(
                'ml-auto rounded px-1.5 py-0.5 text-xs',
                diagnostico.estado === 'PRESUNTIVO' ? 'bg-warning-50 text-warning-700' : 'bg-success-50 text-success-700',
              )}>
                {diagnostico.estado === 'PRESUNTIVO' ? 'Presuntivo' : 'Definitivo'}
              </span>
              <BotonRegistro entidad="Diagnostico" id={diagnostico.id} titulo={`diagnóstico ${diagnostico.descripcion}`} datos={diagnostico} />
            </div>
          </div>
        ))}
      </Seccion>

      <Seccion titulo="Prescripciones" icono={<FileText size={15} className="text-primary-600" />}>
        {c.prescripciones?.map((prescripcion: any) => (
          <div key={prescripcion.id} className="rounded-lg border bg-white p-3 text-sm">
            <p className="font-semibold text-neutral-900">{prescripcion.medicamento}</p>
            <BotonRegistro entidad="Prescripcion" id={prescripcion.id} titulo={`prescripción ${prescripcion.medicamento}`} datos={prescripcion} />
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-500">
              <span>Dosis: {prescripcion.dosis}</span>
              {prescripcion.via && <span>Vía: {prescripcion.via}</span>}
              <span>Frecuencia: {prescripcion.frecuencia}</span>
              {prescripcion.duracion && <span>Duración: {prescripcion.duracion}</span>}
            </div>
            {prescripcion.indicaciones && (
              <p className="mt-1 text-xs italic text-neutral-400">{prescripcion.indicaciones}</p>
            )}
          </div>
        ))}
      </Seccion>

      <Seccion titulo="Evoluciones" icono={<Calendar size={15} className="text-primary-600" />}>
        {c.evolucionesOcultas ? (
          <p className="rounded-lg bg-neutral-100 px-3 py-2 text-xs text-neutral-500">
            La evolución clínica solo es visible para el especialista titular que la registró,
            Auditoría y Administración principal.
          </p>
        ) : c.evoluciones?.map((evolucion: any) => {
          const campos = [
            ['Subjetivo', evolucion.subjetivo],
            ['Objetivo', evolucion.objetivo],
            ['Análisis', evolucion.analisis],
            ['Plan', evolucion.plan],
          ].filter(([, valor]) => Boolean(valor));
          const notaGenerada = campos.map(([, valor]) => valor).join('\n').trim();
          const nota = evolucion.nota?.trim();

          return (
            <div key={evolucion.id} className="space-y-1 rounded-lg border bg-white p-3 text-sm">
              {nota && nota !== notaGenerada && <p className="whitespace-pre-wrap text-neutral-700">{nota}</p>}
              {campos.length > 0 && (
                <dl className="space-y-1">
                  {campos.map(([etiqueta, valor]) => (
                    <div key={etiqueta}>
                      <dt className="inline font-medium text-neutral-600">{etiqueta}: </dt>
                      <dd className="inline whitespace-pre-wrap text-neutral-700">{valor}</dd>
                    </div>
                  ))}
                </dl>
              )}
              <p className="text-xs text-neutral-600">
                Registrada: {new Date(evolucion.createdAt).toLocaleString('es-EC')}
              </p>
              <BotonRegistro entidad="Evolucion" id={evolucion.id} titulo={'evolución'} datos={evolucion} />
            </div>
          );
        })}
      </Seccion>

      <Seccion titulo="Solicitudes y resultados" icono={<FileText size={15} className="text-primary-600" />}>
        {c.pedidos?.map((pedido: any) => (
          <div key={pedido.id} className="flex flex-wrap items-center gap-3 rounded-lg border bg-white p-3 text-sm">
            <span className={cn(
              'rounded px-2 py-0.5 text-xs font-medium',
              pedido.urgente ? 'bg-danger-100 text-danger-700' : 'bg-neutral-100 text-neutral-600',
            )}>
              {pedido.tipo}{pedido.urgente ? ' ⚡' : ''}
            </span>
            <span className="min-w-0 flex-1">{pedido.descripcion}</span>
            <span className="text-xs text-neutral-400">{pedido.estado}</span>
            <BotonRegistro entidad="PedidoExamen" id={pedido.id} titulo={`pedido ${pedido.descripcion}`} datos={pedido} />
          </div>
        ))}
      </Seccion>
    </div>
  );
}

function Campo({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div>
      <span className="block text-neutral-500">{etiqueta}</span>
      <span className="text-neutral-900">{valor}</span>
    </div>
  );
}

function Seccion({ titulo, icono, children }: {
  titulo: string;
  icono: ReactNode;
  children: ReactNode;
}) {
  const tieneContenido = Array.isArray(children) ? children.length > 0 : Boolean(children);
  if (!tieneContenido) return null;

  return (
    <section>
      <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-neutral-700">
        {icono}{titulo}
      </h2>
      <div className="space-y-2">{children}</div>
    </section>
  );
}
