/** Pone nombre a las personas y recursos a los que se refiere cada registro. */
import type { PrismaService } from '../../common/prisma.service';
import type { Auditoria } from '../../generated/prisma/client';

export interface Sujeto {
  tipo: string;
  id: string;
  nombre: string;
}

type Datos = Record<string, unknown>;

export function leerJson(valor: string | null): Datos | null {
  if (!valor) return null;
  try {
    const leido: unknown = JSON.parse(valor);
    return typeof leido === 'object' && leido !== null && !Array.isArray(leido) ? leido as Datos : { valor: leido };
  } catch {
    return { valor };
  }
}

const unir = (...partes: unknown[]) => partes.filter((parte) => typeof parte === 'string' && parte).join(' ');
const texto = (valor: unknown) => (typeof valor === 'string' && valor ? valor : undefined);
const textos = (valor: unknown) => (Array.isArray(valor) ? valor as string[] : []);

/** Entidades cuyo registro lleva a un paciente, directamente o a través de la consulta. */
const CON_PACIENTE: Record<string, 'paciente' | 'consulta'> = {
  Cita: 'paciente', ConsultaHCE: 'paciente', Alergia: 'paciente', Antecedente: 'paciente', SignoVital: 'paciente',
  ExamenComplementario: 'paciente', PedidoExamen: 'consulta', AuditoriaHCRevision: 'consulta',
};
const CON_NOMBRE = ['Rol', 'BloqueoGrupal', 'Consultorio', 'Sede', 'Especialidad', 'Seguro', 'Feriado'];
const delegado = (entidad: string) => entidad[0].toLowerCase() + entidad.slice(1);

type Delegado = { findMany(args: object): Promise<Array<Record<string, string>>> };

async function origenes(prisma: PrismaService, filas: Auditoria[]) {
  const mapa = new Map<string, string>();
  await Promise.all(Object.entries(CON_PACIENTE).map(async ([entidad, via]) => {
    const buscados = filas.filter((fila) => fila.entidad === entidad && fila.entidadId).map((fila) => fila.entidadId);
    if (!buscados.length) return;
    const select = via === 'paciente' ? { id: true, pacienteId: true } : { id: true, consulta: { select: { pacienteId: true } } };
    const encontrados = await (prisma as unknown as Record<string, Delegado>)[delegado(entidad)]
      .findMany({ where: { id: { in: buscados } }, select }) as unknown as Array<{ id: string; pacienteId?: string; consulta?: { pacienteId: string } }>;
    for (const fila of encontrados) mapa.set(fila.id, fila.pacienteId ?? fila.consulta!.pacienteId);
  }));
  return mapa;
}

/** Paciente de cada cita cancelada en bloque. */
async function pacientesDeCitas(prisma: PrismaService, citaIds: string[]) {
  const citas = citaIds.length
    ? await prisma.cita.findMany({ where: { id: { in: citaIds } }, select: { id: true, pacienteId: true } }) : [];
  return new Map(citas.map((cita) => [cita.id, cita.pacienteId]));
}

async function nombresDeRecursos(prisma: PrismaService, filas: Auditoria[]) {
  const mapa = new Map<string, string>();
  await Promise.all(CON_NOMBRE.map(async (entidad) => {
    const buscados = filas.filter((fila) => fila.entidad === entidad && fila.entidadId).map((fila) => fila.entidadId);
    if (!buscados.length) return;
    const encontrados = await (prisma as unknown as Record<string, Delegado>)[delegado(entidad)]
      .findMany({ where: { id: { in: buscados } }, select: { id: true, nombre: true } });
    for (const fila of encontrados) mapa.set(fila.id, fila.nombre);
  }));
  return mapa;
}

