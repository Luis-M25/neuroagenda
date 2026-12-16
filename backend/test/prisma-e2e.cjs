// Cliente de Prisma para las fixtures de navegador. Usa la compilación del backend,
// que el servidor de pruebas genera antes de ejecutar las pruebas; por eso la carga es diferida.
function crearClienteE2e(url) {
  const { crearPrisma } = require('../dist/src/common/prisma-adaptador');
  return crearPrisma(url);
}

module.exports = { crearClienteE2e };
