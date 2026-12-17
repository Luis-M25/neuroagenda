BEGIN;

-- Verificación previa: no eliminar registros clínicos inesperados.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "ProblemaActivo") THEN
    RAISE EXCEPTION 'ProblemaActivo contiene datos; verifíquelos antes de retirar la tabla';
  END IF;
END $$;

DROP TABLE "ProblemaActivo";

COMMIT;
