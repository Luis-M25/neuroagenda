-- Examen físico por región. Es aditiva: las columnas anteriores se conservan para la versión desplegada.
ALTER TABLE "ConsultaHCE" ADD COLUMN "efRegiones" JSONB NOT NULL DEFAULT '[]';

-- Traslado de lo registrado. NORMAL = sin patología, ALTERADO = con patología. Lo que solo tiene
-- observación queda sin calificar (null). Las áreas sin región equivalente conservan su nombre.
UPDATE "ConsultaHCE" AS consulta
SET "efRegiones" = traslado.regiones
FROM (
  SELECT origen.id, jsonb_agg(jsonb_build_object(
    'region', area.region,
    'conPatologia', CASE area.estado WHEN 'NORMAL' THEN false WHEN 'ALTERADO' THEN true END,
    -- Un estado fuera de los conocidos se conserva como texto en la descripción.
    'descripcion', concat_ws(' — ',
      CASE WHEN area.estado NOT IN ('NORMAL', 'ALTERADO', 'NO_EVALUADO', '') THEN area.estado END,
      NULLIF(area.observacion, ''))
  ) ORDER BY area.orden) AS regiones
  FROM "ConsultaHCE" AS origen
  CROSS JOIN LATERAL (VALUES
    (1, 'General', origen."efEstadoGeneral", origen."efObsGeneral"),
    (2, 'Cardiovascular', origen."efCardiovascular", origen."efObsCardio"),
    (3, 'Respiratorio', origen."efRespiratorio", origen."efObsResp"),
    (4, 'Abdomen', origen."efAbdomen", origen."efObsAbdomen"),
    (5, 'Nervioso', origen."efNeurologico", origen."efObsNeuro"),
    (6, 'Extremidades', origen."efExtremidades", origen."efObsExtrem"),
    (7, 'Piel y anexos', origen."efPiel", origen."efObsPiel"),
    (8, 'Cabeza/Cuello', origen."efCabezaCuello", origen."efObsCabeza")
  ) AS area(orden, region, estado, observacion)
  WHERE COALESCE(area.estado, '') NOT IN ('', 'NO_EVALUADO') OR btrim(COALESCE(area.observacion, '')) <> ''
  GROUP BY origen.id
) AS traslado
WHERE consulta.id = traslado.id;
