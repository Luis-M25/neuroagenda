'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { login } from '@/lib/auth';
import { validateEmail, validateRequired } from '@/lib/validators';
import { cn } from '@/lib/utils';
import { ROUTES } from '@/lib/routes';
import { Mail, Lock, Eye, EyeOff, ArrowRight, AlertCircle, Clock, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCountdown } from '@/hooks/use-countdown';
import {
  leerBloqueo, limpiarBloqueos, registrarBloqueo, type LoginBloqueo,
} from '@/lib/login-lockout';
import {
  formatearEspera, getLoginAlert, getLoginBloqueo, type LoginAlert,
} from './login-alert';

const ALERT_ICONS = {
  credentials: AlertCircle,
  throttled: Clock,
  network: WifiOff,
  unknown: AlertCircle,
} as const;

export default function LoginPage() {
  const router = useRouter();
  const alertRef = useRef<HTMLDivElement>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginAlert, setLoginAlert] = useState<LoginAlert | null>(null);
  const [bloqueo, setBloqueo] = useState<LoginBloqueo | null>(null);
  const [loading, setLoading] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const segundosBloqueo = useCountdown(bloqueo?.fin ?? null);

  useEffect(() => {
    // Se lee en un efecto para no tocar localStorage durante el render/SSR.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza con el almacenamiento del navegador
    setBloqueo(leerBloqueo(email));
  }, [email]);

  const validateField = useCallback((field: string, value: string) => {
    let err = '';
    if (field === 'email') { const r = validateEmail(value); if (!r.valid) err = r.message; }
    if (field === 'password') { const r = validateRequired(value, 'Contraseña'); if (!r.valid) err = r.message; }
    setFieldErrors((prev) => ({ ...prev, [field]: err }));
  }, []);

  const handleBlur = (field: string, value: string) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    validateField(field, value);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (segundosBloqueo > 0) return;
    setTouched({ email: true, password: true });
    validateField('email', email);
    validateField('password', password);
    let eErr = '';
    let pErr = '';
    const re = validateEmail(email);
    if (!re.valid) eErr = re.message;
    const rp = validateRequired(password, 'Contraseña');
    if (!rp.valid) pErr = rp.message;
    if (eErr || pErr) return;
    setLoginAlert(null);
    setLoading(true);
    try {
      const data = await login(email, password);
      limpiarBloqueos();
      setBloqueo(null);
      if (data.user.rol === 'ESPECIALISTA') router.replace(ROUTES.especialista.dashboard);
      else if (data.user.rol === 'PORTERO') router.replace(ROUTES.portero.root);
      else if (data.user.rol === 'ENFERMERO') router.replace('/enfermero');
      else if (data.user.rol === 'AUDITOR') router.replace(ROUTES.auditor.dashboard);
      else router.replace(ROUTES.admin.dashboard);
    } catch (err) {
      const nuevoBloqueo = getLoginBloqueo(err);
      if (nuevoBloqueo) {
        registrarBloqueo(email, nuevoBloqueo);
        setBloqueo(leerBloqueo(email));
      }
      setLoginAlert(getLoginAlert(err));
      setTimeout(() => alertRef.current?.focus(), 0);
    } finally {
      setLoading(false);
    }
  };

  const emailError = touched.email ? fieldErrors.email : '';
  const passwordError = touched.password ? fieldErrors.password : '';
  const alertaVencida = loginAlert?.kind === 'throttled' && bloqueo !== null && segundosBloqueo === 0;
  const alertaVisible = loginAlert !== null && !alertaVencida;
  const AlertIcon = alertaVisible && loginAlert ? ALERT_ICONS[loginAlert.kind] : null;

  return (
    <div className="grid min-h-screen bg-surface lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <aside aria-hidden="true" className="relative hidden overflow-hidden bg-gradient-to-br from-primary-800 via-primary-900 to-neutral-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-white/5" />
        <div className="pointer-events-none absolute -bottom-40 -left-24 h-[28rem] w-[28rem] rounded-full bg-white/5" />
        <Image src="/images/logo-blanco.png" alt="" width={1603} height={427} priority className="relative h-auto w-56" />
        <div className="relative max-w-md">
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-primary-200">NeuroAgenda</p>
          <p className="mt-3 text-4xl font-semibold leading-tight tracking-tight">Instituto de Neurociencias</p>
          <p className="mt-4 text-base leading-relaxed text-primary-100">
            Agenda de citas, historia clínica electrónica y reportes del Instituto en un solo lugar.
          </p>
        </div>
        <p className="relative text-xs text-primary-200">© {new Date().getFullYear()} Instituto de Neurociencias · Uso exclusivo del personal autorizado</p>
      </aside>
      <main className="flex items-center justify-center p-6 sm:p-10">
      <div className="w-full max-w-sm">
        <div>
          <div className="mb-8">
            <Image
              src="/images/logo-color.png"
              alt="Logotipo del Instituto de Neurociencias"
              width={1938}
              height={675}
              className="mb-8 h-auto w-48 lg:hidden"
              priority
            />
            <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">Iniciar sesión</h1>
            <p className="mt-1.5 text-sm text-neutral-600">Ingrese con su cuenta del Instituto de Neurociencias.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {alertaVisible && loginAlert && AlertIcon && (
              <div
                ref={alertRef}
                id="login-error"
                role="alert"
                aria-live="assertive"
                aria-atomic="true"
                tabIndex={-1}
                className={cn(
                  'aviso flex gap-3 focus:outline-none focus-visible:ring-2',
                  loginAlert.kind === 'throttled'
                    ? 'aviso-advertencia focus-visible:ring-warning-300'
                    : 'aviso-error focus-visible:ring-danger-300',
                )}
              >
                <AlertIcon
                  size={18}
                  focusable="false"
                  aria-hidden="true"
                  className={cn(
                    'mt-0.5 shrink-0',
                    loginAlert.kind === 'throttled' ? 'text-warning-600' : 'text-danger-600',
                  )}
                />
                <div>
                  <p className="font-semibold">{loginAlert.title}</p>
                  <p className="mt-0.5">{loginAlert.detail}</p>
                </div>
              </div>
            )}

            <Input
              label="Correo electrónico"
              type="email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setLoginAlert(null); if (touched.email) validateField('email', e.target.value); }}
              onBlur={() => handleBlur('email', email)}
              icon={<Mail size={16} />}
              error={emailError}
              placeholder="nombre@uleam.edu.ec"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              aria-invalid={alertaVisible ? true : undefined}
              aria-describedby={alertaVisible ? 'login-error' : undefined}
              required
            />

            <Input
              label="Contraseña"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => { setPassword(e.target.value); setLoginAlert(null); if (touched.password) validateField('password', e.target.value); }}
              onBlur={() => handleBlur('password', password)}
              icon={<Lock size={16} />}
              error={passwordError}
              placeholder="••••••••"
              autoComplete="current-password"
              aria-invalid={alertaVisible ? true : undefined}
              aria-describedby={alertaVisible ? 'login-error' : undefined}
              trailing={
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  onMouseDown={(e) => e.preventDefault()}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  aria-pressed={showPassword}
                  title={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  className="inline-flex min-h-6 min-w-6 items-center justify-center rounded text-neutral-600 transition-colors hover:text-neutral-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-700"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              }
              required
            />

            <Button
              type="submit"
              loading={loading}
              aria-busy={loading}
              disabled={segundosBloqueo > 0}
              aria-label={segundosBloqueo > 0
                ? 'Iniciar sesión no disponible durante el bloqueo temporal'
                : undefined}
              className="mt-2 w-full bg-primary-800 hover:bg-primary-900"
              size="lg"
            >
              {segundosBloqueo > 0 ? (
                <>
                  <Clock size={16} aria-hidden="true" />
                  <span aria-hidden="true">Espere {formatearEspera(segundosBloqueo)}</span>
                </>
              ) : (
                <>Iniciar sesión <ArrowRight size={16} /></>
              )}
            </Button>
          </form>

          {process.env.NODE_ENV === 'development' && (
            <div className="mt-6 p-3 bg-neutral-50 rounded-xl border border-neutral-100">
              <p className="text-[11px] text-neutral-600 font-medium mb-2">Credenciales de prueba:</p>
              <div className="text-[11px] text-neutral-600 space-y-0.5">
                <p>Admin: <strong className="text-neutral-600">admin@clinica.com</strong> / <strong className="text-neutral-600">admin123</strong></p>
                <p>Sub: <strong className="text-neutral-600">subadmin@clinica.com</strong> / <strong className="text-neutral-600">admin456</strong></p>
                <p>Dr. Paredes: <strong className="text-neutral-600">dr.paredes@clinica.com</strong> / <strong className="text-neutral-600">especialista123</strong></p>
              </div>
            </div>
          )}
        </div>
        <p className="mt-10 text-center text-xs text-neutral-500 lg:hidden">© {new Date().getFullYear()} Instituto de Neurociencias</p>
      </div>
      </main>
    </div>
  );
}
