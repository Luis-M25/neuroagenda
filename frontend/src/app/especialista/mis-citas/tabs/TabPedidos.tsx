'use client';

import { useEffect, useState } from 'react';
import { BotonRegistro } from '@/components/auditoria/BotonRegistro';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api/client';
import { FileDown, FileText, Paperclip, Plus, Trash2 } from 'lucide-react';
import { pedidosApi, type PedidoExamen } from '@/lib/api/pedidos.api';

const TIPOS_PEDIDO = [
  'LABORATORIO', 'IMAGEN', 'ECOGRAFIA', 'TOMOGRAFIA',
  'RESONANCIA', 'INTERCONSULTA', 'PROCEDIMIENTO', 'OTRO',
];

const ETIQUETA_ESTADO: Record<string, string> = {
  PENDIENTE: 'Pendiente',
  REALIZADO: 'Realizado',
  ANULADO: 'Anulado',
};

const COLOR_ESTADO: Record<string, string> = {
  PENDIENTE: 'bg-warning-100 text-warning-700',
  REALIZADO: 'bg-success-100 text-success-700',
  ANULADO: 'bg-neutral-200 text-neutral-600',
};

export default function TabPedidos({ consultaId, editable }: { consultaId: string | null; editable: boolean }) {
  const [pedidos, setPedidos] = useState<PedidoExamen[]>([]);
  const [form, setForm] = useState({ tipo: 'LABORATORIO', descripcion: '', urgente: false });
  const [saving, setSaving] = useState(false);
  const [subiendo, setSubiendo] = useState<string | null>(null);

  useEffect(() => {
    if (!consultaId) return;
    let activo = true;
    apiClient<any>(`/hce/consulta/${consultaId}`).then((c) => {
      if (activo) setPedidos(c.pedidos || []);
    }).catch((e: any) => toast.error(e.message || 'No se pudieron cargar los pedidos'));
    return () => { activo = false; };
  }, [consultaId]);

  const add = async () => {
    if (!form.descripcion.trim()) { toast.error('La descripción es requerida'); return; }
    if (!consultaId) return;
    setSaving(true);
    try {
      const pedido = await pedidosApi.crear(consultaId, form);
      setPedidos((prev) => [...prev, pedido]);
      setForm({ tipo: 'LABORATORIO', descripcion: '', urgente: false });
      toast.success('Pedido agregado');
    } catch (e: any) { toast.error(e.message || 'No se pudo agregar el pedido'); }
    finally { setSaving(false); }
  };

  const eliminar = async (id: string) => {
    try {
      await pedidosApi.eliminar(id);
      setPedidos((prev) => prev.filter((p) => p.id !== id));
    } catch (e: any) { toast.error(e.message || 'No se pudo eliminar el pedido'); }
  };

  const subir = async (id: string, archivo?: File | null) => {
    if (!archivo) return;
    setSubiendo(id);
    try {
      const actualizado = await pedidosApi.subirResultado(id, archivo);
      setPedidos((prev) => prev.map((p) => (p.id === id ? actualizado : p)));
      toast.success('Resultado adjuntado');
    } catch (e: any) { toast.error(e.message || 'No se pudo adjuntar el resultado'); }
    finally { setSubiendo(null); }
  };

  const marcarAnulado = async (id: string) => {
    try {
      const actualizado = await pedidosApi.actualizarResultado(id, { estado: 'ANULADO' });
      setPedidos((prev) => prev.map((p) => (p.id === id ? actualizado : p)));
    } catch (e: any) { toast.error(e.message || 'No se pudo actualizar el pedido'); }
  };

  return (
    <div className="space-y-4">
      {pedidos.length > 0 && (
        <ul className="space-y-2">
          {pedidos.map((p) => (
            <li key={p.id} className="hce-grupo flex flex-wrap items-center gap-x-3 gap-y-2">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                <span className="text-xs font-medium bg-info-100 text-info-700 px-2 py-0.5 rounded">{p.tipo}</span>
                <span className="min-w-0 wrap-break-word text-sm">{p.descripcion}</span>
                {p.urgente && <span className="text-xs font-bold text-danger-600">URGENTE</span>}
                <span className={`text-xs px-2 py-0.5 rounded ${COLOR_ESTADO[p.estado] || COLOR_ESTADO.PENDIENTE}`}>
                  {ETIQUETA_ESTADO[p.estado] || p.estado}
                </span>
                <BotonRegistro entidad="PedidoExamen" id={p.id} titulo={`pedido ${p.descripcion}`} datos={p} />
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => pedidosApi.descargarOrdenPdf(p.id).catch((e: any) => toast.error(e.message))}
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs text-primary-700 hover:bg-primary-50 rounded"
                  aria-label={`Descargar orden de ${p.tipo}`}
                >
                  <FileDown size={14} /> Orden PDF
                </button>
                {p.resultadoUrl && (
                  <button
                    type="button"
                    onClick={() => pedidosApi.descargarResultado(p.id).catch((e: any) => toast.error(e.message))}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs text-success-700 hover:bg-success-50 rounded"
                    aria-label="Descargar resultado del pedido"
                  >
                    <Paperclip size={14} /> Resultado
                  </button>
                )}
                {editable && p.estado !== 'ANULADO' && (
                  <>
                    <label className="inline-flex items-center gap-1 px-2 py-1 text-xs text-primary-700 hover:bg-primary-50 rounded cursor-pointer">
                      <input
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,.tiff"
                        className="hidden"
                        disabled={subiendo === p.id}
                        onChange={(e) => {
                          void subir(p.id, e.target.files?.[0]);
                          e.target.value = '';
                        }}
                        aria-label={`Adjuntar resultado de ${p.tipo}`}
                      />
                      <FileText size={14} /> {subiendo === p.id ? 'Subiendo…' : 'Adjuntar resultado'}
                    </label>
                    <button type="button" onClick={() => marcarAnulado(p.id)} className="text-xs text-neutral-500 hover:text-neutral-700 px-1">
                      Anular
                    </button>
                    <button
                      type="button"
                      onClick={() => eliminar(p.id)}
                      className="p-1 text-danger-600 hover:bg-danger-50 rounded"
                      aria-label={`Eliminar pedido de ${p.tipo}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {editable && (
        <div className="hce-grupo grid items-end gap-3 sm:grid-cols-[minmax(9rem,1fr)_minmax(0,2fr)]">
          <label className="hce-etiqueta">
            Tipo de orden
            <select value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}>
              {TIPOS_PEDIDO.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </label>
          <label className="hce-etiqueta">
            Descripción
            <input
              type="text"
              value={form.descripcion}
              onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
              placeholder="Detalle de lo solicitado"
              maxLength={500}
            />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.urgente} onChange={(e) => setForm({ ...form, urgente: e.target.checked })} />
            Urgente
          </label>
          <button
            type="button"
            onClick={add}
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary-800 px-3 py-2 text-sm font-medium text-white sm:justify-self-end"
          >
            <Plus size={16} /> {saving ? 'Agregando…' : 'Agregar orden'}
          </button>
        </div>
      )}
    </div>
  );
}
