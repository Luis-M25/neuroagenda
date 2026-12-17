'use client';

import { useState } from 'react';
import { BotonRegistro } from '@/components/auditoria/BotonRegistro';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { useCarga } from '@/hooks/useCarga';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/empty-state';
import { Pencil, Trash2 } from 'lucide-react';
import { TextoInput } from '@/components/forms/CampoConContador';
import { confirmar } from '@/components/ui/confirmar';

export default function SegurosPage() {
  // Las recargas tras guardar no muestran el indicador; un fallo deja la lista vacía.
  const { datos, error, cargando, recargar: fetchSeguros } = useCarga('seguros', () => apiClient<any[]>('/seguros'));
  const seguros = (!error && datos) || [];
  const loading = cargando && !datos && !error;
  const [form, setForm] = useState({ nombre: '', tipo: '', telefono: '', direccion: '' });
  const [editId, setEditId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!form.nombre.trim() || !form.tipo.trim()) { toast.error('El nombre y el tipo son obligatorios.'); return; }
    setSaving(true);
    try {
      if (editId) { await apiClient(`/seguros/${editId}`, { method: 'PATCH', body: JSON.stringify(form) }); }
      else { await apiClient('/seguros', { method: 'POST', body: JSON.stringify(form) }); }
      toast.success(editId ? 'Seguro actualizado' : 'Seguro creado');
      setForm({ nombre: '', tipo: '', telefono: '', direccion: '' }); setEditId(null); fetchSeguros();
    } catch (e: any) { toast.error(e.message || 'Error al guardar'); } finally { setSaving(false); }
  };

  const handleEdit = (s: any) => { setForm({ nombre: s.nombre, tipo: s.tipo, telefono: s.telefono || '', direccion: s.direccion || '' }); setEditId(s.id); };
  const handleDelete = async (id: string) => {
    if (!await confirmar({ titulo: '¿Desactivar este seguro?', mensaje: 'Dejará de ofrecerse al registrar pacientes.', confirmar: 'Desactivar', peligro: true })) return;
    try { await apiClient(`/seguros/${id}`, { method: 'DELETE' }); fetchSeguros(); }
    catch (e: any) { toast.error(e.message); }
  };

  if (loading) return <div className="flex justify-center py-20"><div className="animate-spin h-8 w-8 border-2 border-primary-500 border-t-transparent rounded-full" /></div>;

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader title="Seguros y convenios" description="Gestión de seguros médicos" />

      <Card>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <TextoInput type="text" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} placeholder="Nombre del seguro"
            className="border border-neutral-200 rounded-lg px-3 py-2.5 text-sm outline-hidden focus:ring-2 focus:ring-primary-100 focus:border-primary-400" />
          <TextoInput type="text" value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })} placeholder="Tipo (público o privado)"
            className="border border-neutral-200 rounded-lg px-3 py-2.5 text-sm outline-hidden focus:ring-2 focus:ring-primary-100 focus:border-primary-400" />
          <TextoInput type="text" value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} placeholder="Teléfono"
            className="border border-neutral-200 rounded-lg px-3 py-2.5 text-sm outline-hidden focus:ring-2 focus:ring-primary-100 focus:border-primary-400" />
          <TextoInput type="text" value={form.direccion} onChange={(e) => setForm({ ...form, direccion: e.target.value })} placeholder="Dirección"
            className="border border-neutral-200 rounded-lg px-3 py-2.5 text-sm outline-hidden focus:ring-2 focus:ring-primary-100 focus:border-primary-400" />
        </div>
        <div className="flex gap-2 mt-3">
          <Button onClick={handleSave} loading={saving}>{editId ? 'Actualizar' : 'Agregar seguro'}</Button>
          {editId && <Button variant="outline" onClick={() => { setEditId(null); setForm({ nombre: '', tipo: '', telefono: '', direccion: '' }); }}>Cancelar</Button>}
        </div>
      </Card>

      <Card padding="none">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left border-b border-neutral-100 bg-neutral-50/50">
                <th className="px-5 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wider">Nombre</th>
                <th className="px-5 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wider">Tipo</th>
                <th className="px-5 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wider">Teléfono</th>
                <th className="px-5 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wider">Dirección</th>
                <th className="px-5 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wider w-20" />
              </tr>
            </thead>
            <tbody>
              {seguros.map((s) => (
                <tr key={s.id} className="border-t border-neutral-50 hover:bg-neutral-50/50 transition-colors">
                  <td className="px-5 py-4 font-medium text-neutral-900">{s.nombre}</td>
                  <td className="px-5 py-4 text-neutral-600">{s.tipo}</td>
                  <td className="px-5 py-4 text-neutral-600">{s.telefono || '-'}</td>
                  <td className="px-5 py-4 text-neutral-600">{s.direccion || '-'}</td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-1">
                      <button onClick={() => handleEdit(s)} className="p-1.5 text-neutral-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg"><Pencil size={14} /></button>
                      <button onClick={() => handleDelete(s.id)} className="p-1.5 text-neutral-400 hover:text-danger-500 hover:bg-danger-50 rounded-lg"><Trash2 size={14} /></button>
                      <BotonRegistro entidad="Seguro" id={s.id} titulo={`seguro ${s.nombre}`} datos={s} />
                    </div>
                  </td>
                </tr>
              ))}
              {seguros.length === 0 && <tr><td colSpan={5} className="p-12"><EmptyState title="Sin seguros" description="Agregue el primer seguro o convenio" /></td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
