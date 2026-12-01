import {
  Body, Controller, Get, NotFoundException, Param, Patch, Query, UseGuards,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PrismaService } from '../../common/prisma.service';
import { assertPuedeDescargarConsulta, bloquearConsultaEditable } from './hce-access.policy';
import {
  bloquesEvaluacion, camposFamiliares, LIMITE_CAMPO_EVALUACION, validarCamposEvaluacion,
} from './evaluacion-especializada.campos';

type Actor = { sub: string; rol: string };

async function leerEvaluacion(prisma: Prisma.TransactionClient, consultaId: string) {
  const consulta = await prisma.consultaHCE.findUnique({
    where: { id: consultaId },
    select: { historiaFamiliar: true, evaluacionEspecializada: true },
  });
  if (!consulta) throw new NotFoundException('Consulta no encontrada');
  const familia = Object.fromEntries(Object.entries(consulta.historiaFamiliar ?? {})
    .filter(([campo, valor]) => camposFamiliares.has(campo) && typeof valor === 'string'));
  return { ...(consulta.evaluacionEspecializada?.datos as Record<string, string> | undefined), ...familia };
}

@Controller('hce/consulta/:id/evaluacion-especializada')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ESPECIALISTA', 'ADMISION_PRINCIPAL', 'AUDITOR')
export class EvaluacionEspecializadaController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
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

  @Patch()
  @Roles('ESPECIALISTA')
  async guardar(@Param('id') id: string, @Body() body: unknown, @CurrentUser() actor: Actor) {
    const datos = validarCamposEvaluacion(body);
    await assertPuedeDescargarConsulta(this.prisma, id, actor.sub, actor.rol);
    if (!Object.keys(datos).length) return leerEvaluacion(this.prisma, id);
    return this.prisma.$transaction(async (tx) => {
      await bloquearConsultaEditable(tx, id);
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
