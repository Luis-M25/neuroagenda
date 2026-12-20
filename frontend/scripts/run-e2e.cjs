const { spawnSync } = require('node:child_process');

const cli = require.resolve('@playwright/test/cli');
const argumentos = process.argv.slice(2);
// Reinicia los servidores entre grupos para probar sesiones con contadores de IP independientes.
const grupos = argumentos.length ? [argumentos] : [['--grep-invert', 'session\\.spec\\.ts'], ['session.spec.ts']];
let codigo = 0;

for (const grupo of grupos) {
  const resultado = spawnSync(process.execPath, [cli, 'test', ...grupo], { stdio: 'inherit' });
  if (resultado.error) console.error(resultado.error.message);
  codigo ||= resultado.status ?? 1;
}

process.exitCode = codigo;
