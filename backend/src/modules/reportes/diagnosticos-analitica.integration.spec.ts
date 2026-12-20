import { ExecutionContext, UnauthorizedException, ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PDFDocument } from '@cantoo/pdf-lib';
import { randomUUID } from 'node:crypto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PrismaService } from '../../common/prisma.service';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { HceService } from '../hce/hce.service';
import { DiagnosticosAnaliticaService } from './diagnosticos-analitica.service';
import { DiagnosticosPacienteService } from './diagnosticos-paciente.service';
import { ReportesController } from './reportes.controller';
import { ReportesService } from './reportes.service';

jest.setTimeout(40_000);

describe('Analítica de diagnósticos — PostgreSQL y permisos HTTP', () => {
  const tag = `test-diagnosticos-${randomUUID()}`;
  const prisma = new PrismaService();
  const rango = { fechaInicio: '2067-02-03', fechaFin: '2067-02-05', especialidad: tag };
  const auditoria = { registrar: jest.fn() };
  let app: INestApplication;
  let servicio: DiagnosticosAnaliticaService;
  let especialistaId: string;
  let usuarioId: string;
  let url: string;
  const pacientes: string[] = [];
  const consultas: string[] = [];
  const t = (dia: string) => new Date(dia);
  const inicio = '2067-02-03T05:00:00.000Z';
  const fin = '2067-02-06T04:59:59.999Z';
  const dentro = '2067-02-04T15:00:00.000Z';

  beforeAll(async () => {
    await prisma.$connect();
    await prisma.especialidad.create({ data: { nombre: tag } });
    await prisma.sede.create({ data: { nombre: tag } });
    usuarioId = (await prisma.usuario.create({ data: { email: `${tag}@test.local`, passwordHash: 'fixture', rol: 'ESPECIALISTA' } })).id;
    especialistaId = (await prisma.especialista.create({ data: {
      usuarioId, nombres: 'Prueba', apellidos: 'Especialista', tipoIdentificacion: 'CEDULA', numeroIdentificacion: tag,
      genero: 'OTRO', especialidad: tag, sede: tag, tituloProfesional: 'Prueba', emailInstitucional: `${tag}@test.local`,
      telefono: '0999999999', direccion: 'Prueba',
    } })).id;
    for (let i = 0; i < 10; i++) {
      const paciente = await prisma.paciente.create({ data: {
        nombres: i === 0 ? '=Paciente' : 'Paciente', apellidos: `Ficticio ${i}`, tipoIdentificacion: 'CEDULA',
        numeroIdentificacion: i === 0 ? `=${tag}-${i}` : `${tag}-${i}`, genero: i === 0 ? 'FEMENINO' : 'MASCULINO',
        fechaNacimiento: t(i === 0 ? '2060-02-06T00:00:00Z' : '2040-02-05T00:00:00Z'),
        estadoCivil: 'SOLTERO', telefono: '0999999999', direccion: 'Prueba', provincia: 'Prueba', canton: 'Prueba',
        zona: 'URBANA', grupoSanguineo: 'O_POSITIVO', tipoSeguro: 'NINGUNO', emergenciaNombre: 'Prueba',
        emergenciaTelefono: '0999999999', emergenciaParentesco: 'Prueba',
      } });
      pacientes.push(paciente.id);
      consultas.push((await prisma.consultaHCE.create({ data: { pacienteId: paciente.id, especialistaId, firmada: i < 2 } })).id);
    }
    const consultaRepetida = await prisma.consultaHCE.create({ data: {
      pacienteId: pacientes[0], especialistaId, firmada: false,
    } });
    consultas.push(consultaRepetida.id);
    const cod = (consultaId: string, codigo: string, fecha: string, opciones: {
      estado?: string; activo?: boolean; sistema?: string; descripcion?: string;
    } = {}) => ({ consultaId, codigo, codigoCIE10: codigo, createdAt: t(fecha), descripcion: `Prueba ${codigo}`, ...opciones });
    await prisma.diagnostico.createMany({ data: [
      cod(consultas[0], 'Z00', inicio),
      cod(consultas[0], 'Z00', dentro, { sistema: 'DSM5', estado: 'PRESUNTIVO' }),
      cod(consultaRepetida.id, 'Z00', fin),
      cod(consultas[1], 'Z00', dentro, { estado: 'PRESUNTIVO' }),
      cod(consultas[1], '315.39', dentro, { sistema: 'DSM5', descripcion: 'Trastorno fonológico' }),
      cod(consultas[1], '315.39', dentro, { sistema: 'DSM5', descripcion: 'Trastorno de la comunicación social (pragmático)' }),
      ...consultas.slice(2, 10).map((id) => cod(id, 'Z01', dentro)),
      cod(consultas[3], 'Z00', '2067-02-03T04:59:59.999Z'),
      cod(consultas[3], 'Z00', '2067-02-06T05:00:00.000Z'),
      cod(consultas[3], 'Z00', dentro, { activo: false }),
    ] });
    const hce = new HceService(prisma, {} as never, {} as never);
    servicio = new DiagnosticosAnaliticaService(prisma, hce);
    const test = await Test.createTestingModule({
      controllers: [ReportesController],
      providers: [
        { provide: DiagnosticosAnaliticaService, useValue: servicio },
        { provide: DiagnosticosPacienteService, useValue: new DiagnosticosPacienteService(prisma, hce) },
        { provide: ReportesService, useValue: {} },
        { provide: AuditoriaService, useValue: auditoria },
      ],
    }).overrideGuard(JwtAuthGuard).useValue({
      canActivate: (ctx: ExecutionContext) => {
        const req = ctx.switchToHttp().getRequest();
        const rol = req.headers.authorization;
        if (!rol) throw new UnauthorizedException();
        req.user = { sub: usuarioId, rol };
        return true;
      },
    }).compile();
    app = test.createNestApplication({ logger: false });
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
    await app.listen(0, '127.0.0.1');
    url = `${await app.getUrl()}/reportes/diagnosticos`;
  });

  afterAll(async () => {
    try {
      await app?.close();
      await prisma.diagnostico.deleteMany({ where: { consultaId: { in: consultas } } });
      await prisma.consultaHCE.deleteMany({ where: { id: { in: consultas } } });
      await prisma.paciente.deleteMany({ where: { id: { in: pacientes } } });
      if (especialistaId) await prisma.especialista.delete({ where: { id: especialistaId } });
      if (usuarioId) await prisma.usuario.delete({ where: { id: usuarioId } });
      await prisma.sede.deleteMany({ where: { nombre: tag } });
      await prisma.especialidad.deleteMany({ where: { nombre: tag } });
    } finally {
      await prisma.$disconnect();
    }
  });

  it('mantiene distintas las unidades, sistemas, variantes y fronteras de fecha', async () => {
    const resumen = await servicio.resumen(rango);
    expect(resumen.total).toEqual({ pacientes: 10, registros: 14, confirmados: 12, presuntivos: 2 });
    expect(resumen.diagnosticos.filter(({ codigo }) => codigo === 'Z00')).toEqual(expect.arrayContaining([
      expect.objectContaining({ sistema: 'CIE10', pacientes: 2, registros: 3 }),
      expect.objectContaining({ sistema: 'DSM5', pacientes: 1, registros: 1 }),
    ]));
    expect(resumen.diagnosticos.filter(({ codigo }) => codigo === '315.39')).toHaveLength(2);
    expect(resumen.tendencia.reduce((suma, { cie10, dsm5 }) => suma + cie10 + dsm5, 0)).toBe(14);
    expect(resumen.tendencia[0].cie10).toBe(1);
    expect(resumen.tendencia[2].cie10).toBe(1);
    expect(resumen.sistemas.map(({ registros }) => registros)).toEqual([11, 3]);
    expect(resumen.demografia.porEdad).toContainEqual(expect.objectContaining({ nombre: '6-11', pacientes: 1 }));
    expect(resumen.demografia.edadPromedio).toBe(24.9);
    expect(JSON.stringify(resumen)).not.toContain('Ficticio');
  });

  it('filtra todas las vistas por los diagnósticos elegidos y cuenta cada paciente una vez', async () => {
    const todos = await servicio.resumen(rango);
    const soloCie = await servicio.resumen({ ...rango, diagnosticos: JSON.stringify([['CIE10', 'Z00', '']]) });
    const ambos = await servicio.resumen({ ...rango, diagnosticos: JSON.stringify([['CIE10', 'Z00', ''], ['DSM5', 'Z00', '']]) });
    expect(soloCie.basePacientes).toBe(10);
    expect(soloCie.total).toEqual({ pacientes: 2, registros: 3, confirmados: 2, presuntivos: 1 });
    expect(soloCie.opciones).toHaveLength(todos.opciones.length);
    expect(ambos.total.registros).toBe(4);
    expect(ambos.total.pacientes).toBeGreaterThanOrEqual(2);
    expect(ambos.total.pacientes).toBeLessThanOrEqual(3);
    expect(ambos.demografia.porGenero.reduce((suma, { pacientes }) => suma + pacientes, 0)).toBe(ambos.total.pacientes);
    const registros = await servicio.listar({ ...rango, diagnosticos: JSON.stringify([['CIE10', 'Z00', '']]), page: 1, limit: 50 });
    expect(registros.total).toBe(3);
    await expect(servicio.resumen({ ...rango, diagnosticos: '[["CIE10"]]' })).rejects.toThrow('selección de diagnósticos');
  });

  it('mantiene 10 en la base al elegir un código y separa las coincidencias de los filtros generales', async () => {
    const resumen = await servicio.resumen({ ...rango, sistema: 'CIE10', codigo: 'Z00', variante: '' });
    expect(resumen.basePacientes).toBe(10);
    expect(resumen.total).toEqual({ pacientes: 2, registros: 3, confirmados: 2, presuntivos: 1 });
    expect(resumen.total.pacientes / resumen.basePacientes).toBe(0.2);
    const individual = await servicio.resumen({ ...rango, genero: 'FEMENINO' });
    expect(individual.total).toEqual({ pacientes: 1, registros: 3, confirmados: 2, presuntivos: 1 });
    const mixto = await servicio.resumen({ ...rango, genero: 'FEMENINO', firma: 'FIRMADA' });
    expect(mixto.total).toEqual({ pacientes: 1, registros: 2, confirmados: 1, presuntivos: 1 });
    const vacio = await servicio.resumen({ ...rango, grupoEtario: '60+' });
    expect(vacio.total).toEqual({ pacientes: 0, registros: 0, confirmados: 0, presuntivos: 0 });
    expect(vacio.tendencia.every(({ cie10, dsm5 }) => cie10 === 0 && dsm5 === 0)).toBe(true);
  });

  it('aplica permisos, filtros y paginación a los registros y a las exportaciones', async () => {
    const consulta = new URLSearchParams({ ...rango, sistema: 'CIE10', codigo: 'Z00', variante: '' });
    const registros = (page: number) => `${url}/pacientes?${consulta}&vista=registros&limit=1&page=${page}`;
    for (const destino of [
      registros(1), `${url}/resumen?${consulta}&modo=analitica`, `${url}/pdf?${consulta}&vista=analitica&formato=csv&contexto=registros`,
      `${url}/opciones?${consulta}&vista=buscar&q=Z00`,
    ]) {
      expect((await fetch(destino)).status).toBe(401);
      expect((await fetch(destino, { headers: { authorization: 'ADMISION' } })).status).toBe(403);
      expect((await fetch(destino, { headers: { authorization: 'ESPECIALISTA' } })).status).toBe(403);
    }
    const headers = { authorization: 'AUDITOR' };
    const primero = await (await fetch(registros(1), { headers })).json();
    const segundo = await (await fetch(registros(2), { headers })).json();
    expect(primero.total).toBe(3);
    expect(segundo.total).toBe(3);
    expect(primero.items[0].id).not.toBe(segundo.items[0].id);
    const paciente = await (await fetch(`${url}/pacientes?${consulta}&modo=analitica`, { headers })).json();
    expect(paciente).toMatchObject({ total: 2, totalPeriodo: 10, porcentaje: 20 });
    const csv = await fetch(`${url}/pdf?${consulta}&vista=analitica&formato=csv&contexto=registros`, { headers });
    expect(csv.status).toBe(200);
    const texto = await csv.text();
    expect(texto.trim().split('\r\n')).toHaveLength(4);
    expect(texto).not.toMatch(/Z01|DSM-5/);
    expect(texto).toContain(`"'=${tag}-0"`);
    const pdf = await fetch(`${url}/pdf?${consulta}&vista=analitica`, { headers });
    expect(pdf.status).toBe(200);
    expect((await PDFDocument.load(await pdf.arrayBuffer())).getPageCount()).toBeGreaterThan(0);
    expect(auditoria.registrar).toHaveBeenCalledWith(expect.objectContaining({ accion: 'EXPORTAR_ANALITICA_DIAGNOSTICOS' }));
  });

  it('busca por código y nombre sin perder las variantes reales del catálogo', async () => {
    const comunes = { fechaInicio: rango.fechaInicio, fechaFin: rango.fechaFin, vista: 'buscar' } as const;
    const porCodigo = await servicio.opciones({ ...comunes, q: '315.39', sistemaFiltro: 'DSM5' });
    expect(porCodigo).toHaveLength(2);
    const porNombre = await servicio.opciones({ ...comunes, q: 'comunicacion social', sistemaFiltro: 'DSM5' });
    expect(porNombre).toEqual([expect.objectContaining({ codigo: '315.39', sistema: 'DSM5' })]);
  });
});
