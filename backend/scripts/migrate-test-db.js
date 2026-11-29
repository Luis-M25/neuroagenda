const { spawnSync } = require('child_process');
const { assertTestDatabaseUrl } = require('../test/assert-test-db.js');

const url = assertTestDatabaseUrl(process.env.TEST_DATABASE_URL, process.env.DATABASE_URL);

const resultado = spawnSync('npx', ['prisma', 'migrate', 'deploy'], {
  stdio: 'inherit',
  env: { ...process.env, DATABASE_URL: url },
});

if (resultado.error) {
  console.error(resultado.error.message);
  process.exit(1);
}

process.exit(resultado.status ?? 1);
