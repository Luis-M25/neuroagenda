import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { PDFDocument } from '@cantoo/pdf-lib';
import { ReportesService } from './reportes.service';

describe('ReportesService', () => {
  const prisma: any = {
    cita: {
      count: jest.fn(),
      findMany: jest.fn(),
    },
    consultaHCE: {
      count: jest.fn(),
      findMany: jest.fn(),
    },
    paciente: {
      count: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
    especialista: {
      count: jest.fn(),
    },
  };
  const hceService: any = {
    ensureConsultaPdfPath: jest.fn(),
  };
  let service: ReportesService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ReportesService(prisma, hceService);
  });

  it('aplica ambos límites inclusivos al dashboard y calcula sus indicadores', async () => {
    prisma.cita.findMany.mockResolvedValue([
      { fecha: new Date('2026-01-10T05:00:00Z'), estado: 'ATENDIDA', especialistaId: 'esp-1', pacienteId: 'pac-1' },
      { fecha: new Date('2026-01-12T05:00:00Z'), estado: 'CONFIRMADA', especialistaId: 'esp-1', pacienteId: 'pac-2' },
    ]);
    prisma.especialista.count.mockResolvedValue(4);
    prisma.paciente.count.mockResolvedValue(20);

    const dashboard = await service.getDashboard('2026-01-10', '2026-01-12');

    expect(prisma.cita.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        fecha: { gte: new Date('2026-01-10T05:00:00Z'), lt: new Date('2026-01-13T05:00:00Z') },
        NOT: { estado: 'CANCELADA', slotLiberado: true },
      },
    }));
    expect(dashboard).toMatchObject({ total: 2, atendidas: 1, especialistasConCitas: 1, pacientesConCitas: 2 });
    await expect(service.getDashboard('2026-01-12', '2026-01-10')).rejects.toThrow(/fechaFin/);
  });

  it('agrupa las asistencias por paciente en una sola fila por persona', async () => {
    prisma.cita.findMany.mockResolvedValue([
      {
        id: 'cita-1',
        fecha: new Date('2026-01-10T05:00:00.000Z'),
        horaInicio: '08:00',
        horaFin: '09:00',
        estado: 'ATENDIDA',
        especialidad: 'Neurología',
        lugar: 'Consultorio 1',
        paciente: {
          id: 'pac-1',
          nombres: 'Ana',
          apellidos: 'Pérez',
          numeroIdentificacion: '0101',
        },
        especialista: {
          id: 'esp-1',
          nombres: 'María',
          apellidos: 'López',
          especialidad: 'Neurología',
        },
      },
      {
        id: 'cita-2',
        fecha: new Date('2026-01-12T05:00:00.000Z'),
        horaInicio: '09:00',
        horaFin: '10:00',
        estado: 'NO_ASISTIO',
        especialidad: 'Terapia Ocupacional',
        lugar: 'Consultorio 2',
        paciente: {
          id: 'pac-1',
          nombres: 'Ana',
          apellidos: 'Pérez',
          numeroIdentificacion: '0101',
        },
        especialista: {
          id: 'esp-2',
          nombres: 'Luis',
          apellidos: 'Mora',
          especialidad: 'Terapia Ocupacional',
        },
      },
    ]);

    const result = await service.getAsistencias({
      page: 1,
      limit: 50,
    });

    expect(result.total).toBe(1);
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({
      id: 'pac-1',
      totalCitas: 2,
      atendidas: 1,
      noAsistieron: 1,
    });
    expect(prisma.cita.findMany).toHaveBeenCalledWith(expect.objectContaining({
      orderBy: [{ fecha: 'asc' }, { horaInicio: 'asc' }],
    }));
  });

  it('agrupa el registro de HC por paciente sin exponer contenido clínico', async () => {
    prisma.consultaHCE.findMany.mockResolvedValue([
      {
        id: 'hc-1',
        numeroConsulta: 1,
        createdAt: new Date('2026-02-01T15:00:00.000Z'),
        firmada: true,
        firmadaEn: new Date('2026-02-01T16:00:00.000Z'),
        archivoPdfUrl: '/uploads/hce/hc-1.pdf',
        paciente: {
          id: 'pac-1',
          nombres: 'Ana',
          apellidos: 'Pérez',
          numeroIdentificacion: '0101',
        },
        especialista: {
          id: 'esp-1',
          nombres: 'María',
          apellidos: 'López',
          especialidad: 'Neurología',
        },
        cita: {
          fecha: new Date('2026-02-01T05:00:00.000Z'),
          horaInicio: '10:00',
        },
      },
      {
        id: 'hc-2',
        numeroConsulta: 1,
        createdAt: new Date('2026-02-05T15:00:00.000Z'),
        firmada: false,
        firmadaEn: null,
        archivoPdfUrl: null,
        paciente: {
          id: 'pac-1',
          nombres: 'Ana',
          apellidos: 'Pérez',
          numeroIdentificacion: '0101',
        },
        especialista: {
          id: 'esp-2',
          nombres: 'Luis',
          apellidos: 'Mora',
          especialidad: 'Terapia Ocupacional',
        },
        cita: {
          fecha: new Date('2026-02-05T05:00:00.000Z'),
          horaInicio: '11:00',
        },
      },
    ]);

    const result = await service.getRegistroHistoriasClinicas({ page: 1, limit: 50 });

    expect(result.total).toBe(1);
    expect(result.items[0]).toMatchObject({
      id: 'pac-1',
      totalHc: 2,
      firmadas: 1,
      pendientes: 1,
    });
    expect(result.items[0]).not.toHaveProperty('motivoConsulta');
    expect(result.items[0]).not.toHaveProperty('evoluciones');
  });

  it('prepara solo HC firmadas y numera los PDF de antigua a reciente', async () => {
    prisma.paciente.findUnique.mockResolvedValue({
      id: 'pac-1',
      nombres: 'Ana',
      apellidos: 'Pérez',
      numeroIdentificacion: '0101',
      consultasHCE: [
        {
          id: 'hc-reciente',
          numeroConsulta: 2,
          createdAt: new Date('2026-03-10T15:00:00.000Z'),
          firmada: true,
          archivoPdfUrl: '/uploads/hce/hc-reciente.pdf',
          cita: { fecha: new Date('2026-03-10T05:00:00.000Z'), horaInicio: '09:00' },
          especialista: { especialidad: 'Optometría', nombres: 'Eva', apellidos: 'Díaz' },
        },
        {
          id: 'hc-pendiente',
          numeroConsulta: 3,
          createdAt: new Date('2026-04-10T15:00:00.000Z'),
          firmada: false,
          archivoPdfUrl: null,
          cita: { fecha: new Date('2026-04-10T05:00:00.000Z'), horaInicio: '09:00' },
          especialista: { especialidad: 'Neurología', nombres: 'Eva', apellidos: 'Díaz' },
        },
        {
          id: 'hc-antigua',
          numeroConsulta: 1,
          createdAt: new Date('2026-01-10T15:00:00.000Z'),
          firmada: true,
          archivoPdfUrl: '/uploads/hce/hc-antigua.pdf',
          cita: { fecha: new Date('2026-01-10T05:00:00.000Z'), horaInicio: '08:00' },
          especialista: { especialidad: 'Neurología', nombres: 'Eva', apellidos: 'Díaz' },
        },
      ],
    });
    hceService.ensureConsultaPdfPath.mockImplementation(
      async (id: string) => `/uploads/hce/${id}.pdf`,
    );

    const result = await service.prepararZipHcPaciente('pac-1');

    expect(result.incluidas).toBe(2);
    expect(result.pendientes).toBe(1);
    expect(result.files.map((file) => file.consultaId)).toEqual(['hc-antigua', 'hc-reciente']);
    expect(result.files[0].name).toBe('001_2026-01-10_Neurologia_HC-001.pdf');
    expect(result.files[1].name).toBe('002_2026-03-10_Optometria_HC-002.pdf');
  });

  it('genera PDF de asistencias, PDF de registro HC y PDF unificado cronológico', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reportes-pdf-'));
    try {
      const makePdf = async (name: string) => {
        const doc = await PDFDocument.create();
        doc.addPage();
        const filePath = path.join(dir, name);
        fs.writeFileSync(filePath, await doc.save());
        return filePath;
      };
      const pdf1 = await makePdf('hc1.pdf');
      const pdf2 = await makePdf('hc2.pdf');

      prisma.paciente.findUnique.mockResolvedValue({
        id: 'pac-1',
        nombres: 'Ana',
        apellidos: 'Pérez',
        numeroIdentificacion: '0101',
        consultasHCE: [
          {
            id: 'hc-1',
            numeroConsulta: 1,
            createdAt: new Date('2026-01-10T15:00:00.000Z'),
            firmada: true,
            archivoPdfUrl: pdf1,
            cita: { fecha: new Date('2026-01-10T05:00:00.000Z'), horaInicio: '08:00' },
            especialista: { especialidad: 'Medicina General', nombres: 'Eva', apellidos: 'Díaz' },
          },
          {
            id: 'hc-2',
            numeroConsulta: 1,
            createdAt: new Date('2026-02-10T15:00:00.000Z'),
            firmada: true,
            archivoPdfUrl: pdf2,
            cita: { fecha: new Date('2026-02-10T05:00:00.000Z'), horaInicio: '09:00' },
            especialista: { especialidad: 'Terapia Ocupacional', nombres: 'Luis', apellidos: 'Mora' },
          },
        ],
      });
      prisma.cita.findMany.mockResolvedValue([
        {
          id: 'cita-1',
          fecha: new Date('2026-01-10T05:00:00.000Z'),
          horaInicio: '08:00',
          horaFin: '09:00',
          estado: 'ATENDIDA',
          especialidad: 'Medicina General',
          lugar: 'Consultorio 1',
          paciente: { id: 'pac-1', nombres: 'Ana', apellidos: 'Pérez', numeroIdentificacion: '0101' },
          especialista: { id: 'esp-1', nombres: 'Eva', apellidos: 'Díaz', especialidad: 'Medicina General' },
        },
      ]);
      prisma.consultaHCE.findMany.mockResolvedValue([
        {
          id: 'hc-1',
          numeroConsulta: 1,
          createdAt: new Date('2026-01-10T15:00:00.000Z'),
          firmada: true,
          firmadaEn: new Date('2026-01-10T16:00:00.000Z'),
          archivoPdfUrl: pdf1,
          paciente: { id: 'pac-1', nombres: 'Ana', apellidos: 'Pérez', numeroIdentificacion: '0101' },
          especialista: { id: 'esp-1', nombres: 'Eva', apellidos: 'Díaz', especialidad: 'Medicina General' },
          cita: { fecha: new Date('2026-01-10T05:00:00.000Z'), horaInicio: '08:00' },
        },
      ]);
      hceService.ensureConsultaPdfPath.mockImplementation(async (id: string) => (id === 'hc-1' ? pdf1 : pdf2));

      const asistenciasPdf = await service.generarPdfAsistenciasPaciente('pac-1');
      expect(asistenciasPdf.buffer.subarray(0, 5).toString()).toBe('%PDF-');

      const registroPdf = await service.generarPdfRegistroHcPaciente('pac-1');
      expect(registroPdf.buffer.subarray(0, 5).toString()).toBe('%PDF-');

      const unificado = await service.generarPdfUnificadoHcPaciente('pac-1');
      expect(unificado.incluidas).toBe(2);
      const mergedDoc = await PDFDocument.load(new Uint8Array(unificado.buffer));
      expect(mergedDoc.getPageCount()).toBe(2);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
