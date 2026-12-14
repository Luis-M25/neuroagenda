import { Test } from '@nestjs/testing';
import { ExecutionContext } from '@nestjs/common';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { PrismaService } from '../../../common/prisma.service';
import { AuditoriaService } from '../../auditoria/auditoria.service';
import { PacientesController } from '../../pacientes/pacientes.controller';
import { PacientesService } from '../../pacientes/pacientes.service';
import { HceController } from '../hce.controller';
import { HceConfigService } from '../hce-config.service';
import { HcePatientGuard } from '../hce-patient.guard';
import { HceService } from '../hce.service';
import { HceTemplatesService } from '../hce-templates.service';

export async function verificarHttpHistorial(prisma: PrismaService, service: HceService, paciente: string, autorizado: string, sinVinculo: string, admision: string) {
  let usuario: { sub: string; rol: string; permisos?: string[] } = { sub: autorizado, rol: 'ESPECIALISTA' };
  const module = await Test.createTestingModule({
    controllers: [HceController, PacientesController],
    providers: [
      HcePatientGuard,
      PacientesService,
      { provide: AuditoriaService, useValue: {} },
      { provide: PrismaService, useValue: prisma },
      { provide: HceService, useValue: service },
      { provide: HceConfigService, useValue: {} },
      { provide: HceTemplatesService, useValue: {} },
    ],
  }).overrideGuard(JwtAuthGuard).useValue({ canActivate: (context: ExecutionContext) => {
    context.switchToHttp().getRequest().user = usuario;
    return true;
  } }).compile();
  const app = module.createNestApplication({ logger: false });
  const especialista = await prisma.especialista.findUniqueOrThrow({ where: { usuarioId: autorizado } });
  const { id: consultaId } = await prisma.consultaHCE.create({ data: { pacienteId: paciente, especialistaId: especialista.id } });
  try {
    await app.listen(0, '127.0.0.1');
    const url = `${await app.getUrl()}/hce`;
    const base = `${url}/paciente/${paciente}`;
    const evaluacion = `${url}/consulta/${consultaId}/eval-neuroconductual`;
    const lector = await fetch(`${base}/antecedentes`);
    expect(lector.status).toBe(200);
    expect(await lector.json()).toEqual(expect.arrayContaining([expect.objectContaining({ descripcion: 'SECRETO_ANTECEDENTE' })]));
    expect((await fetch(evaluacion)).status).toBe(200);
    usuario = { sub: sinVinculo, rol: 'ESPECIALISTA' };
    expect((await fetch(`${base}/antecedentes`)).status).toBe(403);
    expect((await fetch(`${base}/historial`)).status).toBe(403);
    expect((await fetch(evaluacion)).status).toBe(403);
    const prescripcion = { medicamento: 'Ficticio', dosis: 'Prueba', frecuencia: 'Prueba' };
    const nuevaPrescripcion = () => fetch(`${url}/consulta/${consultaId}/prescripcion`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(prescripcion),
    });
    const cantidad = await prisma.prescripcion.count({ where: { consultaId } });
    expect((await nuevaPrescripcion()).status).toBe(403);
    expect(await prisma.prescripcion.count({ where: { consultaId } })).toBe(cantidad);
    usuario = { sub: autorizado, rol: 'ESPECIALISTA' };
    const guardada = await nuevaPrescripcion();
    expect(guardada.status).toBe(201);
    const { id } = await guardada.json();
    usuario = { sub: sinVinculo, rol: 'ESPECIALISTA' };
    expect((await fetch(`${url}/prescripcion/${id}`, { method: 'DELETE' })).status).toBe(403);
    usuario = { sub: autorizado, rol: 'ESPECIALISTA' };
    expect((await fetch(`${url}/prescripcion/${id}`, { method: 'DELETE' })).status).toBe(200);
    usuario = { sub: admision, rol: 'ADMISION' };
    expect((await fetch(`${base}/antecedentes`)).status).toBe(403);
    const respuesta = await fetch(`${base}/historial`);
    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toMatchObject({ antecedentes: [], datosClinicosOcultos: true });
    usuario = { sub: 'portero-ficticio', rol: 'PORTERO', permisos: ['ver_pacientes'] };
    const pacientes = `${await app.getUrl()}/pacientes`;
    const datos = await prisma.paciente.findUniqueOrThrow({
      where: { id: paciente }, select: { id: true, nombres: true, apellidos: true, numeroIdentificacion: true },
    });
    const busqueda = await fetch(`${pacientes}?q=${encodeURIComponent(datos.numeroIdentificacion)}`);
    expect(busqueda.status).toBe(200);
    expect(await busqueda.json()).toEqual([datos]);
    const exacta = await fetch(`${pacientes}/identificacion/${encodeURIComponent(datos.numeroIdentificacion)}`);
    expect(await exacta.json()).toEqual(datos);
    expect((await fetch(`${pacientes}/${paciente}`)).status).toBe(403);
    expect((await fetch(`${pacientes}/${paciente}/historial`)).status).toBe(403);
  } finally {
    await app.close();
    await prisma.prescripcion.deleteMany({ where: { consultaId } });
    await prisma.consultaHCE.delete({ where: { id: consultaId } });
  }
}
