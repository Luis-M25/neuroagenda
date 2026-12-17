import { BadRequestException, ValidationPipe, type Type } from '@nestjs/common';
import { BloqueoGrupalDto } from '../modules/especialistas/dto/bloqueo-grupal.dto';
import { CreateSeguroDto, UpdateSeguroDto } from '../modules/seguros/dto/seguro.dto';
import { ActualizarPermisosRolDto } from '../modules/permisos/dto/actualizar-permisos-rol.dto';
import { ResetPasswordDto } from '../modules/usuarios/dto/reset-password.dto';
import { PruebaWhatsappDto } from '../modules/notificaciones/whatsapp/dto/prueba-whatsapp.dto';

// Mismas opciones que main.ts: un campo no declarado se rechaza con 400.
const pipe = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });
const validar = (metatype: Type<unknown>, cuerpo: unknown) => pipe.transform(cuerpo, { type: 'body', metatype });

describe('validación de cuerpos con los datos que envía el frontend', () => {
  const bloqueo = {
    nombre: 'Vacaciones', descripcion: 'Cierre', fechaInicio: '2026-12-24', fechaFin: '2026-12-31',
    especialistaIds: ['esp-1', 'esp-2'], cancelarCitas: false,
  };

  it('acepta el bloqueo grupal al crear y al editar, con los mismos campos', async () => {
    await expect(validar(BloqueoGrupalDto, bloqueo)).resolves.toMatchObject(bloqueo);
    await expect(validar(BloqueoGrupalDto, { ...bloqueo, nombre: 'Bloqueo 2026-12-24', fechaFin: '2026-12-24', cancelarCitas: true })).resolves.toBeDefined();
    await expect(validar(BloqueoGrupalDto, { nombre: 'Sin fin', fechaInicio: '2026-12-24', especialistaIds: ['esp-1'] })).resolves.toBeDefined();
  });

  it('rechaza bloqueos con fechas imposibles, sin especialistas o con campos de más', async () => {
    for (const malo of [
      { ...bloqueo, fechaInicio: '2026-02-30' },
      { ...bloqueo, fechaInicio: '24/12/2026' },
      { ...bloqueo, especialistaIds: [] },
      { ...bloqueo, creadoPorId: 'otro' },
      { ...bloqueo, forzar: true },
    ]) {
      await expect(validar(BloqueoGrupalDto, malo)).rejects.toBeInstanceOf(BadRequestException);
    }
  });

  it('acepta el formulario de seguros con campos opcionales vacíos y rechaza campos ajenos', async () => {
    const formulario = { nombre: 'IESS', tipo: 'PUBLICO', telefono: '', direccion: '' };
    await expect(validar(CreateSeguroDto, formulario)).resolves.toMatchObject(formulario);
    await expect(validar(UpdateSeguroDto, { ...formulario, activo: false })).resolves.toBeDefined();
    await expect(validar(UpdateSeguroDto, { ...formulario, id: 'otro', createdAt: '2020-01-01' })).rejects.toBeInstanceOf(BadRequestException);
    await expect(validar(CreateSeguroDto, { nombre: 'IESS' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('exige una lista de identificadores al actualizar permisos', async () => {
    await expect(validar(ActualizarPermisosRolDto, { permisoIds: ['a', 'b'] })).resolves.toBeDefined();
    await expect(validar(ActualizarPermisosRolDto, { permisoIds: 'a' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('exige una nueva contraseña que cumpla la política del sistema', async () => {
    await expect(validar(ResetPasswordDto, { password: 'Ficticia1!' })).resolves.toBeDefined();
    await expect(validar(ResetPasswordDto, { password: '123456' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('valida el número de la prueba de WhatsApp', async () => {
    await expect(validar(PruebaWhatsappDto, { to: '593991234567', template: 'hello_world' })).resolves.toBeDefined();
    await expect(validar(PruebaWhatsappDto, { to: 'abc', template: 'hello_world' })).rejects.toBeInstanceOf(BadRequestException);
  });
});
