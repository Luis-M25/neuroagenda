'use client';

import { useState } from 'react';
import { Search } from 'lucide-react';
import { useCarga } from '@/hooks/useCarga';
import { registrosApi } from '@/lib/api/auditoria.api';
import { etiquetaCodigo } from '@/lib/etiquetas-auditoria';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { TextoInput } from '@/components/forms/CampoConContador';
import { etiquetaAccion } from '@/components/auditoria/formato';
import { Paginacion } from '@/components/auditoria/Paginacion';
import { TablaRegistros } from '@/components/auditoria/TablaRegistros';

const LIMITE = 50;
const SIN_FILTROS = { afectado: '', quien: '', accion: '', entidad: '', desde: '', hasta: '' };
const ENTIDADES = [
  'Paciente', 'Cita', 'ConsultaHCE', 'Alergia', 'Antecedente', 'Especialista', 'Usuario', 'Administracion', 'Rol',
  'HorarioEspecialista', 'BloqueoGrupal', 'DiaBloqueado', 'Feriado', 'Sede', 'Consultorio', 'Especialidad', 'Seguro',
];
const CAMPO = 'w-full rounded-lg border px-3 py-2 text-sm';
const ETIQUETA = 'mb-1 block text-sm font-medium text-neutral-700';

export default function AuditoriaPage() {
  const [filtros, setFiltros] = useState(SIN_FILTROS);
  const [aplicados, setAplicados] = useState(SIN_FILTROS);
  const [pagina, setPagina] = useState(1);
  const consulta = { ...aplicados, pagina, limite: LIMITE };
  const { datos, error, cargando, recargar } = useCarga(JSON.stringify(consulta), (senal) => registrosApi.listar(consulta, senal), {
    conservarAnteriores: true,
  });
  const { datos: acciones = [] } = useCarga('auditoria-acciones', () => registrosApi.acciones());

  const cambiar = (campo: keyof typeof SIN_FILTROS) => (evento: { target: { value: string } }) =>
    setFiltros((actual) => ({ ...actual, [campo]: evento.target.value }));
  const aplicar = (nuevos: typeof SIN_FILTROS) => {
    setFiltros(nuevos);
    setAplicados(nuevos);
    setPagina(1);
    recargar();
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Auditoría" description="Quién hizo cada cambio, cuándo y sobre quién" />

      <form onSubmit={(evento) => { evento.preventDefault(); aplicar(filtros); }} className="rounded-xl border border-neutral-100 bg-white p-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="aud-afectado" className={ETIQUETA}>Persona afectada</label>
            <TextoInput id="aud-afectado" maxLength={100} value={filtros.afectado} onChange={cambiar('afectado')} placeholder="Nombre, correo o identificación" className={CAMPO} />
          </div>
          <div>
            <label htmlFor="aud-quien" className={ETIQUETA}>Quién lo hizo</label>
            <TextoInput id="aud-quien" maxLength={100} value={filtros.quien} onChange={cambiar('quien')} placeholder="Nombre o correo" className={CAMPO} />
          </div>
          <div>
            <label htmlFor="aud-accion" className={ETIQUETA}>Tipo de acción</label>
            <select id="aud-accion" value={filtros.accion} onChange={cambiar('accion')} className={CAMPO}>
              <option value="">Todas</option>
              {acciones.map((accion) => <option key={accion} value={accion}>{etiquetaAccion(accion)}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="aud-entidad" className={ETIQUETA}>Tipo de registro</label>
            <select id="aud-entidad" value={filtros.entidad} onChange={cambiar('entidad')} className={CAMPO}>
              <option value="">Todos</option>
              {ENTIDADES.map((entidad) => <option key={entidad} value={entidad}>{etiquetaCodigo(entidad)}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="aud-desde" className={ETIQUETA}>Desde</label>
            <input id="aud-desde" type="date" value={filtros.desde} onChange={cambiar('desde')} className={CAMPO} />
          </div>
          <div>
            <label htmlFor="aud-hasta" className={ETIQUETA}>Hasta</label>
            <input id="aud-hasta" type="date" value={filtros.hasta} onChange={cambiar('hasta')} className={CAMPO} />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button type="submit" icon={<Search size={16} />}>Filtrar</Button>
          <Button type="button" variant="secondary" onClick={() => aplicar(SIN_FILTROS)}>Limpiar</Button>
        </div>
      </form>

      <div className="overflow-hidden rounded-xl border border-neutral-100 bg-white">
        {error ? (
          <p role="alert" className="p-8 text-center">No se pudo cargar el registro. <button type="button" onClick={recargar} className="font-semibold text-primary-800 underline">Reintentar</button></p>
        ) : !datos ? (
          <p role="status" className="p-8 text-center text-neutral-600">Cargando el registro…</p>
        ) : (
          <div aria-busy={cargando}>
            <TablaRegistros eventos={datos.items} vacio="No se encontraron registros de auditoría" />
            <Paginacion pagina={pagina} limite={LIMITE} total={datos.total} onCambiar={setPagina} />
          </div>
        )}
      </div>
    </div>
  );
}
