type LoginBloqueoMotivo = 'cuenta' | 'ip';

export interface LoginBloqueo {
  motivo: LoginBloqueoMotivo;
  fin: number;
}

type Registro = {
  ip?: { fin: number };
  cuentas: Record<string, { fin: number }>;
};

const CLAVE = 'neuroagenda.login.bloqueos';

function vacio(): Registro {
  return { cuentas: {} };
}

function leer(): Registro {
  if (typeof window === 'undefined') return vacio();
  try {
    const raw = window.localStorage.getItem(CLAVE);
    if (!raw) return vacio();
    const parsed = JSON.parse(raw) as Partial<Registro>;
    const cuentas: Record<string, { fin: number }> = {};
    if (parsed.cuentas && typeof parsed.cuentas === 'object') {
      for (const [email, valor] of Object.entries(parsed.cuentas)) {
        if (typeof valor?.fin === 'number') cuentas[email] = { fin: valor.fin };
      }
    }
    const ip = typeof parsed.ip?.fin === 'number' ? { fin: parsed.ip.fin } : undefined;
    return { ip, cuentas };
  } catch {
    return vacio();
  }
}

function escribir(registro: Registro): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CLAVE, JSON.stringify(registro));
  } catch {
    // Almacenamiento lleno o bloqueado: el bloqueo seguirá vigente en el servidor.
  }
  window.dispatchEvent(new Event(CLAVE));
}

export function suscribirBloqueos(actualizar: () => void): () => void {
  const alCambiarAlmacenamiento = (evento: StorageEvent) => {
    if (evento.key === CLAVE || evento.key === null) actualizar();
  };
  window.addEventListener('storage', alCambiarAlmacenamiento);
  window.addEventListener(CLAVE, actualizar);
  return () => {
    window.removeEventListener('storage', alCambiarAlmacenamiento);
    window.removeEventListener(CLAVE, actualizar);
  };
}

function podar(registro: Registro, ahora: number): void {
  if (registro.ip && registro.ip.fin <= ahora) delete registro.ip;
  for (const [email, valor] of Object.entries(registro.cuentas)) {
    if (valor.fin <= ahora) delete registro.cuentas[email];
  }
}

export function normalizarEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Guarda por separado el bloqueo por IP y el de cada cuenta. Un bloqueo
 * nuevo solo alarga la espera de su propia clave; nunca acorta ni descarta
 * el bloqueo de otra cuenta.
 */
export function registrarBloqueo(email: string, bloqueo: LoginBloqueo): void {
  if (!Number.isFinite(bloqueo.fin) || bloqueo.fin <= Date.now()) return;
  const registro = leer();

  if (bloqueo.motivo === 'ip') {
    if (!registro.ip || bloqueo.fin > registro.ip.fin) registro.ip = { fin: bloqueo.fin };
  } else {
    const clave = normalizarEmail(email);
    if (!clave) return;
    const previo = registro.cuentas[clave];
    if (!previo || bloqueo.fin > previo.fin) registro.cuentas[clave] = { fin: bloqueo.fin };
  }

  podar(registro, Date.now());
  escribir(registro);
}

export function leerBloqueo(email: string, ahora = Date.now()): LoginBloqueo | null {
  const registro = leer();
  const candidatos: LoginBloqueo[] = [];

  if (registro.ip && registro.ip.fin > ahora) {
    candidatos.push({ motivo: 'ip', fin: registro.ip.fin });
  }
  const cuenta = registro.cuentas[normalizarEmail(email)];
  if (cuenta && cuenta.fin > ahora) {
    candidatos.push({ motivo: 'cuenta', fin: cuenta.fin });
  }
  if (candidatos.length === 0) return null;

  return candidatos.reduce((mayor, actual) => (actual.fin > mayor.fin ? actual : mayor));
}

export function limpiarBloqueos(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(CLAVE);
  } catch {
    // No hay nada que limpiar.
  }
  window.dispatchEvent(new Event(CLAVE));
}
