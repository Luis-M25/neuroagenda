'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CalendarCheck,
  ClipboardList,
  FileArchive,
  Stethoscope,
} from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/auth-context';
import { AsistenciasPacienteTab } from './components/AsistenciasPacienteTab';
import { CitasEspecialistaTab } from './components/CitasEspecialistaTab';
import { DescargaHcPacienteTab } from './components/DescargaHcPacienteTab';
import { InasistenciasTab } from './components/InasistenciasTab';
import { RegistroHcTab } from './components/RegistroHcTab';
import { DiagnosticosPacienteTab } from './components/DiagnosticosPacienteTab';
import { PacientesPorDiagnosticoTab } from './components/PacientesPorDiagnosticoTab';

type TabId = 'inasistencias' | 'citas' | 'asistencias' | 'registro-hc' | 'hc-paciente' | 'diagnosticos' | 'pacientes-por-diagnostico';

const tabs: Array<{
  id: TabId;
  label: string;
  icon: typeof AlertTriangle;
  requiereAccesoDiagnosticos?: boolean;
}> = [
  { id: 'inasistencias', label: 'Inasistencias', icon: AlertTriangle },
  { id: 'citas', label: 'Citas por especialista', icon: BarChart3 },
  { id: 'asistencias', label: 'Asistencias por paciente', icon: CalendarCheck },
  { id: 'registro-hc', label: 'Registro de HC', icon: ClipboardList },
  { id: 'hc-paciente', label: 'HC por paciente', icon: FileArchive },
  { id: 'diagnosticos', label: 'Diagnósticos por paciente', icon: Stethoscope, requiereAccesoDiagnosticos: true },
  { id: 'pacientes-por-diagnostico', label: 'Reporte de diagnósticos', icon: Stethoscope, requiereAccesoDiagnosticos: true },
];

export default function ReportesPage() {
  const [tab, setTab] = useState<TabId>('inasistencias');
  const { user } = useAuth();
  const puedeVerDiagnosticos = [user?.rol, ...(user?.roles ?? [])]
    .some((rol) => rol === 'ADMIN' || rol === 'ADMISION_PRINCIPAL' || rol === 'AUDITOR');

  if (tab === 'pacientes-por-diagnostico' && puedeVerDiagnosticos) {
    return <PacientesPorDiagnosticoTab onVolverReportes={() => setTab('inasistencias')} />;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Reportes"
        description="Estadísticas, registros cronológicos y documentos clínicos"
      />

      <div className="overflow-x-auto pb-1">
        <div className="flex w-max gap-1 rounded-xl bg-neutral-100 p-1">
          {tabs.filter((item) => !item.requiereAccesoDiagnosticos || puedeVerDiagnosticos).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={tab === item.id}
                onClick={() => setTab(item.id)}
                className={cn(
                  'flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition-all',
                  tab === item.id
                    ? 'bg-white text-neutral-900 shadow-sm'
                    : 'text-neutral-500 hover:text-neutral-700',
                )}
              >
                <Icon size={16} />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {tab === 'inasistencias' && <InasistenciasTab />}
      {tab === 'citas' && <CitasEspecialistaTab />}
      {tab === 'asistencias' && <AsistenciasPacienteTab />}
      {tab === 'registro-hc' && <RegistroHcTab />}
      {tab === 'hc-paciente' && <DescargaHcPacienteTab />}
      {tab === 'diagnosticos' && puedeVerDiagnosticos && <DiagnosticosPacienteTab />}
    </div>
  );
}
