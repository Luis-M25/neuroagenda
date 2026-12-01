const { randomUUID } = require('node:crypto');
const { PrismaClient } = require('@prisma/client');
const { hash } = require('bcryptjs');
const { assertTestDatabaseUrl } = require('./assert-test-db.js');

async function withSessionUsers(use) {
  const url = assertTestDatabaseUrl(process.env.TEST_DATABASE_URL, process.env.DATABASE_URL);
  const db = new PrismaClient({ datasourceUrl: url });
  const userIds = [];

  try {
    const password = randomUUID();
    const passwordHash = await hash(password, 10);
    async function create(rol) {
      const email = `e2e-${randomUUID()}@test.local`;
      const user = await db.usuario.create({ data: { email, passwordHash, rol } });
      userIds.push(user.id);
      return { email, password };
    }

    await use({ portero: await create('PORTERO'), auditor: await create('AUDITOR') });
  } finally {
    try {
      await db.$transaction([
        db.auditoria.deleteMany({ where: { usuarioId: { in: userIds } } }),
        db.usuario.deleteMany({ where: { id: { in: userIds } } }),
      ]);
    } finally {
      await db.$disconnect();
    }
  }
}

module.exports = { withSessionUsers };
