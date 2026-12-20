import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cantidadConUnidad } from '@/lib/utils';

interface CitasPaginationProps {
  total: number;
  pagina: number;
  limite: number;
  visibles: number;
  totalPaginas: number;
  onCambiar: (pagina: number) => void;
}

export function CitasPagination({ total, pagina, limite, visibles, totalPaginas, onCambiar }: CitasPaginationProps) {
  if (total === 0) return null;

  const desde = (pagina - 1) * limite + 1;
  const hasta = desde + visibles - 1;
  const primeraPaginaVisible = Math.max(1, Math.min(pagina - 2, totalPaginas - 4));
  const paginas = Array.from({ length: Math.min(5, totalPaginas) }, (_, i) => primeraPaginaVisible + i);

  return (
    <nav aria-label="Páginas de citas" className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200 px-3 py-1.5 sm:px-4">
      <span aria-live="polite" className="text-sm tabular-nums text-neutral-700">
        Mostrando {desde === hasta ? hasta : `${desde}–${hasta}`} de {cantidadConUnidad(total, 'cita', 'citas')}
      </span>
      <div className="flex flex-wrap items-center gap-1">
        <Button type="button" variant="ghost" size="sm" icon={<ChevronLeft size={14} />} disabled={pagina <= 1} onClick={() => onCambiar(pagina - 1)}>
          Anterior
        </Button>
        {paginas.map((numero) => numero === pagina ? (
          <span key={numero} aria-current="page" aria-label={`Página ${numero} de ${totalPaginas}`}
            className="grid size-8 place-items-center rounded-lg bg-primary-50 text-xs font-semibold tabular-nums text-primary-900">
            {numero}
          </span>
        ) : (
          <Button key={numero} type="button" variant="ghost" size="sm" aria-label={`Página ${numero}`}
            className="size-8 px-0 tabular-nums" onClick={() => onCambiar(numero)}>
            {numero}
          </Button>
        ))}
        <Button type="button" variant="ghost" size="sm" disabled={pagina >= totalPaginas} onClick={() => onCambiar(pagina + 1)}>
          Siguiente
          <ChevronRight size={14} aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}