export async function resolverSujetos(prisma: PrismaService, filas: Auditoria[]) {
  const detalles = filas.map((fila) => leerJson(fila.detalle) ?? {});
  const porRegistro = await origenes(prisma, filas);
  const deCitas = await pacientesDeCitas(prisma, detalles.flatMap((d) => textos(d.citaIds)));
  const candidatos = new Set<string>([...porRegistro.values(), ...deCitas.values()]);
  const especialistaIds = new Set<string>();
  const horarios = filas.filter((fila) => fila.entidad === 'HorarioEspecialista' && fila.entidadId).map((fila) => fila.entidadId!);
  const deHorario = new Map((horarios.length
    ? await prisma.horarioEspecialista.findMany({ where: { id: { in: horarios } }, select: { id: true, especialistaId: true } })
    : []).map((horario) => [horario.id, horario.especialistaId]));
  filas.forEach((fila, i) => {
    const d = detalles[i];
    for (const id of [fila.entidadId, texto(d.pacienteId), texto(d.cuentaId), texto(d.usuarioId)]) if (id) candidatos.add(id);
    for (const id of [texto(d.especialistaId), deHorario.get(fila.entidadId!), ...textos(d.especialistaIds)]) {
      if (id) especialistaIds.add(id);
    }
  });

  const lista = [...candidatos];
  const [pacientes, cuentas, especialistas, recursos] = await Promise.all([
    prisma.paciente.findMany({ where: { id: { in: lista } }, select: { id: true, nombres: true, apellidos: true, numeroIdentificacion: true } }),
    prisma.usuario.findMany({ where: { id: { in: lista } }, select: {
      id: true, email: true, nombres: true, apellidos: true,
      especialista: { select: { nombres: true, apellidos: true } },
      administracion: { select: { nombres: true, apellidos: true } },
    } }),
    prisma.especialista.findMany({ where: { id: { in: [...especialistaIds, ...lista] } }, select: { id: true, usuarioId: true, nombres: true, apellidos: true } }),
    nombresDeRecursos(prisma, filas),
  ]);

  const personas = new Map<string, Sujeto>();
  for (const p of pacientes) {
    personas.set(p.id, { tipo: 'Paciente', id: p.id, nombre: `${unir(p.nombres, p.apellidos)} (${p.numeroIdentificacion})` });
  }
  for (const c of cuentas) {
    const ficha = c.especialista ?? c.administracion ?? c;
    personas.set(c.id, { tipo: c.especialista ? 'Especialista' : 'Cuenta', id: c.id, nombre: `${unir(ficha.nombres, ficha.apellidos)} <${c.email}>`.trim() });
  }
  for (const e of especialistas) {
    personas.set(e.id, personas.get(e.usuarioId) ?? { tipo: 'Especialista', id: e.usuarioId, nombre: unir(e.nombres, e.apellidos) });
  }

  return filas.map((fila, i) => {
    const d = detalles[i];
    const referidos = [
      fila.entidadId, porRegistro.get(fila.entidadId!), texto(d.pacienteId), texto(d.especialistaId),
      deHorario.get(fila.entidadId!), ...textos(d.especialistaIds), ...textos(d.citaIds).map((id) => deCitas.get(id)),
    ];
    const sujetos = new Map<string, Sujeto>();
    for (const id of referidos) {
      const persona = id ? personas.get(id) : undefined;
      // Iniciar o cerrar sesión no se hace «sobre» nadie.
      if (persona && !/SESION/.test(fila.accion)) sujetos.set(persona.id, persona);
    }
    if (CON_NOMBRE.includes(fila.entidad) || !sujetos.size) {
      // Registro ya borrado: el nombre quedó anotado en el propio registro.
      const datos = { ...leerJson(fila.antes), ...leerJson(fila.despues), ...d } as Datos;
      const correo = texto(datos.email) ?? texto(datos.targetEmail);
      const nombre = recursos.get(fila.entidadId!) ?? texto(datos.nombre)
        ?? (unir(datos.nombres, datos.apellidos, correo && `<${correo}>`) || undefined);
      if (nombre && !/SESION/.test(fila.accion)) sujetos.set(fila.entidadId ?? nombre, { tipo: fila.entidad, id: fila.entidadId ?? '', nombre });
    }
    return [...sujetos.values()];
  });
}
