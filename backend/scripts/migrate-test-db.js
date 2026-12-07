const { spawnSync } = require('child_process');
const path = require('node:path');
const { assertTestDatabaseUrl } = require('../test/assert-test-db.js');

const url = assertTestDatabaseUrl(process.env.TEST_DATABASE_URL, process.env.DATABASE_URL);

const prismaCli = require.resolve('prisma/build/index.js');
const resultado = spawnSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
  cwd: path.resolve(__dirname, '..'),
  stdio: 'inherit',
  env: { ...process.env, DATABASE_URL: url },
});

if (resultado.error) {
  console.error(resultado.error.message);
  process.exit(1);
}

process.exit(resultado.status ?? 1);
