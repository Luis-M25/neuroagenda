CREATE TABLE "HceModuloFuncional" (
    "pacienteId" TEXT NOT NULL REFERENCES "Paciente"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "modulo" TEXT NOT NULL,
    "datos" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    PRIMARY KEY ("pacienteId", "modulo")
);

-- Una asignación anterior de niño o adulto habilita el mismo módulo.
INSERT INTO "EspecialidadModuloHCE" ("id", "especialidad", "modulo", "habilitado", "orden", "momento")
SELECT 'unificado-' || "id", "especialidad", regexp_replace("modulo", '_nino$', ''),
       "habilitado", "orden", "momento"
FROM "EspecialidadModuloHCE"
WHERE "modulo" IN ('ocupacion_escolaridad_nino', 'actividad_funcional_nino')
ON CONFLICT ("especialidad", "modulo") DO UPDATE SET
  "habilitado" = "EspecialidadModuloHCE"."habilitado" OR EXCLUDED."habilitado",
  "orden" = CASE WHEN NOT "EspecialidadModuloHCE"."habilitado" AND EXCLUDED."habilitado"
                 THEN EXCLUDED."orden" ELSE "EspecialidadModuloHCE"."orden" END;

UPDATE "PlantillaModulosHCE" AS p
SET "modulos" = ARRAY(
  SELECT modulo FROM (
    SELECT regexp_replace(valor, '_nino$', '') AS modulo, min(orden) AS posicion
    FROM unnest(p."modulos" || ARRAY['ocupacion_escolaridad']) WITH ORDINALITY AS lista(valor, orden)
    GROUP BY 1
  ) AS unificados ORDER BY posicion
);
