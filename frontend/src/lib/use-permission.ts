'use client';

import { toast } from 'sonner';
import { hasPermission } from '@/lib/auth';

const PERMISO_LABELS: Record<string, string> = {
  ver_especialistas: 'ver especialistas',
  crear_especialista: 'crear especialistas',
  editar_especialista: 'editar especialistas',
  deshabilitar_especialista: 'deshabilitar especialistas',
  bloqueo_grupal_especialistas: 'gestionar bloqueos grupales',
  bloqueo_por_especialidad: 'gestionar bloqueos por especialidad',
  configurar_bloqueos_especialista: 'gestionar bloqueos individuales',
  ver_pacientes: 'ver pacientes',
  crear_paciente: 'crear pacientes',
  editar_paciente: 'editar pacientes',
  ver_inasistencias: 'ver inasistencias',
  bloquear_paciente: 'bloquear pacientes',
  ver_todas_las_citas: 'ver citas',
  crear_cita: 'crear citas',
  editar_cita: 'editar citas',
  cancelar_cita: 'cancelar citas',
  reagendar_cita: 'reagendar citas',
  marcar_no_asistio: 'marcar no asistió',
  ver_calendario: 'ver calendario',
  ver_reportes: 'ver reportes',
  gestionar_administradores: 'gestionar administradores',
  gestionar_permisos: 'gestionar permisos',
  ver_hce: 'ver historias clínicas',
  editar_hce: 'editar historias clínicas',
  gestionar_modulos_hce: 'gestionar módulos HCE',
};

function canAccess(permiso: string): boolean {
  return hasPermission(permiso);
}

export function requirePermission(permiso: string): boolean {
  if (!hasPermission(permiso)) {
    const label = PERMISO_LABELS[permiso] || permiso;
    toast.error(`No tiene permiso para ${label}`);
    return false;
  }
  return true;
}
