import { ChevronLeft, ChevronRight } from 'lucide-react';

export function Paginacion({ pagina, limite, total, onCambiar }: {
  pagina: number;
  limite: number;
  total: number;
  onCambiar: (pagina: number) => void;
}) {
  if (!total) return null;
  const paginas = Math.ceil(total / limite);
  const boton = 'rounded-lg border p-2 hover:bg-neutral-50 disabled:opacity-50';
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t p-4 text-sm">
      <span className="text-neutral-600">Mostrando {(pagina - 1) * limite + 1}-{Math.min(pagina * limite, total)} de {total}</span>
      <div className="flex items-center gap-2">
        <button type="button" aria-label="Página anterior" onClick={() => onCambiar(pagina - 1)} disabled={pagina <= 1} className={boton}><ChevronLeft size={16} aria-hidden="true" /></button>
        <span>Pág. {pagina} de {paginas}</span>
        <button type="button" aria-label="Página siguiente" onClick={() => onCambiar(pagina + 1)} disabled={pagina >= paginas} className={boton}><ChevronRight size={16} aria-hidden="true" /></button>
      </div>
    </div>
  );
}
