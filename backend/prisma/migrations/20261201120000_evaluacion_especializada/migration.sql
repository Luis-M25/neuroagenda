CREATE TABLE "EvaluacionEspecializada" (
    "consultaId" TEXT NOT NULL,
    "datos" JSONB NOT NULL,
    CONSTRAINT "EvaluacionEspecializada_pkey" PRIMARY KEY ("consultaId"),
    CONSTRAINT "EvaluacionEspecializada_consultaId_fkey"
        FOREIGN KEY ("consultaId") REFERENCES "ConsultaHCE"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
