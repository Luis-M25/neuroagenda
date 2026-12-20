'use client';

import { useEffect, useState } from 'react';
import { BotonRegistro } from '@/components/auditoria/BotonRegistro';
import { adminsApi } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { confirmar } from '@/components/ui/confirmar';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { toast } from 'sonner';
import { Plus, Trash2, User, Shield, ShieldCheck } from 'lucide-react';
import { TablaAdministradores } from './TablaAdministradores';
import { ModalAdministrador } from './ModalAdministrador';
import { ModalCuentaOperativa, type TipoCuentaOperativa } from './ModalCuentaOperativa';
import { nombreVisible } from '@/lib/nombres-persona';

export default function AdminsPage() {
  const [admins, setAdmins] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editando, setEditando] = useState<any | null>(null);
  const [altaOperativa, setAltaOperativa] = useState<TipoCuentaOperativa | null>(null);

  const [auditores, setAuditores] = useState<any[]>([]);
  const [enfermeros, setEnfermeros] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'admins' | 'porteros' | 'auditores' | 'enfermeros'>('admins');
  const [porteros, setPorteros] = useState<any[]>([]);

  useEffect(() => {
    adminsApi.getAll()
      .then(setAdmins)
      .catch((e) => toast.error(e.message))
      .finally(() => setLoading(false));
  }, []);

  const loadList = () => {
    adminsApi.getAll()
      .then(setAdmins)
      .catch((e) => toast.error(e.message));
  };

  const openCreate = () => {
    setEditando(null);
    setShowForm(true);
  };

  const openEdit = (a: any) => {
    setEditando(a);
    setShowForm(true);
  };

  const handleDelete = async (a: any) => {
    if (a.rol === 'ADMISION_PRINCIPAL') {
      toast.error('No se puede eliminar al administrador principal');
      return;
    }
    if (!await confirmar({ titulo: `¿Eliminar a ${nombreVisible({ nombres: a.administracion?.nombres || a.nombres, apellidos: a.administracion?.apellidos || a.apellidos })}?`, mensaje: 'La cuenta dejará de tener acceso al sistema.', confirmar: 'Eliminar', peligro: true })) return;
    try {
      await adminsApi.remove(a.id);
      toast.success('Administrador eliminado');
      loadList();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  // ── Porteros handlers ──
  const loadPorteros = () => {
    adminsApi.getAllPorteros()
      .then(setPorteros)
      .catch((e: any) => toast.error(e.message));
  };

  useEffect(() => {
    if (activeTab === 'porteros') loadPorteros();
  }, [activeTab]);

  const handleDeletePortero = async (p: any) => {
    if (!await confirmar({ titulo: '¿Eliminar la cuenta de portería?', mensaje: `La cuenta ${p.email} dejará de tener acceso al sistema.`, confirmar: 'Eliminar', peligro: true })) return;
    try {
      await adminsApi.removePortero(p.id);
      toast.success('Portero eliminado');
      loadPorteros();
    } catch (e: any) { toast.error(e.message); }
  };

  // ── Auditor handlers ──
  const loadAuditores = () => {
    adminsApi.getAllAuditores()
      .then(setAuditores)
      .catch((e: any) => toast.error(e.message));
  };

  useEffect(() => {
    if (activeTab === 'auditores') loadAuditores();
  }, [activeTab]);

  const handleDeleteAuditor = async (a: any) => {
    if (!await confirmar({ titulo: '¿Eliminar la cuenta de auditoría?', mensaje: `La cuenta ${a.email} dejará de tener acceso al sistema.`, confirmar: 'Eliminar', peligro: true })) return;
    try {
      await adminsApi.removeAuditor(a.id);
      toast.success('Auditor eliminado');
      loadAuditores();
    } catch (e: any) { toast.error(e.message); }
  };

  // ── Enfermeros handlers ──
  const loadEnfermeros = () => {
    adminsApi.getAllEnfermeros()
      .then(setEnfermeros)
      .catch((e: any) => toast.error(e.message));
  };

  useEffect(() => {
    if (activeTab === 'enfermeros') loadEnfermeros();
  }, [activeTab]);

  const handleDeleteEnfermero = async (e: any) => {
    if (!await confirmar({ titulo: '¿Eliminar la cuenta de enfermería?', mensaje: `La cuenta ${e.email} dejará de tener acceso al sistema.`, confirmar: 'Eliminar', peligro: true })) return;
    try {
      await adminsApi.removeEnfermero(e.id);
      toast.success('Enfermero eliminado');
      loadEnfermeros();
    } catch (e: any) { toast.error(e.message); }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Administradores" description="Gestión de administradores, enfermeros, auditores y porteros del sistema" actions={
        activeTab === 'admins' ? (
          <Button onClick={openCreate} icon={<Plus size={18} />}>Nuevo administrador</Button>
        ) : activeTab === 'auditores' ? (
          <Button onClick={() => setAltaOperativa('auditor')} icon={<Plus size={18} />}>Nuevo auditor</Button>
        ) : activeTab === 'enfermeros' ? (
          <Button onClick={() => setAltaOperativa('enfermero')} icon={<Plus size={18} />}>Nuevo enfermero</Button>
        ) : (
          <Button onClick={() => setAltaOperativa('portero')} icon={<Plus size={18} />}>Nuevo portero</Button>
        )
      } />

      <div className="flex overflow-x-auto border-b">
        <button onClick={() => setActiveTab('admins')} className={cn('shrink-0 whitespace-nowrap px-4 py-3 text-sm font-medium border-b-2 sm:px-6 transition-colors', activeTab === 'admins' ? 'border-primary-600 text-primary-600' : 'border-transparent text-neutral-500 hover:text-neutral-700')}>
          <Shield size={14} className="inline mr-1.5" /> Administradores
        </button>
        <button onClick={() => setActiveTab('porteros')} className={cn('shrink-0 whitespace-nowrap px-4 py-3 text-sm font-medium border-b-2 sm:px-6 transition-colors', activeTab === 'porteros' ? 'border-primary-600 text-primary-600' : 'border-transparent text-neutral-500 hover:text-neutral-700')}>
          <ShieldCheck size={14} className="inline mr-1.5" /> Porteros
        </button>
        <button onClick={() => setActiveTab('auditores')} className={cn('shrink-0 whitespace-nowrap px-4 py-3 text-sm font-medium border-b-2 sm:px-6 transition-colors', activeTab === 'auditores' ? 'border-primary-600 text-primary-600' : 'border-transparent text-neutral-500 hover:text-neutral-700')}>
          <Shield size={14} className="inline mr-1.5" /> Auditores
        </button>
        <button onClick={() => setActiveTab('enfermeros')} className={cn('shrink-0 whitespace-nowrap px-4 py-3 text-sm font-medium border-b-2 sm:px-6 transition-colors', activeTab === 'enfermeros' ? 'border-primary-600 text-primary-600' : 'border-transparent text-neutral-500 hover:text-neutral-700')}>
          <User size={14} className="inline mr-1.5" /> Enfermeros
        </button>
      </div>

      {activeTab === 'admins' ? (
        <>

      <TablaAdministradores admins={admins} onEditar={openEdit} onEliminar={handleDelete}
        onCambioCuenta={(id, activo) => setAdmins((actuales) => actuales.map((cuenta) => cuenta.id === id ? { ...cuenta, activo } : cuenta))} />

      {showForm && (
        <ModalAdministrador admin={editando} onClose={() => setShowForm(false)}
          onGuardado={() => { setShowForm(false); loadList(); }} />
      )}
      </>
      ) : activeTab === 'auditores' ? (
        <>
          <div className="bg-white rounded-xl border border-neutral-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-neutral-500 border-b bg-neutral-50">
                    <th className="p-4 font-medium">Nombre</th>
                    <th className="p-4 font-medium">Correo electrónico</th>
                    <th className="p-4 font-medium">Identificación</th>
                    <th className="p-4 font-medium">Rol</th>
                    <th className="p-4 font-medium">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {auditores.map((a) => (
                    <tr key={a.id} className="border-b last:border-0 hover:bg-neutral-50">
                      <td className="p-4 font-medium text-neutral-900">{nombreVisible(a) || a.email?.split('@')[0] || '-'}</td>
                      <td className="p-4">{a.email}</td>
                      <td className="p-4 text-neutral-500">{a.numeroIdentificacion || '-'}</td>
                      <td className="p-4">
                        <span className="px-2 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                          Auditor
                        </span>
                      </td>
                      <td className="p-4">
                        <button onClick={() => handleDeleteAuditor(a)} className="p-2 text-danger-600 hover:bg-danger-50 rounded-lg" title="Eliminar">
                          <Trash2 size={16} />
                        </button>
                        <BotonRegistro entidad="Usuario" id={a.id} titulo={`cuenta ${a.email}`} datos={a} />
                      </td>
                    </tr>
                  ))}
                  {auditores.length === 0 && (
                    <tr><td colSpan={5} className="p-8 text-center text-neutral-500">No hay auditores registrados</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {altaOperativa === 'auditor' && (
            <ModalCuentaOperativa tipo="auditor" onClose={() => setAltaOperativa(null)}
              onCreado={() => { setAltaOperativa(null); loadAuditores(); }} />
          )}
        </>
      ) : activeTab === 'enfermeros' ? (
        <>
          <div className="bg-white rounded-xl border border-neutral-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-neutral-500 border-b bg-neutral-50">
                    <th className="p-4 font-medium">Nombre</th>
                    <th className="p-4 font-medium">Correo electrónico</th>
                    <th className="p-4 font-medium">Identificación</th>
                    <th className="p-4 font-medium">Rol</th>
                    <th className="p-4 font-medium">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {enfermeros.map((e) => (
                    <tr key={e.id} className="border-b last:border-0 hover:bg-neutral-50">
                      <td className="p-4 font-medium text-neutral-900">{nombreVisible(e) || e.email?.split('@')[0] || '-'}</td>
                      <td className="p-4">{e.email}</td>
                      <td className="p-4 text-neutral-500">{e.numeroIdentificacion || '-'}</td>
                      <td className="p-4">
                        <span className="px-2 py-1 rounded-full text-xs font-medium bg-success-100 text-success-800">
                          Enfermero
                        </span>
                      </td>
                      <td className="p-4">
                        <button onClick={() => handleDeleteEnfermero(e)} className="p-2 text-danger-600 hover:bg-danger-50 rounded-lg" title="Eliminar">
                          <Trash2 size={16} />
                        </button>
                        <BotonRegistro entidad="Usuario" id={e.id} titulo={`cuenta ${e.email}`} datos={e} />
                      </td>
                    </tr>
                  ))}
                  {enfermeros.length === 0 && (
                    <tr><td colSpan={5} className="p-8 text-center text-neutral-500">No hay enfermeros registrados</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {altaOperativa === 'enfermero' && (
            <ModalCuentaOperativa tipo="enfermero" onClose={() => setAltaOperativa(null)}
              onCreado={() => { setAltaOperativa(null); loadEnfermeros(); }} />
          )}
        </>
      ) : (
        <>
          <div className="bg-white rounded-xl border border-neutral-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-neutral-500 border-b bg-neutral-50">
                    <th className="p-4 font-medium">Nombre</th>
                    <th className="p-4 font-medium">Correo electrónico</th>
                    <th className="p-4 font-medium">Identificación</th>
                    <th className="p-4 font-medium">Rol</th>
                    <th className="p-4 font-medium">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {porteros.map((p) => (
                    <tr key={p.id} className="border-b last:border-0 hover:bg-neutral-50">
                      <td className="p-4 font-medium text-neutral-900">{nombreVisible(p) || p.email?.split('@')[0] || '-'}</td>
                      <td className="p-4">{p.email}</td>
                      <td className="p-4 text-neutral-500">{p.numeroIdentificacion || (p as any).detalle?.numeroIdentificacion || '-'}</td>
                      <td className="p-4">
                        <span className="px-2 py-1 rounded-full text-xs font-medium bg-warning-100 text-warning-800">
                          Portero
                        </span>
                      </td>
                      <td className="p-4">
                        <button onClick={() => handleDeletePortero(p)} className="p-2 text-danger-600 hover:bg-danger-50 rounded-lg" title="Eliminar">
                          <Trash2 size={16} />
                        </button>
                        <BotonRegistro entidad="Usuario" id={p.id} titulo={`cuenta ${p.email}`} datos={p} />
                      </td>
                    </tr>
                  ))}
                  {porteros.length === 0 && (
                    <tr><td colSpan={5} className="p-8 text-center text-neutral-500">No hay porteros registrados</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {altaOperativa === 'portero' && (
            <ModalCuentaOperativa tipo="portero" onClose={() => setAltaOperativa(null)}
              onCreado={() => { setAltaOperativa(null); loadPorteros(); }} />
          )}
        </>
      )}
    </div>
  );
}
