-- Secciones de la historia clínica: solo columnas nuevas y valores por defecto vacíos.
-- La versión desplegada sigue leyendo y escribiendo igual: ninguna columna deja de ser obligatoria.

-- Alergias e indicaciones pasan a «nombre y descripción». El tipo y la gravedad ya no se piden,
-- así que dejan de rellenarse solos ('' significa que nadie los eligió).
ALTER TABLE "Alergia"
  ADD COLUMN "nombre" TEXT,
  ALTER COLUMN "tipo" SET DEFAULT '',
  ALTER COLUMN "gravedad" SET DEFAULT '';

ALTER TABLE "Indicacion"
  ADD COLUMN "nombre" TEXT,
  ALTER COLUMN "tipo" SET DEFAULT '';

ALTER TABLE "Vacuna" ADD COLUMN "observacion" TEXT;

-- Consentimientos: archivo privado con su huella.
ALTER TABLE "Consentimiento"
  ADD COLUMN "storageKey" TEXT,
  ADD COLUMN "checksum" TEXT,
  ADD COLUMN "mimeType" TEXT,
  ALTER COLUMN "tipo" SET DEFAULT '';
