import { ROUTES } from './routes';

/**
 * Roles que pueden abrir cada sección del panel, por prefijo de ruta (el más específico manda).
 * Es la misma regla que sigue el menú lateral: una opción que no aparece en el menú
 * tampoco se puede abrir escribiendo la dirección. La API valida de nuevo cada petición.
 */
const REGLAS: Array<{ prefijo: string; roles: string[] }> = [
  { prefijo: ROUTES.admin.admision, roles: ['ADMISION'] },
  { prefijo: ROUTES.admin.porteroAdmin, roles: ['ADMISION', 'PORTERO'] },
  { prefijo: '/admin', roles: ['ADMIN', 'ADMISION', 'ADMISION_PRINCIPAL'] },
  { prefijo: ROUTES.auditor.root, roles: ['AUDITOR'] },
];

function coincide(ruta: string, prefijo: string) {
  return ruta === prefijo || ruta.startsWith(`${prefijo}/`);
}

export function rolesDeRuta(ruta: string): string[] | undefined {
  return REGLAS.filter((regla) => coincide(ruta, regla.prefijo))
    .sort((a, b) => b.prefijo.length - a.prefijo.length)[0]?.roles;
}
