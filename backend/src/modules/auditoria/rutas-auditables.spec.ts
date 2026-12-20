import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { claveDeRuta } from './auditoria.interceptor';
import { RUTAS_AUDITABLES, RUTAS_SIN_REGISTRO } from './rutas-auditables';

const modulos = join(__dirname, '..');

/** Claves de todas las rutas de todos los controladores del proyecto. */
function rutasDelProyecto() {
  const archivos = readdirSync(modulos, { recursive: true, encoding: 'utf8' })
    .filter((archivo) => archivo.endsWith('.controller.ts'));
  return archivos.flatMap((archivo) => Object.values<any>(require(join(modulos, archivo)))
    .filter((clase) => typeof clase === 'function' && clase.prototype)
    .flatMap((clase) => Object.getOwnPropertyNames(clase.prototype)
      .filter((nombre) => nombre !== 'constructor' && typeof clase.prototype[nombre] === 'function')
      .map((nombre) => claveDeRuta(clase, clase.prototype[nombre]))
      .filter((clave): clave is string => !!clave)));
}

describe('cobertura de la auditoría', () => {
  const rutas = rutasDelProyecto();

  it('cada ruta que modifica datos tiene su acción o está excluida a propósito', () => {
    expect(rutas.length).toBeGreaterThan(100);
    expect(rutas.filter((clave) => !RUTAS_AUDITABLES[clave] && !RUTAS_SIN_REGISTRO.has(clave))).toEqual([]);
  });

  it('no quedan entradas de rutas que ya no existen', () => {
    const declaradas = [...Object.keys(RUTAS_AUDITABLES), ...RUTAS_SIN_REGISTRO];
    expect(declaradas.filter((clave) => !rutas.includes(clave))).toEqual([]);
  });

  it('las acciones que anotan antes y después apuntan a modelos que existen', () => {
    const { Prisma } = require('../../generated/prisma/client');
    const modelos = new Set(Object.values<string>(Prisma.ModelName).map((nombre) => nombre[0].toLowerCase() + nombre.slice(1)));
    const desconocidos = Object.values(RUTAS_AUDITABLES).flatMap((ruta) => ruta.fuentes)
      .map(([modelo]) => modelo).filter((modelo) => !modelos.has(modelo));
    expect(desconocidos).toEqual([]);
  });
});
