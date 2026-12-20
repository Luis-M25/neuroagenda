import { ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import type { Prisma } from '../../generated/prisma/client';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { actualizarCredenciales, bloquearCuenta, hashearNuevaClave } from '../auth/sesiones-cuenta';
import { NotificacionesGateway } from '../notificaciones/websocket/notificaciones.gateway';
import { transaccionAgenda } from '../citas/services/domain/cita-transaction';
import { exigirSinCitasPendientes } from '../especialistas/bloqueo-grupal-citas';
import { fechaHoyEc } from '../../common/utils/date-ec.utils';

const camposCuenta = {
  id: true, email: true, rol: true, activo: true, ultimoAcceso: true, createdAt: true, updatedAt: true,
} satisfies Prisma.UsuarioSelect;

@Injectable()
export class UsuariosService {
  private readonly logger = new Logger(UsuariosService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
    private readonly notificaciones: NotificacionesGateway,
  ) {}

  findAll() {
    return this.prisma.usuario.findMany({ select: camposCuenta, orderBy: { createdAt: 'desc' } });
  }

  async findOne(id: string) {
    const cuenta = await this.prisma.usuario.findUnique({ where: { id }, select: camposCuenta });
    if (!cuenta) throw new NotFoundException('Usuario no encontrado');
    return cuenta;
  }

  async cambiarEstado(
    id: string, activo: boolean, actorId: string, resolucion: { cancelarCitas?: boolean; motivo?: string } = {},
  ) {
    const { versionSesion, ...cuenta } = await transaccionAgenda(this.prisma, async (tx) => {
      const destino = await this.exigirCuentaGestionable(tx, id, actorId);
      if (destino.activo === activo) return { id, email: destino.email, activo, versionSesion: undefined };

      const citaIds = activo ? [] : await this.exigirSinCitas(tx, id, resolucion);
      const actualizada = await actualizarCredenciales(tx, id, { activo });
      await this.auditoria.registrar({
        usuarioId: actorId, entidad: 'Usuario', entidadId: id,
        accion: activo ? 'ACTIVAR_USUARIO' : 'DESACTIVAR_USUARIO',
        antes: { activo: destino.activo }, despues: { activo, ...(citaIds.length && { citasCanceladas: citaIds }) },
      }, tx);
      return actualizada;
    });
    if (versionSesion !== undefined) await this.desconectar(id, versionSesion);
    return cuenta;
  }

  async restablecerPassword(id: string, password: string, actorId: string) {
    const passwordHash = await hashearNuevaClave(password);
    const { versionSesion } = await this.prisma.$transaction(async (tx) => {
      await this.exigirCuentaGestionable(tx, id, actorId);
      const cuenta = await actualizarCredenciales(tx, id, { passwordHash });
      await this.auditoria.registrar({
        usuarioId: actorId, accion: 'RESTABLECER_PASSWORD', entidad: 'Usuario', entidadId: id,
      }, tx);
      return cuenta;
    });
    await this.desconectar(id, versionSesion);
    return { ok: true, message: 'Contraseña restablecida' };
  }

  /** Un especialista no puede quedarse sin acceso con citas por atender. */
  private async exigirSinCitas(
    tx: Prisma.TransactionClient, usuarioId: string, { cancelarCitas, motivo }: { cancelarCitas?: boolean; motivo?: string },
  ) {
    const especialista = await tx.especialista.findUnique({ where: { usuarioId }, select: { id: true } });
    if (!especialista) return [];
    return exigirSinCitasPendientes(tx, [especialista.id], { desde: fechaHoyEc() }, {
      cancelarCitas, motivo, campoMotivo: 'motivo', origen: 'Cuenta desactivada',
    });
  }

  private async exigirCuentaGestionable(tx: Prisma.TransactionClient, id: string, actorId: string) {
    if (id === actorId) throw new ForbiddenException('No puede administrar el acceso de su propia cuenta');
    if (!await bloquearCuenta(tx, id)) throw new NotFoundException('Usuario no encontrado');
    const destino = await tx.usuario.findUniqueOrThrow({
      where: { id },
      select: {
        email: true, activo: true, rol: true,
        roles: { where: { rol: { clave: 'ADMIN' } }, select: { rolId: true }, take: 1 },
      },
    });
    if (['ADMIN', 'ADMISION_PRINCIPAL'].includes(destino.rol) || destino.roles.length) {
      throw new ForbiddenException('No puede modificar el acceso de una cuenta principal');
    }
    return destino;
  }

  private async desconectar(id: string, versionSesion: number) {
    try {
      await this.notificaciones.desconectarSesionesAnteriores(id, versionSesion);
    } catch {
      // La revocación ya se confirmó en la base y seguirá aplicándose al autenticar.
      this.logger.warn('No se pudieron cerrar las conexiones de notificaciones de la cuenta');
    }
  }
}
