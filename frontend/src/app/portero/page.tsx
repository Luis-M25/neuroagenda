'use client';

import { useEffect, useState } from 'react';
import { BotonRegistro } from '@/components/auditoria/BotonRegistro';
import { useRouter } from 'next/navigation';
import { citasApi, pacientesApi } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { cn, etiquetaEstadoCita, formatDateEs, getEstadoCitaColor, hoyEcuador } from '@/lib/utils';
import { ROUTES } from '@/lib/routes';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/empty-state';
import { toast } from 'sonner';
import { Search, User, Clock, LogOut, ShieldCheck, CalendarDays } from 'lucide-react';
import Link from 'next/link';
import { TextoInput } from '@/components/forms/CampoConContador';
import { nombreVisible } from '@/lib/nombres-persona';

export default function PorteroPage() {
  const router = useRouter();
  const { loading, user, logout } = useAuth();
  const [search, setSearch] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [citas, setCitas] = useState<any[]>([]);
  const [selectedPaciente, setSelectedPaciente] = useState<any>(null);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [loadingCitas, setLoadingCitas] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user?.rol !== 'PORTERO') {
      router.replace(user ? '/' : ROUTES.login);
    }
  }, [router, loading, user]);

  const handleSearch = async () => {
    const q = search.trim();
    if (!q) return;
    setLoadingSearch(true);
    try {
      if (user?.permisos?.includes('ver_pacientes')) {
        setSearchResults(await pacientesApi.getAll({ q }));
      } else {
        const resultados = await citasApi.getAll({ searchPaciente: q });
        const pacientes = new Map(resultados.flatMap(({ paciente }) => paciente ? [[paciente.id, paciente] as const] : []));
        const exacto = pacientes.size === 0 && !/\s/.test(q) ? await pacientesApi.findByIdentificacion(q) : null;
        setSearchResults(exacto ? [exacto] : Array.from(pacientes.values()));
      }
      setSelectedPaciente(null);
      setCitas([]);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoadingSearch(false);
    }
  };

  const loadCitas = async (pacienteId: string) => {
    setLoadingCitas(true);
    try {
      const res = await citasApi.getAll({ pacienteId });
      setCitas(Array.isArray(res) ? res : []);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoadingCitas(false);
    }
  };

  const handleSelectPaciente = (paciente: any) => {
    setSelectedPaciente(paciente);
    loadCitas(paciente.id);
  };

  const handleEspera = async (cita: any) => {
    const fechaStr = cita.fecha?.slice(0, 10) || '';
    if (fechaStr !== hoyEcuador()) {
      toast.error('Solo puede poner en espera las citas de hoy.');
      return;
    }
    if (cita.estado !== 'PENDIENTE' && cita.estado !== 'CONFIRMADA') {
      toast.error('Solo puede poner en espera las citas pendientes o confirmadas.');
      return;
    }
    setUpdatingId(cita.id);
    try {
      await citasApi.updateEstado(cita.id, { estado: 'EN_ESPERA' });
      toast.success('La cita quedó en espera.');
      loadCitas(selectedPaciente.id);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleLogout = () => {
    logout();
  };

  if (loading || user?.rol !== 'PORTERO') return null;

  return (
    <div className="min-h-screen bg-neutral-50">
      <div className="bg-white border-b shadow-sm">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary-100 flex items-center justify-center">
              <ShieldCheck size={20} className="text-primary-600" />
            </div>
            <div>
              <h1 className="font-semibold text-neutral-900">Portero</h1>
              <p className="text-xs text-neutral-500">{user?.email}</p>
            </div>
          </div>
          <button onClick={handleLogout} className="flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-700">
            <LogOut size={16} />
            Salir
          </button>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-4 space-y-4">
        <Link
          href={ROUTES.admin.porteroAdmin}
          className="inline-flex items-center gap-2 text-sm font-medium text-primary-700 hover:text-primary-800"
        >
          <CalendarDays size={16} />
          Abrir control de citas del día
        </Link>
        <div className="bg-white rounded-xl border shadow-sm p-5">
          <h2 className="font-semibold text-neutral-900 mb-3 flex items-center gap-2">
            <Search size={18} className="text-primary-600" />
            Buscar paciente
          </h2>
          <div className="flex gap-2">
            <TextoInput
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="Nombre, cédula o pasaporte..."
              className="flex-1 px-4 py-2.5 border rounded-lg text-sm outline-hidden focus:ring-2 focus:ring-primary-500"
            />
            <Button onClick={handleSearch} disabled={loadingSearch}>{loadingSearch ? 'Buscando…' : 'Buscar'}</Button>
          </div>

          {searchResults.length > 0 && !selectedPaciente && (
            <div className="mt-4 space-y-2">
              {searchResults.map((p: any) => (
                <button
                  key={p.id}
                  onClick={() => handleSelectPaciente(p)}
                  className="w-full text-left bg-neutral-50 hover:bg-primary-50 rounded-lg p-3 flex items-center gap-3 transition-colors border border-neutral-100"
                >
                  <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 font-bold shrink-0">
                    {p.nombres?.[0]}{p.apellidos?.[0]}
                  </div>
                  <div>
                    <p className="font-medium text-neutral-900">{nombreVisible(p)}</p>
                    <p className="text-xs text-neutral-500">{p.numeroIdentificacion}</p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {searchResults.length === 0 && !loadingSearch && search && (
            <p className="mt-4 text-center text-sm text-neutral-500">No se encontraron pacientes</p>
          )}
        </div>

        {selectedPaciente && (
          <div className="bg-white rounded-xl border shadow-sm p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 font-bold">
                  {selectedPaciente.nombres?.[0]}{selectedPaciente.apellidos?.[0]}
                </div>
                <BotonRegistro entidad="Paciente" id={selectedPaciente.id} titulo={'datos del paciente'} datos={selectedPaciente} />
                <div>
                  <h2 className="font-semibold text-neutral-900">{nombreVisible(selectedPaciente)}</h2>
                  <p className="text-xs text-neutral-500">{selectedPaciente.numeroIdentificacion}</p>
                </div>
              </div>
              <button onClick={() => { setSelectedPaciente(null); setCitas([]); }} className="text-sm text-primary-600 hover:text-primary-700">
                Cambiar paciente
              </button>
            </div>

            <h3 className="font-medium text-neutral-700 text-sm mb-2 flex items-center gap-2">
              <CalendarDays size={14} className="text-primary-600" />
              Citas del paciente
            </h3>

            {loadingCitas ? (
              <div className="flex justify-center py-8"><div className="animate-spin h-6 w-6 border-2 border-primary-500 border-t-transparent rounded-full" /></div>
            ) : citas.length === 0 ? (
              <div className="py-8 text-center text-sm text-neutral-500">
                <User size={32} className="mx-auto mb-2 text-neutral-300" />
                No tiene citas registradas
              </div>
            ) : (
              <div className="space-y-2">
                {citas.map((c: any) => (
                  <div
                    key={c.id}
                    className={cn(
                      'flex items-center gap-3 p-3 rounded-lg border',
                      c.estado === 'EN_ESPERA' ? 'bg-success-50 border-success-200' : 'bg-neutral-50 border-neutral-200',
                    )}
                  >
                    <Clock size={16} className="text-neutral-400 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm">{c.horaInicio}</span>
                        <span className="text-xs text-neutral-400">{formatDateEs(c.fecha.slice(0, 10))}</span>
                        <span className={cn('px-2 py-0.5 rounded-full text-xs font-medium', getEstadoCitaColor(c.estado))}>
                          {etiquetaEstadoCita(c.estado)}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-500 truncate">
                        {c.especialidad} — {nombreVisible(c.especialista ?? {})}
                      </p>
                    </div>
                    {c.estado === 'EN_ESPERA' ? (
                      <span className="text-xs font-medium text-success-700 bg-success-100 px-2 py-1 rounded">En espera ✓</span>
                    ) : c.fecha?.slice(0, 10) !== hoyEcuador() ? (
                      <span className="text-xs text-neutral-400">Otra fecha</span>
                    ) : c.estado !== 'PENDIENTE' && c.estado !== 'CONFIRMADA' ? (
                      <span className="text-xs text-neutral-400">{etiquetaEstadoCita(c.estado)}</span>
                    ) : (
                      <Button onClick={() => handleEspera(c)} disabled={updatingId === c.id} size="sm">{updatingId === c.id ? 'Actualizando…' : 'Poner en espera'}</Button>
                    )}
                    <BotonRegistro entidad="Cita" id={c.id} titulo={`cita de las ${c.horaInicio}`} datos={c} />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
