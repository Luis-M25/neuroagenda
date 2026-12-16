import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PDFDocument } from '@cantoo/pdf-lib';
import type { PrismaService } from '../../../common/prisma.service';
import { ExamenesResultadosService } from '../examenes-resultados.service';
import { HceTrazabilidadController } from '../hce-trazabilidad.controller';

export async function verificarExamenTrazabilidad(
  prisma: PrismaService, consultaId: string, pacienteId: string, especialistaId: string,
) {
  const deposito = await mkdtemp(join(tmpdir(), 'neuroagenda-examen-test-'));
  const anterior = process.env.HCE_EXAMENES_BUCKET_DIR;
  process.env.HCE_EXAMENES_BUCKET_DIR = deposito;
  const resultados = new ExamenesResultadosService(prisma);
  if (anterior === undefined) delete process.env.HCE_EXAMENES_BUCKET_DIR;
  else process.env.HCE_EXAMENES_BUCKET_DIR = anterior;

  const datos = { id: randomUUID(), nombre: 'Hemograma ficticio', resultado: 'Resultado sintético' };
  try {
    const documento = await PDFDocument.create();
    documento.addPage();
    const buffer = Buffer.from(await documento.save());
    const archivo = { originalname: 'resultado.pdf', mimetype: 'application/pdf', buffer };
    const guardar = () => resultados.guardar(consultaId, especialistaId, datos, archivo);
    const registros = await Promise.all([guardar(), guardar()]);
    expect(registros.map(({ id }) => id)).toEqual([datos.id, datos.id]);
    expect(await prisma.auditoria.count({ where: { entidadId: datos.id, accion: 'REGISTRAR_EXAMEN' } })).toBe(1);
    await expect(resultados.descargar(consultaId, datos.id, especialistaId, 'ESPECIALISTA')).resolves.toEqual(buffer);

    const consulta = new HceTrazabilidadController(prisma);
    const admin = await consulta.consultar(pacienteId, 'ADMIN');
    expect(admin.examenes).toContainEqual(expect.objectContaining({
      id: datos.id, nombre: datos.nombre, resultado: datos.resultado,
      registro: expect.objectContaining({ autor: 'Test vinculado' }), actualizacion: null,
    }));
    const admision = await consulta.consultar(pacienteId, 'ADMISION');
    const fila = admision.examenes.find(({ id }) => id === datos.id);
    expect(fila).toMatchObject({ registro: { autor: 'Test vinculado' } });
    expect(fila).not.toHaveProperty('resultado');
    expect(fila).not.toHaveProperty('nombre');
  } finally {
    await prisma.auditoria.deleteMany({ where: { entidad: 'ExamenComplementario', entidadId: datos.id } });
    await prisma.examenComplementario.deleteMany({ where: { id: datos.id } });
    await rm(deposito, { recursive: true, force: true });
  }
}
