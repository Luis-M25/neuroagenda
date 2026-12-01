BEGIN;

ALTER TABLE "Especialidad" ADD COLUMN "permiteEditarMedicamentos" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "MedicamentoCatalogo" (
    "id" TEXT NOT NULL,
    "especialidadId" TEXT NOT NULL,
    "clave" TEXT NOT NULL,
    "medicamento" TEXT NOT NULL,
    "presentacion" TEXT NOT NULL,
    "formaFarmaceutica" TEXT NOT NULL,
    "concentracion" TEXT NOT NULL,
    "via" TEXT NOT NULL,
    "cantidad" TEXT NOT NULL,
    "cantidadLetras" TEXT NOT NULL,
    "dosis" TEXT NOT NULL,
    "frecuencia" TEXT NOT NULL,
    "duracion" TEXT NOT NULL,
    "indicaciones" TEXT NOT NULL DEFAULT '',
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MedicamentoCatalogo_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "MedicamentoCatalogo_especialidadId_fkey" FOREIGN KEY ("especialidadId")
      REFERENCES "Especialidad"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "MedicamentoCatalogo_especialidadId_clave_key" ON "MedicamentoCatalogo"("especialidadId", "clave");
CREATE INDEX "MedicamentoCatalogo_especialidadId_medicamento_idx" ON "MedicamentoCatalogo"("especialidadId", "medicamento");

COMMIT;
