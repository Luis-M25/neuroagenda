import { Test } from '@nestjs/testing';
import { ExecutionContext } from '@nestjs/common';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { PrismaService } from '../../../common/prisma.service';
import { HceController } from '../hce.controller';
import { HceConfigService } from '../hce-config.service';
import { HcePatientGuard } from '../hce-patient.guard';
import { HceService } from '../hce.service';
import { HceTemplatesService } from '../hce-templates.service';

export async function verificarHttpHistorial(prisma: PrismaService, service: HceService, paciente: string, autorizado: string, sinVinculo: string, admision: string) {
  let usuario = { sub: autorizado, rol: 'ESPECIALISTA' };
  const module = await Test.createTestingModule({
    controllers: [HceController],
    providers: [
      HcePatientGuard,
      { provide: PrismaService, useValue: prisma },
      { provide: HceService, useValue: service },
      { provide: HceConfigService, useValue: {} },
      { provide: HceTemplatesService, useValue: {} },
    ],
  }).overrideGuard(JwtAuthGuard).useValue({ canActivate: (context: ExecutionContext) => {
    context.switchToHttp().getRequest().user = usuario;
    return true;
  } }).overrideGuard(RolesGuard).useValue({ canActivate: () => true }).compile();
  const app = module.createNestApplication({ logger: false });
  try {
    await app.listen(0, '127.0.0.1');
    const base = `${await app.getUrl()}/hce/paciente/${paciente}`;
    const lector = await fetch(`${base}/antecedentes`);
    expect(lector.status).toBe(200);
    expect(await lector.json()).toEqual(expect.arrayContaining([expect.objectContaining({ descripcion: 'SECRETO_ANTECEDENTE' })]));
    usuario = { sub: sinVinculo, rol: 'ESPECIALISTA' };
    expect((await fetch(`${base}/antecedentes`)).status).toBe(403);
    expect((await fetch(`${base}/historial`)).status).toBe(403);
    usuario = { sub: admision, rol: 'ADMISION' };
    expect((await fetch(`${base}/antecedentes`)).status).toBe(403);
    const respuesta = await fetch(`${base}/historial`);
    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toMatchObject({ antecedentes: [], datosClinicosOcultos: true });
  } finally {
    await app.close();
  }
}
