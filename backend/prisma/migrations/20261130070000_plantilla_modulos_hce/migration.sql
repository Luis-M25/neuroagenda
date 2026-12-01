ALTER TABLE "EspecialidadModuloHCE" ADD COLUMN "momento" TEXT NOT NULL DEFAULT 'SIEMPRE';
ALTER TABLE "ConsultaHCE" ADD COLUMN "evaluacionClinica" TEXT;

CREATE TABLE "PlantillaModulosHCE" (
    "id" INTEGER NOT NULL,
    "modulos" TEXT[],
    CONSTRAINT "PlantillaModulosHCE_pkey" PRIMARY KEY ("id")
);
