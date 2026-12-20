'use client';

import { useEffect, useState, useCallback } from 'react';
import { authApi } from '@/lib/api-client';
import { BACKEND_PASSWORD_MESSAGE, meetsBackendPasswordPolicy, validateRequired, validatePasswordStrength } from '@/lib/validators';
import { Card } from '@/components/ui/card'; import { etiquetaDatoPaciente } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { PasswordStrengthBar } from '@/components/shared/FormField';
import { GestionPasantes } from '@/components/especialistas/GestionPasantes';
import { nombreVisible } from '@/lib/nombres-persona';

export default function MiPerfilPage() {
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'exito' | 'error'; texto: string } | null>(null);

  useEffect(() => { authApi.profile().then(setProfile).catch(console.error).finally(() => setLoading(false)); }, []);

  const passwordStrength = validatePasswordStrength(passwords.newPassword);

  const validateField = useCallback((field: string, value: string): string => {
    let err = '';
    if (field === 'currentPassword') { const r = validateRequired(value, 'Contraseña actual'); if (!r.valid) err = r.message; }
    if (field === 'newPassword') {
      const r = validateRequired(value, 'Nueva contraseña'); if (!r.valid) err = r.message;
      else if (!meetsBackendPasswordPolicy(value)) err = BACKEND_PASSWORD_MESSAGE;
      else { const s = validatePasswordStrength(value); if (s.score < 3) err = 'La contraseña debe alcanzar, como mínimo, un nivel de seguridad medio.'; }
    }
    setFieldErrors((prev) => ({ ...prev, [field]: err })); return err;
  }, []);

  const handleBlur = (f: string, v: string) => { setTouched((p) => ({ ...p, [f]: true })); validateField(f, v); };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setAviso(null);
    setTouched({ currentPassword: true, newPassword: true });
    const e1 = validateField('currentPassword', passwords.currentPassword);
    const e2 = validateField('newPassword', passwords.newPassword);
    if (e1 || e2) return;
    setSaving(true);
    try {
      await authApi.changePassword(passwords.currentPassword, passwords.newPassword);
      setAviso({ tipo: 'exito', texto: 'Contraseña actualizada.' });
      setPasswords({ currentPassword: '', newPassword: '' }); setTouched({}); setFieldErrors({});
    } catch (error) {
      setAviso({ tipo: 'error', texto: error instanceof Error ? error.message : 'No se pudo actualizar la contraseña.' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="flex justify-center py-20"><div className="animate-spin h-8 w-8 border-2 border-primary-500 border-t-transparent rounded-full" /></div>;

  const esp = profile?.especialista;

  return (
    <div className="animate-fade-in">
      <PageHeader title="Mi perfil" />
      <div className="grid items-start gap-6 xl:grid-cols-2">

      {esp?.id && esp.tienePasantes && <div className="xl:col-span-2">
        <GestionPasantes key={esp.id} especialistaId={esp.id} habilitado />
      </div>}

      <Card>
        <h3 className="font-semibold text-neutral-900 pb-3 mb-3 border-b border-neutral-100">Datos personales</h3>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div><span className="text-neutral-500 text-xs">Nombre</span><p className="font-medium text-neutral-800">{nombreVisible(esp ?? {})}</p></div>
          <div><span className="text-neutral-500 text-xs">Identificación</span><p className="font-medium text-neutral-800">{esp?.numeroIdentificacion}</p></div>
          <div><span className="text-neutral-500 text-xs">Género</span><p className="font-medium text-neutral-800">{etiquetaDatoPaciente(esp?.genero)}</p></div>
          <div><span className="text-neutral-500 text-xs">Código del MSP</span><p className="font-medium text-neutral-800">{esp?.codigoMsp}</p></div>
        </div>
      </Card>

      <Card>
        <h3 className="font-semibold text-neutral-900 pb-3 mb-3 border-b border-neutral-100">Datos profesionales</h3>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div><span className="text-neutral-500 text-xs">Especialidad</span><p className="font-medium text-neutral-800">{esp?.especialidad}</p></div>
          <div><span className="text-neutral-500 text-xs">Subespecialidad</span><p className="font-medium text-neutral-800">{esp?.subEspecialidad || '-'}</p></div>
          <div className="col-span-2"><span className="text-neutral-500 text-xs">Título</span><p className="font-medium text-neutral-800">{esp?.tituloProfesional}</p></div>
        </div>
      </Card>

      <Card>
        <h3 className="font-semibold text-neutral-900 pb-3 mb-3 border-b border-neutral-100">Contacto</h3>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div><span className="text-neutral-500 text-xs">Correo institucional</span><p className="font-medium text-neutral-800">{esp?.emailInstitucional}</p></div>
          <div><span className="text-neutral-500 text-xs">Correo personal</span><p className="font-medium text-neutral-800">{esp?.emailPersonal || '-'}</p></div>
          <div><span className="text-neutral-500 text-xs">Teléfono</span><p className="font-medium text-neutral-800">{esp?.telefono}</p></div>
          <div><span className="text-neutral-500 text-xs">Dirección</span><p className="font-medium text-neutral-800">{esp?.direccion}</p></div>
        </div>
      </Card>

      <Card>
        <h3 className="font-semibold text-neutral-900 pb-3 mb-3 border-b border-neutral-100">Lugar de atención</h3>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div><span className="text-neutral-500 text-xs">Sede</span><p className="font-medium text-neutral-800">{esp?.sede}</p></div>
          <div><span className="text-neutral-500 text-xs">Consultorio</span><p className="font-medium text-neutral-800">{esp?.consultorio}</p></div>
        </div>
      </Card>

      <Card>
        <h3 className="font-semibold text-neutral-900 pb-3 mb-3 border-b border-neutral-100">Cambiar contraseña</h3>
        <form onSubmit={handleChangePassword} className="space-y-4 max-w-sm" noValidate>
          <Input type="password" label="Contraseña actual" autoComplete="current-password" required value={passwords.currentPassword}
            onChange={(e) => { setPasswords((p) => ({ ...p, currentPassword: e.target.value })); if (touched.currentPassword) validateField('currentPassword', e.target.value); }}
            onBlur={() => handleBlur('currentPassword', passwords.currentPassword)}
            error={touched.currentPassword ? fieldErrors.currentPassword : ''} />

          <div>
            <Input type="password" label="Nueva contraseña" autoComplete="new-password" aria-describedby="requisitos-nueva-clave" required value={passwords.newPassword}
              onChange={(e) => { setPasswords((p) => ({ ...p, newPassword: e.target.value })); if (touched.newPassword) validateField('newPassword', e.target.value); }}
              onBlur={() => handleBlur('newPassword', passwords.newPassword)}
              error={touched.newPassword ? fieldErrors.newPassword : ''} />
            <p id="requisitos-nueva-clave" className="mt-1 text-xs text-neutral-600">{BACKEND_PASSWORD_MESSAGE}</p>
            {passwords.newPassword.length > 0 && <PasswordStrengthBar score={passwordStrength.score} label={passwordStrength.label} />}
            {passwordStrength.issues.length > 0 && passwords.newPassword.length > 0 && (
              <ul className="mt-1 space-y-0.5">
                {passwordStrength.issues.map((issue, i) => <li key={i} className="text-xs text-neutral-600 flex items-center gap-1"><span aria-hidden="true" className="text-warning-500">●</span> {issue}</li>)}
              </ul>
            )}
          </div>

          <Button type="submit" loading={saving} className="bg-primary-800 hover:bg-primary-900">Actualizar contraseña</Button>
          {aviso && <p role={aviso.tipo === 'error' ? 'alert' : 'status'} className={aviso.tipo === 'error' ? 'text-sm text-danger-700' : 'text-sm text-success-800'}>{aviso.texto}</p>}
        </form>
      </Card>
      </div>
    </div>
  );
}
