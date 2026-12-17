import { Injectable, NotFoundException, ForbiddenException, ConflictException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../common/prisma.service';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { CreateAdminDto, UpdateAdminDto } from './dto/create-admin.dto';
import { asignarRol } from '../permisos/asignar-rol';
import { accesoDe, exigirAsignarRoles, exigirCuentaModificable, rolesDeCuenta, type Actor } from './acceso-cuenta';
import { conflictoDeDocumento, validarDocumentoAdmin } from './documento-admin';
import { datosDeFicha } from './ficha-admin';

@Injectable()
export class AdminsService {
  constructor(
    private prisma: PrismaService,
    private auditoriaService: AuditoriaService,
  ) {}

  async create(dto: CreateAdminDto, actor: Actor) {
    const rolAcceso = dto.rolAcceso ?? 'ADMISION';
    if (rolAcceso !== 'ADMISION') exigirAsignarRoles(actor);

    const existingEmail = await this.prisma.usuario.findUnique({ where: { email: dto.email } });
    if (existingEmail) {
      throw new ConflictException('El email ya esta registrado');
    }

    const numeroIdentificacion = await validarDocumentoAdmin(this.prisma, dto.tipoIdentificacion, dto.numeroIdentificacion);
    const passwordHash = await bcrypt.hash(dto.password, 10);

    const user = await this.prisma.usuario.create({
      data: {
        email: dto.email,
        passwordHash,
        rol: 'ADMISION',
        roles: asignarRol(rolAcceso),
        creadoPorId: actor.sub,
        administracion: {
          create: {
            nombres: dto.nombres,
            apellidos: dto.apellidos,
            tipoIdentificacion: dto.tipoIdentificacion,
            numeroIdentificacion,
            telefono: dto.telefono,
            direccion: dto.direccion || '',
            fotoUrl: dto.fotoUrl,
          },
        },
      },
      include: {
        administracion: true,
      },
    }).catch(conflictoDeDocumento);

    await this.auditoriaService.registrar({
      usuarioId: actor.sub,
      accion: 'CREAR_ADMIN',
      entidad: 'Administracion',
      entidadId: user.id,
      detalle: { email: dto.email, nombres: dto.nombres, apellidos: dto.apellidos, rolAcceso },
    });

    const { passwordHash: _, ...result } = user;
    return { ...result, acceso: rolAcceso };
  }

  async findAll() {
    const users = await this.prisma.usuario.findMany({
      where: { rol: { in: ['ADMISION_PRINCIPAL', 'ADMISION'] } },
      include: {
        administracion: true,
        creadoPor: { select: { email: true } },
        roles: rolesDeCuenta,
      },
    });

    return users.map(({ passwordHash, roles, ...u }) => ({ ...u, acceso: accesoDe({ rol: u.rol, roles }) }));
  }

  async findAllAuditores() {
    const users = await this.prisma.usuario.findMany({
      where: { rol: 'AUDITOR' },
      include: {
        creadoPor: { select: { email: true } },
      },
    });
    return users.map(({ passwordHash, ...u }) => u);
  }

  async createAuditor(dto: { nombres: string; apellidos: string; email: string; password: string; numeroIdentificacion: string }, creadoPorId: string) {
    const existing = await this.prisma.usuario.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('El email ya esta registrado');

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const user = await this.prisma.usuario.create({
      data: {
        email: dto.email,
        passwordHash,
        rol: 'AUDITOR',
        roles: asignarRol('AUDITOR'),
        nombres: dto.nombres,
        apellidos: dto.apellidos,
        numeroIdentificacion: dto.numeroIdentificacion,
        creadoPorId,
      },
    });

    await this.auditoriaService.registrar({
      usuarioId: creadoPorId,
      accion: 'CREAR_AUDITOR',
      entidad: 'Usuario',
      entidadId: user.id,
      detalle: { email: dto.email, nombres: dto.nombres, apellidos: dto.apellidos },
    });

    const { passwordHash: _, ...result } = user;
    return result;
  }

  async removeAuditor(id: string, requesterId: string) {
    const user = await this.prisma.usuario.findUnique({ where: { id } });
    if (!user || user.rol !== 'AUDITOR') throw new NotFoundException('Auditor no encontrado');

    await this.prisma.usuario.delete({ where: { id } });

    await this.auditoriaService.registrar({
      usuarioId: requesterId,
      accion: 'ELIMINAR_AUDITOR',
      entidad: 'Usuario',
      entidadId: id,
      detalle: { email: user.email },
    });

    return { message: 'Auditor eliminado' };
  }

  async findAllPorteros() {
    const users = await this.prisma.usuario.findMany({
      where: { rol: 'PORTERO' },
      include: {
        creadoPor: { select: { email: true } },
      },
    });

    return users.map(({ passwordHash, ...u }) => u);
  }

  async createPortero(dto: { nombres: string; apellidos: string; email: string; password: string; numeroIdentificacion: string }, creadoPorId: string) {
    const existing = await this.prisma.usuario.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('El email ya esta registrado');

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const user = await this.prisma.usuario.create({
      data: {
        email: dto.email,
        passwordHash,
        rol: 'PORTERO',
        roles: asignarRol('PORTERO'),
        nombres: dto.nombres,
        apellidos: dto.apellidos,
        numeroIdentificacion: dto.numeroIdentificacion,
        creadoPorId,
      },
    });

    await this.auditoriaService.registrar({
      usuarioId: creadoPorId,
      accion: 'CREAR_PORTERO',
      entidad: 'Usuario',
      entidadId: user.id,
      detalle: { email: dto.email, nombres: dto.nombres, apellidos: dto.apellidos },
    });

    const { passwordHash: _, ...result } = user;
    return result;
  }

  async removePortero(id: string, requesterId: string) {
    const user = await this.prisma.usuario.findUnique({ where: { id } });
    if (!user || user.rol !== 'PORTERO') throw new NotFoundException('Portero no encontrado');

    await this.prisma.usuario.delete({ where: { id } });

    await this.auditoriaService.registrar({
      usuarioId: requesterId,
      accion: 'ELIMINAR_PORTERO',
      entidad: 'Usuario',
      entidadId: id,
      detalle: { email: user.email },
    });

    return { message: 'Portero eliminado' };
  }

  async findAllEnfermeros() {
    const users = await this.prisma.usuario.findMany({
      where: { rol: 'ENFERMERO' },
      include: {
        creadoPor: { select: { email: true } },
      },
    });
    return users.map(({ passwordHash, ...u }) => u);
  }

  async createEnfermero(dto: { nombres: string; apellidos: string; email: string; password: string; numeroIdentificacion: string }, creadoPorId: string) {
    const existing = await this.prisma.usuario.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('El email ya esta registrado');

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const user = await this.prisma.usuario.create({
      data: {
        email: dto.email,
        passwordHash,
        rol: 'ENFERMERO',
        roles: asignarRol('ENFERMERO'),
        nombres: dto.nombres,
        apellidos: dto.apellidos,
        numeroIdentificacion: dto.numeroIdentificacion,
        creadoPorId,
      },
    });

    await this.auditoriaService.registrar({
      usuarioId: creadoPorId,
      accion: 'CREAR_ENFERMERO',
      entidad: 'Usuario',
      entidadId: user.id,
      detalle: { email: dto.email, nombres: dto.nombres, apellidos: dto.apellidos },
    });

    const { passwordHash: _, ...result } = user;
    return result;
  }

  async removeEnfermero(id: string, requesterId: string) {
    const user = await this.prisma.usuario.findUnique({ where: { id } });
    if (!user || user.rol !== 'ENFERMERO') throw new NotFoundException('Enfermero no encontrado');

    await this.prisma.usuario.delete({ where: { id } });

    await this.auditoriaService.registrar({
      usuarioId: requesterId,
      accion: 'ELIMINAR_ENFERMERO',
      entidad: 'Usuario',
      entidadId: id,
      detalle: { email: user.email },
    });

    return { message: 'Enfermero eliminado' };
  }

  async findOne(id: string) {
    const user = await this.prisma.usuario.findUnique({
      where: { id },
      include: {
        administracion: true,
        roles: rolesDeCuenta,
      },
    });

    if (!user || !['ADMISION_PRINCIPAL', 'ADMISION'].includes(user.rol)) {
      throw new NotFoundException('Admin no encontrado');
    }

    const { passwordHash, roles, ...result } = user;
    return { ...result, acceso: accesoDe({ rol: result.rol, roles }) };
  }

  async update(id: string, dto: UpdateAdminDto, actor: Actor) {
    const cuenta = await this.findOne(id);
    exigirCuentaModificable(actor, cuenta.acceso);

    const rolAcceso = dto.rolAcceso && dto.rolAcceso !== cuenta.acceso ? dto.rolAcceso : undefined;
    if (rolAcceso) {
      exigirAsignarRoles(actor);
      if (cuenta.rol === 'ADMISION_PRINCIPAL') throw new ForbiddenException('El administrador principal conserva acceso total');
      if (id === actor.sub) throw new ForbiddenException('No puede cambiar el acceso de su propia cuenta');
    }

    const email = dto.email && dto.email !== cuenta.email ? dto.email : undefined;
    if (email) {
      if (cuenta.rol === 'ADMISION_PRINCIPAL') {
        throw new ForbiddenException('No puede modificar el correo de acceso del administrador principal');
      }
      const existing = await this.prisma.usuario.findUnique({ where: { email } });
      if (existing && existing.id !== id) {
        throw new ConflictException('El correo electrónico ya está en uso');
      }
    }

    const ficha = await datosDeFicha(this.prisma, id, dto, cuenta.administracion);

    await this.prisma.$transaction(async (tx) => {
      if (email || rolAcceso) {
        await tx.usuario.update({
          where: { id },
          data: {
            ...(email && { email }),
            ...(rolAcceso && { roles: { deleteMany: {}, ...asignarRol(rolAcceso) } }),
          },
        });
      }
      if (ficha.cambios) await tx.administracion.update({ where: { usuarioId: id }, data: ficha.cambios });
      if (ficha.nueva) await tx.administracion.create({ data: { usuarioId: id, ...ficha.nueva } });
      if (rolAcceso) {
        await this.auditoriaService.registrar({
          usuarioId: actor.sub, accion: 'CAMBIAR_ACCESO_ADMIN', entidad: 'Usuario', entidadId: id,
          antes: { acceso: cuenta.acceso }, despues: { acceso: rolAcceso },
        }, tx);
      }
    }).catch(conflictoDeDocumento);

    return this.findOne(id);
  }

  async remove(id: string, actor: Actor) {
    const target = await this.findOne(id);

    if (target.rol === 'ADMISION_PRINCIPAL') {
      throw new ForbiddenException('No puede eliminar al administrador principal');
    }
    exigirCuentaModificable(actor, target.acceso);

    await this.prisma.usuario.delete({ where: { id } });

    await this.auditoriaService.registrar({
      usuarioId: actor.sub,
      accion: 'ELIMINAR_ADMIN',
      entidad: 'Administracion',
      entidadId: id,
      detalle: { targetEmail: target.email },
    });

    return { message: 'Admin eliminado exitosamente' };
  }
}
