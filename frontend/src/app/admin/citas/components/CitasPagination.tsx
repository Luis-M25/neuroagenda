import { Button } from '@/components/ui/button';
import { cantidadConUnidad } from '@/lib/utils';

interface CitasPaginationProps {
  total: number;
  pagina: number;
  totalPaginas: number;
  onCambiar: (pagina: number) => void;
}

export function CitasPagination({ total, pagina, totalPaginas, onCambiar }: CitasPaginationProps) {
  if (total === 0) return null;
  return (
    <nav aria-label="Páginas de citas" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white px-4 py-3">
      <span aria-live="polite" className="text-sm text-neutral-600">
        {cantidadConUnidad(total, 'cita', 'citas')} · página {pagina} de {totalPaginas}
      </span>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" disabled={pagina <= 1} onClick={() => onCambiar(pagina - 1)}>
          Anterior
        </Button>
        <Button variant="outline" size="sm" disabled={pagina >= totalPaginas} onClick={() => onCambiar(pagina + 1)}>
          Siguiente
        </Button>
      </div>
    </nav>
  );
}
