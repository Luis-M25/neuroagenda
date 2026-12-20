import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../common/prisma.service';
import type { GuardarHistorialOcupacionalDto } from './dto/modulos-funcionales-unificados.dto';
import { grupoEtarioHce } from './grupo-etario-hce';
import { prepararRegistro } from '../auditoria/contexto-auditoria';

export type ModuloFuncional = 'ocupacion_escolaridad' | 'actividad_funcional';
type Actor = { sub: string; rol: string };
type Db = Prisma.TransactionClient;

function tieneContenido(datos: Prisma.InputJsonObject) {
  return Object.values(datos).some((valor) => Array.isArray(valor) ? valor.length > 0 : typeof valor === 'string' && !!valor.trim());
}

function historialOcupacional(datos: Prisma.JsonObject, fecha: Date | null, version: number) {
  const { entradasOcupacionales, ...actual } = datos;
  const anteriores = Array.isArray(entradasOcupacionales) ? entradasOcupacionales : [];
  return tieneContenido(actual) ? [{ version, fecha: fecha?.toISOString() ?? null, datos: actual }, ...anteriores] : anteriores;
}

@Injectable()
export class ModulosFuncionalesUnificadosService {
  constructor(private readonly prisma: PrismaService) {}

  private async grupo(db: Db, pacienteId: string, modulo: ModuloFuncional, actor: Actor) {
    if (actor.rol === 'ESPECIALISTA') {
      const especialista = await db.especialista.findUnique({
        where: { usuarioId: actor.sub }, select: { especialidad: true },
      });
      const asignacion = especialista && await db.especialidadModuloHCE.findUnique({
        where: { especialidad_modulo: { especialidad: especialista.especialidad, modulo } },
      });
      if (!asignacion?.habilitado) throw new ForbiddenException('Este módulo no está asignado a su especialidad');
    }
    const paciente = await db.paciente.findUnique({ where: { id: pacienteId }, select: { fechaNacimiento: true } });
    if (!paciente) throw new NotFoundException('Paciente no encontrado');
    return grupoEtarioHce(paciente.fechaNacimiento);
  }

  private async anteriores(db: Db, pacienteId: string, modulo: ModuloFuncional): Promise<Prisma.InputJsonObject> {
    const orderBy = [{ activo: 'desc' }, { createdAt: 'desc' }] as const;
    const elegir = <T extends { activo: boolean; createdAt: Date }>(a: T | null, b: T | null) =>
      [a, b].filter((fila): fila is T => fila !== null)
        .sort((x, y) => Number(y.activo) - Number(x.activo) || y.createdAt.getTime() - x.createdAt.getTime())[0];

    if (modulo === 'ocupacion_escolaridad') {
      const select = {
        activo: true, createdAt: true, ocupacionTexto: true, ocupacionEtiquetas: true,
        nivelAcademico: true, escolaridadTexto: true, escolaridadEtiquetas: true,
        responsables: { select: { activo: true, nombre: true, contacto: true, parentesco: true } },
      };
      const [adulto, nino] = await Promise.all([
        db.hceOcupacionEscolaridad.findFirst({ where: { pacienteId }, orderBy: [...orderBy], select }),
        db.hceOcupacionEscolaridadNino.findFirst({ where: { pacienteId }, orderBy: [...orderBy], select }),
      ]);
      const previo = elegir(adulto, nino);
      if (!previo) return {};
      const { activo, createdAt, responsables, ...datos } = previo;
      return {
        ...datos,
        responsables: responsables.filter((r) => !activo || r.activo).map(({ nombre, contacto, parentesco }) => ({
          nombre, contacto, parentesco,
        })),
      };
    }

    const [adulto, nino] = await Promise.all([
      db.hceActividadFuncional.findFirst({ where: { pacienteId }, orderBy: [...orderBy] }),
      db.hceActividadFuncionalNino.findFirst({ where: { pacienteId }, orderBy: [...orderBy] }),
    ]);
    const previo = elegir(adulto, nino);
    if (!previo) return {};
    const items = [
      ['Actividad significativa', previo.actividadSignificativa],
      ['Independencia', previo.medidaIndependencia],
      ['Cambios en el desempeño', previo.cambiosDesempeno],
      ['Actividades de la vida diaria', previo.actividadesVidaDiaria.join(', ')],
      ['Actividades instrumentales', previo.actividadesInstrumentales.join(', ')],
      ['Motricidad fina', previo.motricidadFina],
    ];
    return { texto: items.filter(([, valor]) => valor != null && valor !== '').map(([label, valor]) => `${label}: ${valor}`).join('\n') };
  }

