import { AlertTriangle, XCircle } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import type { InasistenciaPaciente } from '@/types/paciente';

export function InasistenciasPaciente({ inasistencias, puedeCancelar, onCancelar }: {
  inasistencias: InasistenciaPaciente[];
  puedeCancelar: boolean;
  onCancelar: (inasistencia: InasistenciaPaciente) => void;
}) {
  const maximo = 3;
  return (
    <Card className="p-4 space-y-4">
      <h3 className="flex items-center gap-2 font-semibold text-neutral-900">
        <AlertTriangle size={16} /> Inasistencias por especialidad
      </h3>
      {!inasistencias.length && <p className="text-sm text-neutral-500">Sin inasistencias registradas</p>}
      {inasistencias.map((inasistencia) => {
        const { id, contador, especialidad, ultimaInasistencia, notificacionEnviada } = inasistencia;
        const limite = contador >= maximo;
        const porcentaje = Math.min(contador / maximo * 100, 100);
        return (
          <div key={id} className="rounded-lg border p-3">
            <div className="mb-1 flex items-center justify-between">
              <span className="text-sm font-medium text-neutral-800">{especialidad}</span>
              <span className={`text-xs font-bold ${limite ? 'text-danger-600' : contador >= 2 ? 'text-warning-600' : 'text-neutral-500'}`}>
                {contador} / {maximo}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-neutral-100">
              <div className={`h-2.5 rounded-full transition-all ${limite ? 'bg-danger-500' : contador >= 2 ? 'bg-warning-500' : 'bg-info-500'}`}
                style={{ width: `${porcentaje}%` }} />
            </div>
            {ultimaInasistencia && <p className="mt-1 text-xs text-neutral-500">
              Última: {new Date(ultimaInasistencia).toLocaleDateString('es-EC', { timeZone: 'America/Guayaquil' })}
            </p>}
            {limite && puedeCancelar && (notificacionEnviada ? (
              <div className="mt-3 border-t pt-3">
                <Button size="sm" variant="danger" icon={<XCircle size={14} />} onClick={() => onCancelar(inasistencia)}>
                  Cancelar protocolo
                </Button>
              </div>
            ) : <p className="mt-2 text-xs text-neutral-600">Pendiente de aviso a los responsables.</p>)}
          </div>
        );
      })}
    </Card>
  );
}
