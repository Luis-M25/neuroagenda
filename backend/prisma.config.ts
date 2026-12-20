import 'dotenv/config';
import path from 'node:path';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: path.join('prisma', 'schema.prisma'),
  migrations: { path: path.join('prisma', 'migrations') },
  // Sin env(): `prisma generate` se ejecuta en CI sin DATABASE_URL.
  datasource: { url: process.env.DATABASE_URL },
});
