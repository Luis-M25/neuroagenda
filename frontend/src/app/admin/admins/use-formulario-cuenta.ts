import { useState, type ChangeEvent } from 'react';
import { toast } from 'sonner';
import type { ErroresCuenta } from '@/components/validacion/reglas-validacion';

/**
 * Estado común de las altas y la edición de cuentas. Los errores se calculan en cada
 * render a partir de los valores, así que nunca quedan atrasados respecto a lo escrito.
 * El estado vive en el formulario montado: al cerrarlo se descarta.
 */
export function useFormularioCuenta<T extends Record<string, string>>(
  inicial: () => T,
  validar: (datos: T) => ErroresCuenta,
) {
  const [datos, setDatos] = useState(inicial);
  const [tocados, setTocados] = useState<Record<string, boolean>>({});
  const [enviado, setEnviado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const errores = validar(datos);

  const tocado = (nombre: string) => enviado || !!tocados[nombre];

  const campo = (nombre: keyof T & string) => ({
    name: nombre,
    value: datos[nombre],
    error: errores[nombre] ?? '',
    tocado: tocado(nombre),
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const { value } = event.target;
      setDatos((actual) => ({ ...actual, [nombre]: value }));
    },
    onBlur: () => setTocados((actual) => ({ ...actual, [nombre]: true })),
  });

  /** Para controles que no son un campo de texto o una lista, como los botones de opción. */
  const fijar = (nombre: keyof T & string, value: string) => setDatos((actual) => ({ ...actual, [nombre]: value }));

  const enviar = async (guardar: (datos: T) => Promise<void>) => {
    setEnviado(true);
    if (Object.keys(errores).length > 0) {
      toast.error('Corrija los errores antes de guardar');
      return;
    }
    setGuardando(true);
    try {
      await guardar(datos);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo guardar');
    } finally {
      setGuardando(false);
    }
  };

  return { datos, campo, fijar, enviar, guardando };
}
