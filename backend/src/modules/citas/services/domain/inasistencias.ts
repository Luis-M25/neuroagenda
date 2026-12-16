import type { Prisma } from '../../../../generated/prisma/client';

export const LIMITE_INASISTENCIAS = 3;
export const PERMISO_CANCELAR_PROTOCOLO = 'cancelar_cita';
export const ESTADOS_PROTOCOLO_PENDIENTE = ['PENDIENTE', 'CONFIRMADA', 'EN_ESPERA'];

const permisoCancelacion = { permiso: { clave: PERMISO_CANCELAR_PROTOCOLO } };

export const admisionResponsable: Prisma.UsuarioWhereInput = {
  OR: [
    { rol: { in: ['ADMIN', 'ADMISION_PRINCIPAL'] } },
    { roles: { some: { rol: { clave: 'ADMIN' } } } },
    {
      AND: [
        { OR: [{ rol: 'ADMISION' }, { roles: { some: { rol: { clave: 'ADMISION' } } } }] },
        { permisosOverride: { none: { ...permisoCancelacion, granted: false } } },
        { OR: [
          { permisosOverride: { some: { ...permisoCancelacion, granted: true } } },
          { roles: { some: { rol: { permisos: { some: permisoCancelacion } } } } },
        ] },
      ],
    },
  ],
};