  async consultar(pacienteId: string, modulo: ModuloFuncional, actor: Actor) {
    const grupo = await this.grupo(this.prisma, pacienteId, modulo, actor);
    const fila = await this.prisma.hceModuloFuncional.findUnique({ where: { pacienteId_modulo: { pacienteId, modulo } } });
    const datos = (fila?.datos ?? await this.anteriores(this.prisma, pacienteId, modulo)) as Prisma.JsonObject;
    const { entradasOcupacionales, ...actual } = datos;
    return {
      grupo, version: fila?.version ?? 0, updatedAt: fila?.updatedAt ?? null,
      datos: actual,
      ...(modulo === 'ocupacion_escolaridad' && { historial: historialOcupacional(datos, fila?.updatedAt ?? null, fila?.version ?? 0) }),
    };
  }

  async cargarParaPdf(pacienteId: string, especialidad: string, db: Db = this.prisma) {
    if (!especialidad) return {};
    const asignados = await db.especialidadModuloHCE.findMany({
      where: { especialidad, habilitado: true, modulo: { in: ['ocupacion_escolaridad', 'actividad_funcional'] } },
      select: { modulo: true },
    });
    const guardados = await db.hceModuloFuncional.findMany({
      where: { pacienteId, modulo: { in: asignados.map(({ modulo }) => modulo) } },
      select: { modulo: true, datos: true },
    });
    return Object.fromEntries(await Promise.all(asignados.map(async ({ modulo }) => [
      modulo,
      guardados.find((fila) => fila.modulo === modulo)?.datos
        ?? await this.anteriores(db, pacienteId, modulo as ModuloFuncional),
    ])));
  }

  guardarOcupacion(pacienteId: string, dto: GuardarHistorialOcupacionalDto, actor: Actor) {
    const { version, motivo, responsables, agregarEntrada, ...campos } = dto;
    const datos: Prisma.InputJsonObject = {
      ...Object.fromEntries(Object.entries(campos).filter(([, valor]) => valor !== undefined)),
      ...(responsables !== undefined && { responsables: (responsables ?? []).map(({ nombre, contacto, parentesco }) => ({
        nombre, contacto: contacto ?? null, parentesco: parentesco ?? null,
      })) }),
    };
    if (agregarEntrada && !tieneContenido(datos)) throw new BadRequestException('Complete al menos un campo del registro ocupacional.');
    return this.guardar(pacienteId, 'ocupacion_escolaridad', version, datos, actor, motivo, agregarEntrada);
  }

  async guardar(pacienteId: string, modulo: ModuloFuncional, version: number, datos: Prisma.InputJsonObject, actor: Actor, motivo?: string, agregarEntrada = false) {
    return this.prisma.$transaction(async (tx) => {
      const grupo = await this.grupo(tx, pacienteId, modulo, actor);
      const where = { pacienteId_modulo: { pacienteId, modulo } };
      const previo = await tx.hceModuloFuncional.findUnique({ where });
      if ((previo?.version ?? 0) !== version) throw new ConflictException('El registro cambió. Vuelva a cargarlo antes de guardar.');
      const anteriores = (previo?.datos ?? await this.anteriores(tx, pacienteId, modulo)) as Prisma.JsonObject;
      const { entradasOcupacionales, ...anterior } = anteriores;
      const entradaActual = agregarEntrada ? datos : { ...anterior, ...datos };
      const historial = agregarEntrada ? historialOcupacional(anteriores, previo?.updatedAt ?? null, version) : entradasOcupacionales;
      const actualizados = { ...entradaActual, ...(historial !== undefined && { entradasOcupacionales: historial }) };
      const cambio = version === 0
        ? await tx.hceModuloFuncional.createMany({ data: { pacienteId, modulo, datos: actualizados }, skipDuplicates: true })
        : await tx.hceModuloFuncional.updateMany({ where: { pacienteId, modulo, version }, data: { datos: actualizados, version: { increment: 1 } } });
      if (!cambio.count) throw new ConflictException('El registro cambió. Vuelva a cargarlo antes de guardar.');
      await tx.auditoria.create({ data: prepararRegistro({
        usuarioId: actor.sub, accion: 'ACTUALIZAR_MODULO_HCE', entidad: 'Paciente', entidadId: pacienteId,
        detalle: JSON.stringify({ modulo, grupo }), motivo,
        antes: JSON.stringify(anterior), despues: JSON.stringify(entradaActual),
      }) });
      const fila = await tx.hceModuloFuncional.findUniqueOrThrow({ where });
      return {
        grupo, version: fila.version, updatedAt: fila.updatedAt, datos: entradaActual,
        ...(modulo === 'ocupacion_escolaridad' && { historial: historialOcupacional(fila.datos as Prisma.JsonObject, fila.updatedAt, fila.version) }),
      };
    });
  }
}
