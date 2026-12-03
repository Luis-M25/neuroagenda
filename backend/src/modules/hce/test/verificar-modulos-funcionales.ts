import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../../../common/prisma.service';
import { ModulosFuncionalesUnificadosService } from '../modulos-funcionales-unificados.service';

export async function verificarModulosFuncionales(prisma: PrismaService, pacienteId: string, usuarioId: string) {
  const modulos = new ModulosFuncionalesUnificadosService(prisma);
  const actor = { sub: usuarioId, rol: 'ADMISION_PRINCIPAL' };
  const modulo = 'ocupacion_escolaridad';
  const original = await prisma.paciente.findUniqueOrThrow({ where: { id: pacienteId }, select: { fechaNacimiento: true } });
  const auditoriasPrevias = await prisma.auditoria.findMany({ where: { entidadId: pacienteId, accion: 'ACTUALIZAR_MODULO_HCE' }, select: { id: true } });
  const legado = await prisma.hceOcupacionEscolaridadNino.create({
    data: {
      pacienteId, ocupacionTexto: 'Juego y escolaridad registrados', ocupacionEtiquetas: ['Estudiante'],
      escolaridadEtiquetas: [], responsables: { create: { pacienteId, nombre: 'Responsable sintético' } },
    },
  });
  try {
    await prisma.paciente.update({ where: { id: pacienteId }, data: { fechaNacimiento: new Date('2020-01-01') } });
    expect(await modulos.consultar(pacienteId, modulo, actor)).toMatchObject({
      grupo: 'NINO', version: 0,
      datos: { ocupacionTexto: legado.ocupacionTexto, responsables: [{ nombre: 'Responsable sintético' }] },
    });
    await modulos.guardarOcupacion(pacienteId, { version: 0, perfilOcupacional: 'Perfil inicial' }, actor);
    await prisma.paciente.update({ where: { id: pacienteId }, data: { fechaNacimiento: new Date('1990-01-01') } });
    await modulos.guardarOcupacion(pacienteId, { version: 1, historialOcupacional: 'Historia ampliada' }, actor);
    expect(await modulos.consultar(pacienteId, modulo, actor)).toMatchObject({
      grupo: 'ADULTO', version: 2,
      datos: { perfilOcupacional: 'Perfil inicial', historialOcupacional: 'Historia ampliada', ocupacionTexto: legado.ocupacionTexto },
    });
    await expect(modulos.guardarOcupacion(pacienteId, { version: 1, perfilOcupacional: 'Edición obsoleta' }, actor))
      .rejects.toThrow(ConflictException);
    await modulos.guardarOcupacion(pacienteId, { version: 2, agregarEntrada: true, ocupacionTexto: 'Nueva ocupación' }, actor);
    await modulos.guardarOcupacion(pacienteId, { version: 3, agregarEntrada: true, escolaridadTexto: 'Nueva escolaridad' }, actor);
    expect(await modulos.consultar(pacienteId, modulo, actor)).toMatchObject({
      datos: { escolaridadTexto: 'Nueva escolaridad' },
      historial: [
        { version: 4, datos: { escolaridadTexto: 'Nueva escolaridad' } },
        { version: 3, datos: { ocupacionTexto: 'Nueva ocupación' } },
        { version: 2, datos: { perfilOcupacional: 'Perfil inicial', ocupacionTexto: legado.ocupacionTexto } },
      ],
    });
    expect(await prisma.hceModuloFuncional.count({ where: { pacienteId, modulo } })).toBe(1);
  } finally {
    await prisma.paciente.update({ where: { id: pacienteId }, data: original });
    await prisma.hceModuloFuncional.deleteMany({ where: { pacienteId, modulo } });
    await prisma.hceOcupacionEscolaridadNino.delete({ where: { id: legado.id } });
    await prisma.auditoria.deleteMany({
      where: { entidadId: pacienteId, accion: 'ACTUALIZAR_MODULO_HCE', id: { notIn: auditoriasPrevias.map(({ id }) => id) } },
    });
  }
}
