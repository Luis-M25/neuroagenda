// Prisma 7 ya no lee `.env` por su cuenta; las semillas y scripts dependen de esta carga.
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';

/**
 * Conexión de Prisma a PostgreSQL mediante el driver `pg`.
 * Sin `connectionTimeoutMillis`, `pg` espera para siempre si la base no responde.
 */
export function crearAdaptador(connectionString = process.env.DATABASE_URL) {
  return new PrismaPg({ connectionString, connectionTimeoutMillis: 5000 });
}

/** Cliente independiente para semillas, scripts y fixtures (la aplicación usa `PrismaService`). */
export function crearPrisma(connectionString?: string) {
  return new PrismaClient({ adapter: crearAdaptador(connectionString) });
}
