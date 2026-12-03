BEGIN;

ALTER TABLE "ConsultaHCE" ADD COLUMN "efAreas" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

INSERT INTO "EspecialidadModuloHCE" ("id", "especialidad", "modulo", "habilitado", "orden", "momento")
SELECT 'consulta-' || "id", "especialidad", 'consulta', true, "orden", 'SIEMPRE'
FROM "EspecialidadModuloHCE" WHERE "modulo" = 'motivo_consulta' AND "habilitado"
ON CONFLICT ("especialidad", "modulo") DO UPDATE SET "habilitado" = true;

DELETE FROM "EspecialidadModuloHCE" WHERE "modulo" IN ('datos_generales', 'motivo_consulta');

UPDATE "PlantillaModulosHCE" p SET "modulos" = ARRAY(
  SELECT modulo FROM (
    SELECT CASE WHEN clave = 'motivo_consulta' THEN 'consulta' ELSE clave END AS modulo,
           min(posicion) AS primera_posicion
    FROM unnest(p."modulos") WITH ORDINALITY AS m(clave, posicion)
    WHERE clave <> 'datos_generales'
    GROUP BY 1
  ) AS modulos ORDER BY primera_posicion
);

COMMIT;
