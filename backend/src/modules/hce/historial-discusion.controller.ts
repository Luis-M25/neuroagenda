import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PrismaService } from '../../common/prisma.service';
import { HcePatientGuard } from './hce-patient.guard';

@Controller('hce')
@UseGuards(JwtAuthGuard, RolesGuard, HcePatientGuard)
export class HistorialDiscusionController {
  constructor(private readonly prisma: PrismaService) {}

  /** Compartida: la leen todos los especialistas que atienden al paciente (HcePatientGuard lo exige). */
  @Get('paciente/:id/discusiones-diagnosticas')
  @Roles('ESPECIALISTA', 'ADMISION_PRINCIPAL', 'AUDITOR', 'ADMIN')
  async consultar(@Param('id') pacienteId: string) {
    const registros = await this.prisma.discusionDiagnostica.findMany({
      where: {
        consulta: { pacienteId },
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
