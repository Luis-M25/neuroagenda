import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PrismaService } from '../../common/prisma.service';
import { HcePatientGuard } from './hce-patient.guard';

@Controller('hce')
@UseGuards(JwtAuthGuard, RolesGuard, HcePatientGuard)
export class HistorialDiscusionController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('paciente/:id/discusiones-diagnosticas')
  @Roles('ESPECIALISTA', 'ADMISION_PRINCIPAL', 'AUDITOR', 'ADMIN')
  async consultar(@Param('id') pacienteId: string, @CurrentUser('sub') usuarioId: string, @CurrentUser('rol') rol: string) {
    const registros = await this.prisma.discusionDiagnostica.findMany({
      where: {
        consulta: { pacienteId, ...(rol === 'ESPECIALISTA' ? { especialista: { usuarioId } } : {}) },
        discusionGeneral: { not: null },
      },
      select: {
        consultaId: true,
        discusionGeneral: true,
        consulta: { select: { createdAt: true, especialista: { select: { especialidad: true } } } },
      },
      orderBy: { consulta: { createdAt: 'desc' } },
    });
    return registros.flatMap(({ consultaId, discusionGeneral, consulta }) => {
      const texto = discusionGeneral?.trim();
      return texto ? [{ consultaId, texto, fecha: consulta.createdAt, especialidad: consulta.especialista.especialidad }] : [];
    });
  }
}
