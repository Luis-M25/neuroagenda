import { BadRequestException, NotFoundException } from '@nestjs/common';
import * as fs from 'fs';
import { PedidosOrdenesService, ArchivoResultado } from './pedidos-ordenes.service';

jest.mock('fs', () => ({
  ...jest.requireActual('fs'),
  promises: {
    mkdir: jest.fn(),
    open: jest.fn().mockResolvedValue({ writeFile: jest.fn(), sync: jest.fn(), close: jest.fn() }),
  },
  existsSync: jest.fn(() => true),
}));

describe('PedidosOrdenesService', () => {
  const pedido = {
    id: 'pedido-1',
    consultaId: 'consulta-1',
    tipo: 'LABORATORIO',
    descripcion: 'Hemograma completo',
    urgente: false,
    estado: 'PENDIENTE',
    resultadoUrl: null,
    createdAt: new Date('2026-11-30T10:00:00Z'),
    consulta: {
      id: 'consulta-1',
      createdAt: new Date('2026-11-30T09:00:00Z'),
      estado: 'EN_CURSO',
      firmada: false,
      paciente: { id: 'pac-1', nombres: 'María', apellidos: 'Cedeño' },
      especialista: { id: 'esp-1', nombres: 'Paola', apellidos: 'Villacís' },
      cita: { fecha: new Date('2026-11-30T09:00:00Z'), horaInicio: '09:00' },
    },
  };

  const archivo: ArchivoResultado = {
    originalname: 'hemograma.pdf',
    mimetype: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4'),
  };

  let prisma: any;
  let auditoria: any;
  let service: PedidosOrdenesService;

  beforeEach(() => {
    prisma = {
      pedidoExamen: {
        findUnique: jest.fn().mockResolvedValue(pedido),
        update: jest.fn().mockImplementation(({ data }) => Promise.resolve({ ...pedido, ...data })),
      },
      $transaction: jest.fn((operacion) => operacion(prisma)),
      $executeRaw: jest.fn().mockResolvedValue(1),
    };
    auditoria = { registrar: jest.fn().mockResolvedValue(undefined) };
    service = new PedidosOrdenesService(prisma, auditoria);
    jest.clearAllMocks();
    (fs.existsSync as jest.Mock).mockReturnValue(true);
  });

  it('avisa cuando el pedido no existe', async () => {
    prisma.pedidoExamen.findUnique.mockResolvedValue(null);
    await expect(service.actualizarResultado('x', { estado: 'REALIZADO' })).rejects.toThrow(
      NotFoundException,
    );
  });

  it('subirResultado guarda el archivo, marca REALIZADO y deja auditoría', async () => {
    const resultado = await service.subirResultado('pedido-1', archivo, 'user-1');

    expect(resultado.estado).toBe('REALIZADO');
    expect(resultado.resultadoUrl).toMatch(/^\/uploads\/pedidos\/[\w-]+\.pdf$/);
    expect(prisma.pedidoExamen.update).toHaveBeenCalledWith({
      where: { id: 'pedido-1' },
      data: { resultadoUrl: expect.any(String), estado: 'REALIZADO' },
    });
    expect(auditoria.registrar).toHaveBeenCalledWith(
      expect.objectContaining({
        accion: 'SUBIR_RESULTADO_PEDIDO',
        entidad: 'PedidoExamen',
        entidadId: 'pedido-1',
        usuarioId: 'user-1',
      }), prisma,
    );
  });

  it('subirResultado rechaza un tipo de archivo no permitido', async () => {
    await expect(
      service.subirResultado('pedido-1', { ...archivo, mimetype: 'text/html' }, 'user-1'),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.pedidoExamen.update).not.toHaveBeenCalled();
  });

  it('actualizarResultado valida la ruta del resultado', async () => {
    await expect(
      service.actualizarResultado('pedido-1', { resultadoUrl: '../../secreto.pdf' }, 'user-1'),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.pedidoExamen.update).not.toHaveBeenCalled();
  });

  it('actualizarResultado cambia el estado del pedido', async () => {
    const resultado = await service.actualizarResultado(
      'pedido-1',
      { estado: 'ANULADO' },
      'user-1',
    );
    expect(resultado.estado).toBe('ANULADO');
    expect(auditoria.registrar).toHaveBeenCalled();
  });

  it('rutaResultado exige que exista un resultado adjunto', async () => {
    await expect(service.rutaResultado('pedido-1', 'user-1', 'ADMIN')).rejects.toThrow(
      NotFoundException,
    );
  });
});
