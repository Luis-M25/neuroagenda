import { Injectable } from '@nestjs/common';

export const LOGIN_MAX_INTENTOS = 5;
export const LOGIN_BLOQUEO_MS = 3 * 60 * 1000;
export const LOGIN_VENTANA_MS = 15 * 60 * 1000;

const MAX_ENTRADAS = 5_000;
const MAX_ENTRADAS_DURO = 10_000;
const OBJETIVO_PURGA = Math.floor(MAX_ENTRADAS * 0.9);

export interface ResultadoFallo {
  intentosRestantes: number;
  retryAfterSegundos?: number;
  bloqueadoHasta?: string;
}

export type ResultadoReserva =
  | { permitida: true }
  | { permitida: false; retryAfterSegundos: number; bloqueadoHasta?: string };

interface Entrada {
  fallos: number;
  enVuelo: number;
  bloqueadoHasta: number | null;
  ultimoUso: number;
}

/**
 * Estado en memoria del bloqueo de login por email + IP.
 *
 * `reservar` es síncrono: incrementa los intentos en vuelo antes de que el
 * servicio de autenticación consulte la base o ejecute bcrypt. El bloqueo solo
 * nace cuando se confirman 5 fallos, sin importar el orden de finalización.
 */
@Injectable()
export class LoginThrottleService {
  private readonly entradas = new Map<string, Entrada>();

  clave(email: string, ip: string): string {
    return `${email.trim().toLowerCase()}|${ip}`;
  }

  reservar(clave: string): ResultadoReserva {
    const ahora = Date.now();
    const entrada = this.obtener(clave, ahora);

    if (entrada.bloqueadoHasta !== null) {
      if (entrada.bloqueadoHasta > ahora) {
        return this.bloqueoActivo(entrada.bloqueadoHasta, ahora);
      }
      entrada.fallos = 0;
      entrada.bloqueadoHasta = null;
    }

    if (entrada.fallos + entrada.enVuelo >= LOGIN_MAX_INTENTOS) {
      return { permitida: false, retryAfterSegundos: 1 };
    }

    entrada.enVuelo += 1;
    entrada.ultimoUso = ahora;
    this.purgar(ahora, clave);
    return { permitida: true };
  }

  registrarFallo(clave: string): ResultadoFallo {
    const ahora = Date.now();
    const entrada = this.obtener(clave, ahora);
    entrada.enVuelo = Math.max(0, entrada.enVuelo - 1);
    entrada.fallos += 1;
    entrada.ultimoUso = ahora;

    if (entrada.fallos >= LOGIN_MAX_INTENTOS) {
      entrada.bloqueadoHasta = ahora + LOGIN_BLOQUEO_MS;
      return {
        intentosRestantes: 0,
        retryAfterSegundos: Math.ceil(LOGIN_BLOQUEO_MS / 1000),
        bloqueadoHasta: new Date(entrada.bloqueadoHasta).toISOString(),
      };
    }

    return { intentosRestantes: LOGIN_MAX_INTENTOS - entrada.fallos };
  }

  registrarExito(clave: string): void {
    this.entradas.delete(clave);
  }

  /** Revierte una reserva que no llegó a confirmarse (error inesperado). */
  liberar(clave: string): void {
    const entrada = this.entradas.get(clave);
    if (!entrada) return;
    entrada.enVuelo = Math.max(0, entrada.enVuelo - 1);
    entrada.ultimoUso = Date.now();
    if (entrada.fallos === 0 && entrada.enVuelo === 0) {
      this.entradas.delete(clave);
    }
  }

  private obtener(clave: string, ahora: number): Entrada {
    const existente = this.entradas.get(clave);
    if (existente && this.vencida(existente, ahora)) {
      this.entradas.delete(clave);
    }

    const vigente = this.entradas.get(clave);
    if (vigente) return vigente;

    const nueva: Entrada = {
      fallos: 0,
      enVuelo: 0,
      bloqueadoHasta: null,
      ultimoUso: ahora,
    };
    this.entradas.set(clave, nueva);
    return nueva;
  }

  private vencida(entrada: Entrada, ahora: number): boolean {
    if (entrada.enVuelo > 0) return false;
    if (entrada.bloqueadoHasta !== null) return entrada.bloqueadoHasta <= ahora;
    return ahora - entrada.ultimoUso >= LOGIN_VENTANA_MS;
  }

  private bloqueoActivo(bloqueadoHasta: number, ahora: number): ResultadoReserva {
    return {
      permitida: false,
      retryAfterSegundos: Math.max(1, Math.ceil((bloqueadoHasta - ahora) / 1000)),
      bloqueadoHasta: new Date(bloqueadoHasta).toISOString(),
    };
  }

  /**
   * Purga con prioridad: bloqueos vencidos, ventanas vencidas, entradas
   * inactivas y, solo por encima del tope duro, bloqueos todavía activos.
   */
  private purgar(ahora: number, protegida: string): void {
    if (this.entradas.size <= MAX_ENTRADAS) return;

    const candidatas = [...this.entradas.entries()]
      .filter(([clave]) => clave !== protegida)
      .map(([clave, entrada]) => ({ clave, entrada, prioridad: this.prioridad(entrada, ahora) }))
      .sort((a, b) => a.prioridad - b.prioridad || a.entrada.ultimoUso - b.entrada.ultimoUso);

    for (const candidata of candidatas) {
      if (this.entradas.size <= OBJETIVO_PURGA) return;
      if (candidata.prioridad === 3) continue;
      this.entradas.delete(candidata.clave);
    }

    if (this.entradas.size <= MAX_ENTRADAS_DURO) return;

    for (const candidata of candidatas) {
      if (this.entradas.size <= MAX_ENTRADAS_DURO) return;
      if (candidata.prioridad !== 3) continue;
      this.entradas.delete(candidata.clave);
    }
  }

  private prioridad(entrada: Entrada, ahora: number): number {
    if (entrada.bloqueadoHasta !== null && entrada.bloqueadoHasta <= ahora) return 0;
    if (entrada.bloqueadoHasta === null && entrada.enVuelo === 0
      && ahora - entrada.ultimoUso >= LOGIN_VENTANA_MS) return 1;
    if (entrada.bloqueadoHasta === null && entrada.enVuelo === 0) return 2;
    return 3;
  }
}
