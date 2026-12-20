import { Controller, ForbiddenException, Get, Header, NotFoundException, Param, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PrismaService } from '../../common/prisma.service';
import { soloElegidos } from '../../common/valores-sin-elegir';
import { consultasConVersiones } from './trazabilidad-consultas';
import type { EntidadTrazableHce } from './trazabilidad-registro-hce';

type Registro = { id: string; createdAt: Date; updatedAt: Date | null; registradoPorId?: string | null };
const fecha = { id: true, createdAt: true, updatedAt: true } as const;
const datosNombre = { nombres: true, apellidos: true } as const;
const actor = { ...datosNombre, especialista: { select: datosNombre }, administracion: { select: datosNombre } } as const;
type Nombre = { nombres: string | null; apellidos: string | null };
function nombre(usuario: (Nombre & { especialista: Nombre | null; administracion: Nombre | null }) | null | undefined) {
  const persona = usuario?.especialista ?? usuario?.administracion ?? usuario;
  return [persona?.nombres, persona?.apellidos].filter(Boolean).join(' ') || null;
}

@Controller('hce')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN', 'ADMISION_PRINCIPAL', 'ADMISION')
export class HceTrazabilidadController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('paciente/:id/trazabilidad')
  @Header('Cache-Control', 'private, no-store')
  async consultar(@Param('id') id: string, @CurrentUser('rol') rol: string) {
    if (!['ADMIN', 'ADMISION_PRINCIPAL', 'ADMISION'].includes(rol)) throw new ForbiddenException();
    const clinico = rol !== 'ADMISION';
    return this.prisma.$transaction(async (tx) => {
      if (!await tx.paciente.findUnique({ where: { id }, select: { id: true } })) throw new NotFoundException('Paciente no encontrado');
      const where = { pacienteId: id };
      const [alergias, antecedentes, examenes] = await Promise.all([
        tx.alergia.findMany({ where: { ...where, activa: true }, orderBy: { createdAt: 'desc' },
          select: { ...fecha, nombre: clinico, gravedad: clinico, tipo: clinico, descripcion: clinico } }),
        tx.antecedente.findMany({ where, orderBy: { createdAt: 'desc' },
          select: { ...fecha, registradoPorId: true, activo: true, categoria: clinico, tipo: clinico, descripcion: clinico, ambito: clinico } }),
        tx.examenComplementario.findMany({ where, orderBy: { createdAt: 'desc' },
          select: { ...fecha, nombre: clinico, resultado: clinico, fecha: clinico } }),
      ]);
      const grupos = [
        ['Alergia', alergias], ['Antecedente', antecedentes], ['ExamenComplementario', examenes],
      ] as const;
      const idsAutores = [...new Set(antecedentes.flatMap((fila) => fila.registradoPorId ? [fila.registradoPorId] : []))];
      const [eventos, autores] = await Promise.all([
        tx.auditoria.findMany({
          where: { OR: grupos.map(([entidad, filas]) => ({ entidad, entidadId: { in: filas.map((fila) => fila.id) } })),
            accion: { in: ['REGISTRAR_ALERGIA', 'REGISTRAR_ANTECEDENTE', 'REGISTRAR_EXAMEN', 'ACTUALIZAR_ALERGIA', 'ACTUALIZAR_ANTECEDENTE', 'ACTUALIZAR_EXAMEN'] } },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          select: { entidad: true, entidadId: true, accion: true, createdAt: true, usuario: { select: actor } },
        }),
        tx.usuario.findMany({ where: { id: { in: idsAutores } }, select: { id: true, ...actor } }),
      ]);
      const nombres = new Map(autores.map((usuario) => [usuario.id, nombre(usuario)]));
      const eventosPorRegistro = new Map<string, typeof eventos>();
      for (const evento of eventos) {
        const clave = `${evento.entidad}:${evento.entidadId}`;
        const lista = eventosPorRegistro.get(clave);
        if (lista) lista.push(evento);
        else eventosPorRegistro.set(clave, [evento]);
      }
      const presentar = <T extends Registro>(entidad: EntidadTrazableHce, filas: T[]) => filas.map((fila) => {
        const cambios = eventosPorRegistro.get(`${entidad}:${fila.id}`) ?? [];
        const creacion = cambios.find((evento) => evento.accion.startsWith('REGISTRAR_'));
        const actualizacion = cambios.find((evento) => evento.accion.startsWith('ACTUALIZAR_'));
        const fechaEdicion = fila.updatedAt && fila.updatedAt > fila.createdAt ? fila.updatedAt : null;
        const { registradoPorId, createdAt, updatedAt: _updatedAt, ...datos } = fila;
        return {
          ...datos,
          registro: { fecha: createdAt, autor: nombre(creacion?.usuario) ?? (registradoPorId ? nombres.get(registradoPorId) ?? null : null) },
          actualizacion: actualizacion && (!fechaEdicion || actualizacion.createdAt >= fechaEdicion)
            ? { fecha: actualizacion.createdAt, autor: nombre(actualizacion.usuario) }
            : fechaEdicion ? { fecha: fechaEdicion, autor: null } : null,
        };
      });
      return { clinico, alergias: presentar('Alergia', alergias).map((fila) => soloElegidos('alergia', fila)), antecedentes: presentar('Antecedente', antecedentes),
        examenes: presentar('ExamenComplementario', examenes), consultas: await consultasConVersiones(tx, id, clinico) };
    }, { isolationLevel: 'RepeatableRead' });
  }
}
