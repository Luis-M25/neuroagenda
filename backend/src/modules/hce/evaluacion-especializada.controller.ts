import {
  Body, ConflictException, Controller, Get, NotFoundException, Param, Patch, Query, UseGuards,
} from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PrismaService } from '../../common/prisma.service';
import { assertPuedeDescargarConsulta, assertPuedeVerPaciente, bloquearConsultaEditable } from './hce-access.policy';
import {
  bloquesEvaluacion, camposFamiliares, LIMITE_CAMPO_EVALUACION, validarCamposEvaluacion,
} from './evaluacion-especializada.campos';

type Actor = { sub: string; rol: string };
const camposRegistrables = new Set(bloquesEvaluacion.flatMap(({ campos }) => Object.keys(campos)));

function datosEvaluacion(consulta: { historiaFamiliar: object | null; evaluacionEspecializada: { datos: unknown } | null }) {
  const familia = Object.fromEntries(Object.entries(consulta.historiaFamiliar ?? {})
    .filter(([campo, valor]) => camposFamiliares.has(campo) && typeof valor === 'string'));
  return { ...(consulta.evaluacionEspecializada?.datos as Record<string, string> | undefined), ...familia };
}

async function leerEvaluacion(prisma: Prisma.TransactionClient, consultaId: string) {
  const consulta = await prisma.consultaHCE.findUnique({
    where: { id: consultaId },
    select: { historiaFamiliar: true, evaluacionEspecializada: true },
  });
  if (!consulta) throw new NotFoundException('Consulta no encontrada');
  return datosEvaluacion(consulta);
}

@Controller('hce')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ESPECIALISTA', 'ADMISION_PRINCIPAL', 'AUDITOR')
export class EvaluacionEspecializadaController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('consulta/:id/evaluacion-especializada')
  async consultar(@Param('id') id: string, @CurrentUser() actor: Actor, @Query('modulo') modulo?: string) {
    await assertPuedeDescargarConsulta(this.prisma, id, actor.sub, actor.rol);
    const bloques = modulo ? bloquesEvaluacion.filter((bloque) => bloque.modulo === modulo) : bloquesEvaluacion;
    if (!bloques.length) throw new NotFoundException('Módulo de evaluación no encontrado');
    const datos = await leerEvaluacion(this.prisma, id);
    const campos = new Set(bloques.flatMap((bloque) => Object.keys(bloque.campos)));
    return {
      limite: LIMITE_CAMPO_EVALUACION,
      bloques,
      datos: Object.fromEntries(Object.entries(datos).filter(([campo]) => campos.has(campo))),
    };
  }

  @Get('paciente/:id/antecedentes-visualizacion')
  @Roles('ESPECIALISTA', 'ADMISION_PRINCIPAL', 'AUDITOR')
  async visualizar(@Param('id') pacienteId: string, @CurrentUser() actor: Actor) {
    await assertPuedeVerPaciente(this.prisma, pacienteId, actor.sub, actor.rol);
    const [anteriores, consultas] = await Promise.all([
      this.prisma.antecedente.findMany({
        where: { pacienteId, activo: true },
        orderBy: [{ ambito: 'asc' }, { categoria: 'asc' }, { createdAt: 'desc' }],
        select: { id: true, ambito: true, tipo: true, categoria: true, descripcion: true, parentesco: true, observacion: true, fecha: true, registradoPorId: true },
      }),
      this.prisma.consultaHCE.findMany({
        where: { pacienteId, firmada: true, OR: [{ evaluacionEspecializada: { isNot: null } }, { historiaFamiliar: { isNot: null } }] },
        orderBy: [{ firmadaEn: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }],
        select: {
          id: true, firmadaEn: true, createdAt: true, historiaFamiliar: true, evaluacionEspecializada: true,
          cita: { select: { especialidad: true } }, especialista: { select: { especialidad: true } },
        },
      }),
    ]);
    const autores = Array.from(new Set(anteriores.flatMap(({ registradoPorId }) => registradoPorId ? [registradoPorId] : [])));
    const especialistas = autores.length ? await this.prisma.especialista.findMany({
      where: { usuarioId: { in: autores } }, select: { usuarioId: true, especialidad: true },
    }) : [];
    const especialidadPorAutor = new Map(especialistas.map(({ usuarioId, especialidad }) => [usuarioId, especialidad]));
    return {
      anteriores: anteriores.map(({ registradoPorId, ...registro }) => ({
        ...registro, especialidad: registradoPorId ? especialidadPorAutor.get(registradoPorId) ?? null : null,
      })),
      bloques: bloquesEvaluacion,
      firmados: consultas.flatMap((consulta) => {
        const datos = Object.fromEntries(Object.entries(datosEvaluacion(consulta))
          .filter(([clave, valor]) => camposRegistrables.has(clave) && typeof valor === 'string' && valor.trim()));
        return Object.keys(datos).length ? [{
          id: consulta.id, fecha: consulta.firmadaEn ?? consulta.createdAt,
          especialidad: consulta.cita?.especialidad ?? consulta.especialista.especialidad,
          datos,
        }] : [];
      }),
    };
  }

  @Patch('consulta/:id/evaluacion-especializada')
  @Roles('ESPECIALISTA')
  async guardar(@Param('id') id: string, @Body() body: unknown, @CurrentUser() actor: Actor) {
    const datos = validarCamposEvaluacion(body);
    await assertPuedeDescargarConsulta(this.prisma, id, actor.sub, actor.rol);
    if (!Object.keys(datos).length) return leerEvaluacion(this.prisma, id);
    return this.prisma.$transaction(async (tx) => {
      await bloquearConsultaEditable(tx, id);
      const consulta = await tx.consultaHCE.findUnique({ where: { id }, select: { cita: { select: { estado: true } } } });
      if (consulta?.cita && ['ATENDIDA', 'CANCELADA', 'NO_ASISTIO'].includes(consulta.cita.estado)) {
        throw new ConflictException('La atención está cerrada y no se pueden editar los antecedentes');
      }
      const familia = Object.fromEntries(Object.entries(datos).filter(([clave]) => camposFamiliares.has(clave)));
      const evaluacion = Object.fromEntries(Object.entries(datos).filter(([clave]) => !camposFamiliares.has(clave)));
      if (Object.keys(familia).length) {
        await tx.historiaFamiliar.upsert({
          where: { consultaId: id }, create: { consultaId: id, ...familia }, update: familia,
        });
      }
      if (Object.keys(evaluacion).length) {
        const anterior = await tx.evaluacionEspecializada.findUnique({ where: { consultaId: id } });
        const combinado = { ...(anterior?.datos as Record<string, string> | undefined), ...evaluacion };
        await tx.evaluacionEspecializada.upsert({
          where: { consultaId: id }, create: { consultaId: id, datos: combinado }, update: { datos: combinado },
        });
      }
      return leerEvaluacion(tx, id);
    });
  }
}
