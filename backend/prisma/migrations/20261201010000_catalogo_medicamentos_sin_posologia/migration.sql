BEGIN;

LOCK TABLE "MedicamentoCatalogo" IN ACCESS EXCLUSIVE MODE;

CREATE TABLE "MedicamentoCatalogoHistorico" (
  "id" TEXT PRIMARY KEY,
  "registroOriginal" JSONB NOT NULL
);
INSERT INTO "MedicamentoCatalogoHistorico"
SELECT m."id", to_jsonb(m) FROM "MedicamentoCatalogo" m;

ALTER TABLE "MedicamentoCatalogo"
  ALTER COLUMN "cantidad" DROP NOT NULL,
  DROP COLUMN "presentacion",
  DROP COLUMN "cantidadLetras",
  DROP COLUMN "dosis",
  DROP COLUMN "frecuencia",
  DROP COLUMN "duracion",
  DROP COLUMN "indicaciones";

UPDATE "MedicamentoCatalogo"
SET "cantidad" = CASE
  WHEN btrim("cantidad") ~ '^[0-9]{1,9}([.,][0-9]{1,6})?$' THEN
    CASE WHEN replace(btrim("cantidad"), ',', '.')::numeric > 0
      THEN replace(btrim("cantidad"), ',', '.') END
END;

-- Preserve all IDs and keep one canonical key for variants that only differed
-- in the old presentation. The full original records remain in the archive.
WITH nuevas AS (
  SELECT "id", "activo", "updatedAt",
    array_to_json(ARRAY[
      lower(regexp_replace(normalize(btrim("medicamento")), '[[:space:]]+', ' ', 'g')),
      lower(regexp_replace(normalize(btrim("formaFarmaceutica")), '[[:space:]]+', ' ', 'g')),
      lower(regexp_replace(normalize(btrim("concentracion")), '[[:space:]]+', ' ', 'g')),
      lower(regexp_replace(normalize(btrim("via")), '[[:space:]]+', ' ', 'g')),
      coalesce(trim_scale("cantidad"::numeric)::text, '')
    ])::text AS clave
  FROM "MedicamentoCatalogo"
), ordenadas AS (
  SELECT *, row_number() OVER (PARTITION BY clave ORDER BY "activo" DESC, "updatedAt" DESC, "id") AS posicion
  FROM nuevas
)
UPDATE "MedicamentoCatalogo" m
SET "clave" = CASE WHEN o.posicion = 1 THEN o.clave ELSE o.clave || ':' || m."id" END
FROM ordenadas o WHERE m."id" = o."id";

COMMIT;
