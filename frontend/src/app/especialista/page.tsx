'use client';

import { useState } from 'react';
import { BotonRegistro } from '@/components/auditoria/BotonRegistro';
import { ROUTES } from '@/lib/routes';
import { getEstadoCitaColor, etiquetaEstadoCita, cn, hoyEcuador, formatDate, formatDateEs } from '@/lib/utils';
import { useEspecialistaDashboard } from '@/hooks/useEspecialistaDashboard';
import Link from 'next/link';
import {
  CalendarDays,
  Clock,
  CheckCircle2,
  XCircle,
  Activity,
  ArrowRight,
  Eye,
} from 'lucide-react';
import { FiltroFechasDashboard, type RangoDashboard } from '@/components/shared/FiltroFechasDashboard';
import { nombreVisible } from '@/lib/nombres-persona';

export default function EspecialistaDashboard() {
  const [rango, setRango] = useState<RangoDashboard>(() => {
    const hoy = hoyEcuador();
    return { fechaInicio: hoy, fechaFin: hoy };
  });
  const [revision, setRevision] = useState(0);
  const { fechaInicio, fechaFin } = rango;
  const { data, loading, error, citasPeriodo } = useEspecialistaDashboard(fechaInicio, fechaFin, revision);
  const variosDias = fechaInicio !== fechaFin;

  const mainCards = [
    {
      label: variosDias ? 'Citas del período' : 'Citas del día',
      value: data?.total ?? 0,
      icon: CalendarDays,
      iconBg: 'bg-primary-100',
      iconColor: 'text-primary-600',
    },
    {
      label: 'Atendidas',
      value: data?.atendidas ?? 0,
      icon: CheckCircle2,
      iconBg: 'bg-success-100',
      iconColor: 'text-success-600',
    },
    {
      label: 'Pendientes',
      value: data?.pendientes ?? 0,
      icon: Clock,
      iconBg: 'bg-warning-100',
      iconColor: 'text-warning-600',
    },
    {
      label: 'No asistieron',
      value: data?.noAsistio ?? 0,
      icon: XCircle,
      iconBg: 'bg-danger-100',
      iconColor: 'text-danger-600',
    },
  ];

  const estadoCards = [
    { label: 'Confirmadas', valueKey: 'confirmadas' as const, color: 'text-info-600', estado: 'CONFIRMADA' },
    { label: 'En espera', valueKey: 'enEspera' as const, color: 'text-purple-600', estado: 'EN_ESPERA' },
    { label: 'En atención', valueKey: 'enAtencion' as const, color: 'text-success-600', estado: 'EN_ATENCION' },
    { label: 'Canceladas', valueKey: 'canceladas' as const, color: 'text-danger-600', estado: 'CANCELADA' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-neutral-900 tracking-tight">Panel principal</h1>
        <p className="text-sm text-neutral-500 mt-1">
          {formatDateEs(fechaInicio)}{variosDias && ` – ${formatDateEs(fechaFin)}`}
        </p>
      </div>
      <FiltroFechasDashboard rango={rango} onChange={(nuevo) => {
        setRango(nuevo);
        setRevision((actual) => actual + 1);
      }} />
      {loading ? (
        <div role="status" aria-label="Cargando citas" className="flex h-64 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary-500" />
        </div>
      ) : error ? (
        <p role="alert" className="text-sm text-danger-700">No se pudieron cargar las citas. Pulse Filtrar para reintentar.</p>
      ) : <>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {mainCards.map((card) => {
          const Icon = card.icon;
          const content = (
            <div className="bg-white rounded-xl border border-neutral-100 shadow-sm p-4 sm:p-5 hover:shadow-md hover:border-neutral-200 transition-all duration-200 h-full">
              <div className="flex items-center justify-between mb-2 sm:mb-3">
                <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl ${card.iconBg} flex items-center justify-center`}>
                  <Icon size={18} className={card.iconColor} />
                </div>
                <ArrowRight size={14} className="text-neutral-300" />
              </div>
              <p className="text-xl sm:text-2xl font-bold text-neutral-900">{card.value}</p>
              <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">{card.label}</p>
            </div>
          );
          return (
            <Link key={card.label} href={ROUTES.especialista.misCitas} className="block">
              {content}
            </Link>
          );
        })}
      </div>

      {/* Estado Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        {estadoCards.map((card) => (
          <Link
            key={card.label}
            href={`${ROUTES.especialista.misCitas}?estado=${card.estado}`}
            className="block"
          >
            <div className="bg-white rounded-xl border border-neutral-100 shadow-sm p-4 hover:shadow-md hover:border-neutral-200 transition-all duration-200 h-full">
              <div className="flex items-center justify-between mb-2">
                <span className={`text-2xl font-bold ${card.color}`}>{(data as any)?.[card.valueKey] ?? 0}</span>
                <ArrowRight size={14} className="text-neutral-300" />
              </div>
              <p className="text-xs sm:text-sm text-neutral-500">{card.label}</p>
            </div>
          </Link>
        ))}
      </div>

      {/* Próxima Cita */}
      {data?.proxima && data.esHoy && (
        <div className="bg-white rounded-xl border border-neutral-100 shadow-sm p-6 border-l-4 border-primary-500 hover:shadow-md transition-shadow duration-200">
          <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1.5">Próxima cita</p>
          <p className="text-lg font-semibold text-neutral-900">
            {nombreVisible(data.proxima.paciente)}
          </p>
          <div className="flex items-center gap-3 mt-2 text-sm text-neutral-600">
            <div className="flex items-center gap-1.5">
              <Clock size={14} className="text-neutral-400" />
              {data.proxima.horaInicio}
            </div>
            <span className="text-neutral-300">|</span>
            <span>{data.proxima.lugar}</span>
          </div>
          {data.proxima.motivo && <p className="text-sm text-neutral-500 mt-1.5">{data.proxima.motivo}</p>}
        </div>
      )}

      {data.total === 0 ? (
        <div className="bg-white rounded-xl border border-neutral-100 shadow-sm p-12 text-center">
          <div className="w-14 h-14 rounded-2xl bg-neutral-50 flex items-center justify-center mx-auto mb-4">
            <CalendarDays className="w-7 h-7 text-neutral-300" />
          </div>
          <p className="text-neutral-600 font-medium">No tiene citas programadas en el período seleccionado</p>
        </div>
      ) : variosDias ? (
        <CitasSection title="Citas del período" icon={CalendarDays} citas={citasPeriodo} mostrarFecha />
      ) : (
        <div className="space-y-4">
          <CitasSection
            title={data?.esHoy ? 'Citas anteriores' : 'Mis citas'}
            icon={Clock}
            citas={data?.anteriores || []}
          />

          {data?.esHoy && (
            <CitasSection
              title="Citas en curso"
              icon={Activity}
              citas={data?.enCurso || []}
              highlight
            />
          )}

          <CitasSection
            title={data?.esHoy ? 'Próximas citas' : 'Mis citas'}
            icon={CalendarDays}
            citas={data?.proximas || []}
          />
        </div>
      )}
      </>}
    </div>
  );
}

function CitasSection({
  title,
  icon: Icon,
  citas,
  highlight,
  mostrarFecha,
}: {
  title: string;
  icon: React.ElementType;
  citas: any[];
  highlight?: boolean;
  mostrarFecha?: boolean;
}) {
  if (!citas || citas.length === 0) return null;

  return (
    <div
      className={cn(
        'bg-white rounded-xl border shadow-sm overflow-hidden',
        highlight ? 'border-primary-200 shadow-md' : 'border-neutral-100',
      )}
    >
      <div
        className={cn(
          'px-4 sm:px-6 py-3 sm:py-4 border-b flex items-center gap-2',
          highlight ? 'bg-primary-50 border-primary-100' : 'border-neutral-100',
        )}
      >
        <Icon size={18} className={highlight ? 'text-primary-600' : 'text-neutral-500'} />
        <h2 className="text-sm sm:text-base font-semibold text-neutral-900">
          {title} <span className="text-neutral-500 font-normal">({citas.length})</span>
        </h2>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left bg-neutral-50">
              <th className="px-4 sm:px-6 py-2.5 sm:py-3 font-semibold text-neutral-700 text-xs uppercase tracking-wider">{mostrarFecha ? 'Fecha y hora' : 'Hora'}</th>
              <th className="px-4 sm:px-6 py-2.5 sm:py-3 font-semibold text-neutral-700 text-xs uppercase tracking-wider">Paciente</th>
              <th className="px-4 sm:px-6 py-2.5 sm:py-3 font-semibold text-neutral-700 text-xs uppercase tracking-wider">Estado</th>
              <th className="px-4 sm:px-6 py-2.5 sm:py-3 font-semibold text-neutral-700 text-xs uppercase tracking-wider">Motivo</th>
              <th className="px-4 sm:px-6 py-2.5 sm:py-3 font-semibold text-neutral-700 text-xs uppercase tracking-wider">Acción</th>
            </tr>
          </thead>
          <tbody>
            {citas.map((cita: any) => (
              <tr key={cita.id} className="border-t border-neutral-100 hover:bg-primary-50/50 transition-colors duration-100">
                <td className="px-4 sm:px-6 py-3 sm:py-3.5 font-semibold text-neutral-800">
                  {mostrarFecha && <span className="block">{formatDate(cita.fecha)}</span>}{cita.horaInicio}
                </td>
                <td className="px-4 sm:px-6 py-3 sm:py-3.5 text-neutral-800">
                  {nombreVisible(cita.paciente ?? {})}
                </td>
                <td className="px-4 sm:px-6 py-3 sm:py-3.5">
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${getEstadoCitaColor(cita.estado)}`}>
                     {etiquetaEstadoCita(cita.estado)}
                  </span>
                </td>
                <td className="px-4 sm:px-6 py-3 sm:py-3.5 text-neutral-500">{cita.motivo || '-'}</td>
                <td className="px-4 sm:px-6 py-3 sm:py-3.5">
                  <Link
                    href={`${ROUTES.especialista.misCitas}?id=${cita.id}`}
                    className="inline-flex items-center gap-1 text-primary-600 hover:text-primary-700 font-medium"
                  >
                    <Eye size={14} />
                    Ver
                  </Link>
                  <BotonRegistro entidad="Cita" id={cita.id} titulo={`cita de las ${cita.horaInicio}`} datos={{ ...cita, notaAdmin: undefined }} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
