BEGIN;

CREATE TEMP TABLE bloques_evaluacion (modulo TEXT PRIMARY KEY, posicion INTEGER NOT NULL) ON COMMIT DROP;
INSERT INTO bloques_evaluacion VALUES
    ('evaluacion_especializada_medicos', 0),
    ('evaluacion_especializada_vocales', 1),
    ('evaluacion_especializada_psiquiatrico', 2),
    ('evaluacion_especializada_patologicos_familiares', 3),
    ('evaluacion_especializada_prenatal', 4),
    ('evaluacion_especializada_perinatal', 5),
    ('evaluacion_especializada_postnatal', 6),
    ('evaluacion_especializada_educativo', 7),
    ('evaluacion_especializada_vocacional', 8),
    ('evaluacion_especializada_familiar', 9);

UPDATE "EspecialidadModuloHCE" AS actual
SET "orden" = actual."orden" + (SELECT COUNT(*) - 1 FROM bloques_evaluacion)
FROM "EspecialidadModuloHCE" AS anterior
WHERE anterior."modulo" = 'evaluacion_especializada'
  AND anterior."especialidad" = actual."especialidad"
  AND actual."orden" > anterior."orden";

INSERT INTO "EspecialidadModuloHCE" ("id", "especialidad", "modulo", "habilitado", "orden", "momento")
SELECT md5(anterior."id" || ':' || bloque.modulo), anterior."especialidad", bloque.modulo,
       anterior."habilitado", anterior."orden" + bloque.posicion, anterior."momento"
FROM "EspecialidadModuloHCE" AS anterior
CROSS JOIN bloques_evaluacion AS bloque
WHERE anterior."modulo" = 'evaluacion_especializada'
ON CONFLICT ("especialidad", "modulo") DO NOTHING;

UPDATE "PlantillaModulosHCE" AS plantilla
SET "modulos" = ARRAY(
    SELECT COALESCE(bloque.modulo, item.modulo)
    FROM unnest(plantilla."modulos") WITH ORDINALITY AS item(modulo, posicion)
    LEFT JOIN bloques_evaluacion AS bloque ON item.modulo = 'evaluacion_especializada'
    ORDER BY item.posicion, bloque.posicion
)
WHERE 'evaluacion_especializada' = ANY(plantilla."modulos");

COMMIT;
