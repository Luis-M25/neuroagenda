import type { EnvioConfirmacion, EstadoConfirmacion } from '@/types/cita';

const descripciones: Record<EstadoConfirmacion, string> = {
  PENDIENTE: 'En cola',
  ENVIANDO: 'Enviando',
  ACEPTADA: 'Aceptada por el proveedor',
  ENTREGADA: 'Entregada',
  NO_ENVIADA: 'No enviada',
  SIN_CONTACTO: 'Sin contacto válido',
  SIMULADA: 'Simulada',
};

export function EstadoConfirmacionesCita({ envios }: { envios?: EnvioConfirmacion[] }) {
  if (!envios?.length) return null;
  return (
    <section className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-sm" aria-label="Confirmaciones de la cita">
      <p className="font-semibold text-neutral-900">Confirmaciones</p>
      <dl className="mt-1 space-y-1">
        {envios.map(({ canal, estado }) => (
          <div key={canal} className="flex justify-between gap-3">
            <dt>{canal === 'WHATSAPP' ? 'WhatsApp' : 'Correo'}</dt>
            <dd>{descripciones[estado]}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
