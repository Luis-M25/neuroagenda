import { useEffect, useState } from 'react';
import { evaluarIdentificacion } from '@/components/validacion/reglas-validacion';
import { pacientesApi } from '@/lib/api-client';

const PAUSA_MS = 400;

/** Avisa si ya hay un paciente con la identificación escrita, cuando su formato es válido. */
export function useDuplicadoPaciente(tipo: string, numero: string, activa: boolean) {
  const limpio = numero.trim();
  const consultar = activa && evaluarIdentificacion(tipo, limpio).estado === 'valida';
  const clave = `${tipo}:${limpio}`;
  const [resultado, setResultado] = useState<{ clave: string; existe: boolean } | null>(null);

  useEffect(() => {
    if (!consultar) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      // Si la consulta falla, el backend rechaza el duplicado al guardar.
      const existe = await pacientesApi.findByIdentificacion(limpio, { signal: controller.signal }).then(Boolean, () => false);
      if (!controller.signal.aborted) setResultado({ clave, existe });
    }, PAUSA_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
      setResultado(null);
    };
  }, [consultar, clave, limpio]);

  const respondida = consultar && resultado?.clave === clave;
  const documento = tipo === 'PASAPORTE' ? 'este pasaporte' : 'esta cédula';
  return {
    error: respondida && resultado.existe ? `Ya existe un paciente registrado con ${documento}` : '',
    consultando: consultar && !respondida,
  };
}
