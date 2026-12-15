import { useEffect, useState } from 'react';
import { ApiError } from '@/lib/api/client';
import { especialistasApi } from '@/lib/api/especialistas.api';
import { validateIdentificacion } from '@/lib/validators';

type ResultadoConsulta =
  | { estado: 'disponible' }
  | { estado: 'rechazada' | 'error'; mensaje: string };

export type EstadoIdentificacion = ResultadoConsulta
  | { estado: 'vacia' | 'consultando' }
  | { estado: 'invalida'; mensaje: string };

interface Verificacion {
  tipo: string;
  numero: string;
  resultado: ResultadoConsulta;
}

export function useValidarIdentificacion(tipo: string, numero: string, activa: boolean) {
  const [verificacion, setVerificacion] = useState<Verificacion | null>(null);
  const [revision, setRevision] = useState(0);
  const formato = validateIdentificacion(tipo, numero);
  const consultar = activa && formato.valid;

  useEffect(() => {
    if (!consultar) return;
    const controller = new AbortController();
    const guardar = (resultado: ResultadoConsulta) => {
      if (!controller.signal.aborted) setVerificacion({ tipo, numero, resultado });
    };

    const timer = setTimeout(async () => {
      try {
        await especialistasApi.validarIdentificacion(tipo, numero, controller.signal);
        guardar({ estado: 'disponible' });
      } catch (error) {
        if (error instanceof ApiError && error.data.field === 'numeroIdentificacion') {
          guardar({ estado: 'rechazada', mensaje: error.message });
        } else {
          guardar({ estado: 'error', mensaje: 'No se pudo verificar la identificación.' });
        }
      }
    }, 400);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [consultar, tipo, numero, revision]);

  let estado: EstadoIdentificacion = { estado: 'vacia' };
  if (activa && numero.trim()) {
    if (!formato.valid) estado = { estado: 'invalida', mensaje: formato.message };
    else if (verificacion?.tipo === tipo && verificacion.numero === numero) estado = verificacion.resultado;
    else estado = { estado: 'consultando' };
  }

  const reiniciar = () => setVerificacion(null);
  return {
    estado,
    reiniciar,
    reintentar: () => {
      reiniciar();
      setRevision((actual) => actual + 1);
    },
    marcarRechazada: (mensaje: string) => setVerificacion({ tipo, numero, resultado: { estado: 'rechazada', mensaje } }),
  };
}
