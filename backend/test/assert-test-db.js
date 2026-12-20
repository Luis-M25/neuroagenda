function assertTestDatabaseUrl(url, databaseUrl) {
  if (!url) {
    throw new Error('TEST_DATABASE_URL es obligatoria para las pruebas de integracion.');
  }

  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error('TEST_DATABASE_URL no es una URL valida.');
  }

  if (parsed.protocol !== 'postgres:' && parsed.protocol !== 'postgresql:') {
    throw new Error('TEST_DATABASE_URL debe apuntar a PostgreSQL, no a SQLite.');
  }

  if (databaseUrl && url === databaseUrl) {
    throw new Error('TEST_DATABASE_URL debe ser distinta de DATABASE_URL (base de desarrollo).');
  }

  const nombreBase = decodeURIComponent(parsed.pathname.replace(/^\//, ''));
  if (!/test/i.test(nombreBase)) {
    throw new Error('TEST_DATABASE_URL debe apuntar a una base desechable cuyo nombre contenga "test".');
  }

  return url;
}

module.exports = { assertTestDatabaseUrl };
