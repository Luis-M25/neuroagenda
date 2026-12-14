CREATE TYPE "CanalConfirmacionCita" AS ENUM ('WHATSAPP', 'EMAIL');
CREATE TYPE "EstadoConfirmacionCita" AS ENUM ('PENDIENTE', 'ENVIANDO', 'ACEPTADA', 'ENTREGADA', 'SIMULADA', 'NO_ENVIADA', 'SIN_CONTACTO');

CREATE TABLE "ConfirmacionCita" (
    "id" TEXT NOT NULL,
    "citaId" TEXT NOT NULL,
    "canal" "CanalConfirmacionCita" NOT NULL,
    "estado" "EstadoConfirmacionCita" NOT NULL DEFAULT 'PENDIENTE',
    "correoTemporal" TEXT,
    "proveedorId" TEXT,
    "intentos" INTEGER NOT NULL DEFAULT 0,
    "proximoIntento" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "entregadaEn" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ConfirmacionCita_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ConfirmacionCita_proveedorId_key" ON "ConfirmacionCita"("proveedorId");
CREATE UNIQUE INDEX "ConfirmacionCita_citaId_canal_key" ON "ConfirmacionCita"("citaId", "canal");
CREATE INDEX "ConfirmacionCita_estado_proximoIntento_idx" ON "ConfirmacionCita"("estado", "proximoIntento");
ALTER TABLE "ConfirmacionCita" ADD CONSTRAINT "ConfirmacionCita_citaId_fkey" FOREIGN KEY ("citaId")
    REFERENCES "Cita"("id") ON DELETE CASCADE ON UPDATE CASCADE;
