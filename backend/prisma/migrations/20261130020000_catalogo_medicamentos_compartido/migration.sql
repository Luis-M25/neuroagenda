BEGIN;

LOCK TABLE "MedicamentoCatalogo" IN ACCESS EXCLUSIVE MODE;

-- Conservar el registro activo más reciente de cada presentación y guardar
-- los registros originales desplazados para que no se pierdan sus valores.
CREATE TABLE "MedicamentoCatalogoDuplicadoMigracion" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "medicamentoConservadoId" TEXT NOT NULL,
    "registroOriginal" JSONB NOT NULL
);

INSERT INTO "MedicamentoCatalogoDuplicadoMigracion" ("id", "medicamentoConservadoId", "registroOriginal")
SELECT "id", "conservado", "original"
FROM (
    SELECT m."id", to_jsonb(m) AS "original",
        first_value(m."id") OVER (
            PARTITION BY m."clave"
            ORDER BY m."activo" DESC, m."updatedAt" DESC, m."id"
        ) AS "conservado"
    FROM "MedicamentoCatalogo" m
) clasificados
WHERE "id" <> "conservado";

DELETE FROM "MedicamentoCatalogo" m
USING "MedicamentoCatalogoDuplicadoMigracion" d
WHERE m."id" = d."id";

ALTER TABLE "MedicamentoCatalogo" DROP COLUMN "especialidadId";
CREATE UNIQUE INDEX "MedicamentoCatalogo_clave_key" ON "MedicamentoCatalogo"("clave");
CREATE INDEX "MedicamentoCatalogo_medicamento_idx" ON "MedicamentoCatalogo"("medicamento");

COMMIT;
