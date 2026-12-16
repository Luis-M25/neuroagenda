'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { getUser, logout, hasPermission } from '@/lib/auth';
import {
  LayoutDashboard, Users, UserCog, Stethoscope, Clock, FileText,
  Settings, LogOut, Menu, X, ClipboardList, MapPin, Building2,
  ChevronDown, HeartPulse, CalendarDays, PanelLeftClose, PanelLeft,
  ShieldCheck, BadgeDollarSign, BarChart3, Share2, CalendarCheck, CalendarOff,
  DoorOpen, ListChecks, Tags, Ban, SlidersHorizontal, ClipboardCheck,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ROUTES } from '@/lib/routes';

interface SidebarLinkBase {
  label: string;
  icon: React.ElementType;
  permiso?: string;
  /** Opción propia de otro rol (admisión, portería, auditoría): el administrador no la ve en su menú. */
  soloOtrosRoles?: boolean;
}

interface SidebarLinkItem extends SidebarLinkBase {
  href: string;
}

interface SidebarLinkGroup extends SidebarLinkBase {
  key: string;
  items: SidebarLinkItem[];
}

type SidebarLink = SidebarLinkItem | SidebarLinkGroup;

export function Sidebar({ campana }: { campana?: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const pathname = usePathname();
  const router = useRouter();
  const user = getUser();
  const isEspecialista = user?.rol === 'ESPECIALISTA';
  const isEnfermero = user?.rol === 'ENFERMERO';
  const isAuditor = user?.rol === 'AUDITOR';
  const isPortero = user?.rol === 'PORTERO';
  const isAdmision = user?.rol === 'ADMISION';
  const puedeConfigurarCatalogo = [user?.rol, ...(user?.roles ?? [])].some((rol) => rol === 'ADMISION' || rol === 'ADMISION_PRINCIPAL');

  const toggleGroup = (key: string) => {
    setExpandedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const adminLinks: SidebarLink[] = [
    { href: ROUTES.admin.dashboard, label: 'Panel principal', icon: LayoutDashboard },
    {
      icon: Stethoscope, label: 'Especialistas', key: 'especialistas',
      permiso: 'verEspecialistas',
      items: [
        { href: ROUTES.admin.especialistas, label: 'Listado', icon: Users, permiso: 'verEspecialistas' },
        { href: ROUTES.admin.especialidades, label: 'Especialidades', icon: Tags, permiso: 'verEspecialistas' },
        { href: ROUTES.admin.horarios, label: 'Horarios', icon: Clock, permiso: 'verEspecialistas' },
        { href: ROUTES.admin.bloquesEspecialidad, label: 'Bloques por especialidad', icon: CalendarOff, permiso: 'bloquearEspecialistaGrupal' },
        { href: ROUTES.admin.bloquesGrupales, label: 'Bloques grupales', icon: CalendarOff, permiso: 'bloquearEspecialistaGrupal' },
        { href: ROUTES.admin.bloquesIndividuales, label: 'Bloques individuales', icon: Ban, permiso: 'bloquearEspecialistaGrupal' },
      ],
    },
    { href: ROUTES.admin.pacientes, label: 'Pacientes', icon: Users, permiso: 'verPacientes' },
    { href: ROUTES.admin.citas, label: 'Citas', icon: CalendarCheck, permiso: 'verTodasCitas' },
    { href: ROUTES.admin.admision, label: 'Admisión', icon: ClipboardList, permiso: 'verTodasCitas', soloOtrosRoles: true },
    { href: ROUTES.admin.derivaciones, label: 'Derivaciones', icon: Share2, permiso: 'verTodasCitas' },
    { href: ROUTES.admin.feriados, label: 'Feriados', icon: CalendarOff, permiso: 'verEspecialistas' },
    { href: ROUTES.admin.porteroAdmin, label: 'Control de portería', icon: DoorOpen, permiso: 'verTodasCitas', soloOtrosRoles: true },
    { href: ROUTES.admin.calendario, label: 'Calendario', icon: CalendarDays, permiso: 'verCalendario' },
    {
      icon: Building2, label: 'Sedes', key: 'sedes', permiso: 'verEspecialistas',
      items: [
        { href: ROUTES.admin.consultorios, label: 'Consultorios', icon: DoorOpen, permiso: 'verEspecialistas' },
        { href: ROUTES.admin.sedes, label: 'Sedes', icon: MapPin, permiso: 'verEspecialistas' },
      ],
    },
    { href: ROUTES.admin.admins, label: 'Administradores', icon: UserCog, permiso: 'gestionarAdmins' },
    { href: ROUTES.admin.auditoria, label: 'Auditoría', icon: ListChecks },
    { href: ROUTES.admin.permisos, label: 'Permisos', icon: ShieldCheck, permiso: 'gestionarPermisos' },
    { href: ROUTES.auditor.dashboard, label: 'Auditoría HC', icon: ClipboardCheck, permiso: 'revisar_hce', soloOtrosRoles: true },
    { href: ROUTES.admin.seguros, label: 'Seguros', icon: BadgeDollarSign },
    { href: ROUTES.admin.reportes, label: 'Reportes', icon: BarChart3, permiso: 'verReportes' },
    {
      key: 'hce', label: 'HCE', icon: HeartPulse, permiso: 'verHistoriaClinica',
      items: [
        { href: ROUTES.admin.hceEspecialistas, label: 'Especialistas', icon: Stethoscope, permiso: 'verHistoriaClinica' },
        { href: ROUTES.admin.hceConfiguracion, label: 'Configuración', icon: SlidersHorizontal, permiso: puedeConfigurarCatalogo ? undefined : 'gestionarModulosHCE' },
      ],
    },
  ];

  const especialistaLinks: SidebarLink[] = [
    { href: ROUTES.especialista.dashboard, label: 'Panel principal', icon: LayoutDashboard },
    { href: ROUTES.especialista.misCitas, label: 'Mis citas', icon: CalendarCheck },
    { href: ROUTES.especialista.miPerfil, label: 'Mi perfil', icon: Settings },
    { href: ROUTES.especialista.miHorario, label: 'Mi horario', icon: Clock },
    { href: ROUTES.especialista.hce, label: 'Historia clínica', icon: FileText },
    { href: ROUTES.especialista.derivaciones, label: 'Derivaciones', icon: Share2 },
  ];

  const enfermeroLinks: SidebarLink[] = [
    { href: ROUTES.enfermero.dashboard, label: 'Triaje', icon: HeartPulse },
  ];

  const auditorLinks: SidebarLink[] = [
    { href: ROUTES.auditor.dashboard, label: 'Auditoría HC', icon: ClipboardCheck },
  ];

  const porteroLinks: SidebarLink[] = [
    { href: ROUTES.portero.root, label: 'Búsqueda de pacientes', icon: Users },
    { href: ROUTES.admin.porteroAdmin, label: 'Control de citas del día', icon: DoorOpen },
  ];

  const isActive = (href: string) => {
    if (href === ROUTES.admin.dashboard) return pathname === ROUTES.admin.dashboard;
    if (href === ROUTES.especialista.dashboard) return pathname === ROUTES.especialista.dashboard;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const isGroupActive = (items: { href: string }[]) => items.some((item) => isActive(item.href));

  const handleLogout = () => { logout(); router.replace(ROUTES.login); };

  const links = isEspecialista
    ? especialistaLinks
    : isEnfermero
      ? enfermeroLinks
      : isAuditor
        ? auditorLinks
        : isPortero
          ? porteroLinks
          : adminLinks;
  const isVisibleToUser = (link: SidebarLinkItem) => {
    if (link.permiso && !hasPermission(link.permiso)) return false;
    // Admisión, Control de portería y Auditoría HC: solo para el personal de Admisión (no administrador ni Admisión principal).
    if (link.soloOtrosRoles && !(user?.rol === 'ADMISION' || user?.roles?.includes('ADMISION'))) return false;
    if (isAdmision && !link.permiso && link.href !== ROUTES.admin.dashboard) return false;
    return true;
  };

  const renderLink = (link: SidebarLinkItem) => {
    const active = isActive(link.href);
    const Icon = link.icon;
    return (
      <Link
        key={link.href}
        href={link.href}
        aria-current={active ? 'page' : undefined}
        onClick={() => setMobileOpen(false)}
        title={collapsed ? link.label : undefined}
        className={cn(
          'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-150',
          collapsed && 'justify-center px-2',
          active
             ? 'bg-primary-50 text-primary-800 font-medium'
             : 'text-neutral-600 hover:bg-neutral-50 hover:text-neutral-800',
        )}
      >
        <Icon aria-hidden="true" size={18} strokeWidth={1.75} className={cn('shrink-0', active ? 'text-primary-600' : 'text-neutral-500')} />
        {!collapsed && <span className="flex-1 truncate">{link.label}</span>}
      </Link>
    );
  };

  const renderGroup = (link: SidebarLinkGroup) => {
    const visibleItems = link.items.filter((item: SidebarLinkItem) => !item.permiso || hasPermission(item.permiso));
    if (visibleItems.length === 0) return null;
    const groupOpen = expandedGroups[link.key] ?? isGroupActive(link.items);
    const groupActive = isGroupActive(link.items);
    const Icon = link.icon;

    return (
      <div key={link.key}>
        <button
          type="button"
          aria-expanded={!collapsed && groupOpen}
          onClick={() => { if (collapsed) { setCollapsed(false); setExpandedGroups(prev => ({ ...prev, [link.key]: true })); } else toggleGroup(link.key); }}
          title={collapsed ? link.label : undefined}
          className={cn(
            'flex items-center gap-3 px-3 py-2.5 w-full rounded-xl text-sm transition-all duration-150 text-left',
            collapsed && 'justify-center px-2',
             groupActive ? 'bg-primary-50 text-primary-800 font-medium' : 'text-neutral-600 hover:bg-neutral-50 hover:text-neutral-800',
          )}
        >
          <Icon aria-hidden="true" size={18} strokeWidth={1.75} className={cn('shrink-0', groupActive ? 'text-primary-600' : 'text-neutral-500')} />
          {!collapsed && (
            <>
              <span className="flex-1">{link.label}</span>
              <ChevronDown size={14} className={cn('text-neutral-400 transition-transform duration-200', groupOpen && 'rotate-180')} />
            </>
          )}
        </button>
        {!collapsed && groupOpen && (
          <div>
            <div className="ml-4 mt-0.5 mb-0.5 space-y-0.5 border-l-2 border-neutral-100 pl-3">
              {visibleItems.map((item: SidebarLinkItem) => {
                const itemActive = isActive(item.href);
                const ItemIcon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={itemActive ? 'page' : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      'flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors',
                       itemActive ? 'bg-primary-50 text-primary-800 font-medium' : 'text-neutral-600 hover:text-neutral-800 hover:bg-neutral-50',
                    )}
                  >
                    <ItemIcon aria-hidden="true" size={16} strokeWidth={1.75} className="shrink-0" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {mobileOpen && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm z-40 lg:hidden" onClick={() => setMobileOpen(false)} />
      )}

      <button
        type="button"
        onClick={() => { setCollapsed(false); setMobileOpen(!mobileOpen); }}
        aria-label={mobileOpen ? 'Cerrar menú' : 'Abrir menú'}
        aria-expanded={mobileOpen}
        aria-controls="navegacion-principal"
        className="fixed top-1.5 left-3 z-50 lg:hidden bg-white p-2.5 rounded-xl border border-neutral-200"
      >
        {mobileOpen ? <X size={20} className="text-neutral-700" /> : <Menu size={20} className="text-neutral-700" />}
      </button>

      <aside id="navegacion-principal" className={cn(
        'fixed left-0 top-0 z-40 flex h-dvh max-w-[85vw] shrink-0 flex-col border-r border-neutral-100 bg-white pt-12 transition-transform duration-200',
        collapsed ? 'w-60 lg:w-[68px]' : 'w-60',
        mobileOpen ? 'visible translate-x-0' : 'invisible -translate-x-full',
        'lg:visible lg:sticky lg:z-30 lg:translate-x-0 lg:pt-0',
      )}>
        <div className={cn('border-b border-neutral-100 flex items-center gap-1', collapsed ? 'flex-col justify-center px-2 py-3' : 'px-3 py-2')}>
          {collapsed ? (
            <div className="w-9 h-9 rounded-lg bg-primary-50 flex items-center justify-center">
              <span className="text-xs font-bold text-primary-800">IN</span>
            </div>
          ) : (
            <Link href={isEspecialista ? ROUTES.especialista.dashboard : isEnfermero ? ROUTES.enfermero.dashboard : isAuditor ? ROUTES.auditor.dashboard : isPortero ? ROUTES.portero.root : ROUTES.admin.dashboard} className="block w-full">
              <Image src="/images/logo-color.png" alt="Logo" width={200} height={50} className="object-contain w-full h-auto" priority />
            </Link>
          )}
          {campana}
        </div>

        <nav aria-label="Navegación principal" className="flex-1 overflow-y-auto px-2 py-3 space-y-0.5 scrollbar-thin">
          {links.filter((link) => 'key' in link
            ? (link.key === 'hce' && puedeConfigurarCatalogo) ||
              ((!link.permiso || hasPermission(link.permiso)) && (!isAdmision || !!link.permiso))
            : isVisibleToUser(link)
          ).map((link) =>
            'key' in link ? renderGroup(link as SidebarLinkGroup) : renderLink(link as SidebarLinkItem)
          )}
        </nav>

        <div className="border-t border-neutral-100 p-2 space-y-1">
          {!collapsed && (
            <div className="px-2 py-2 rounded-lg bg-neutral-50 mb-1">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-primary-100 flex items-center justify-center shrink-0">
                  <span className="text-[11px] font-bold text-primary-900 uppercase">{user?.email?.charAt(0) || '?'}</span>
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-neutral-700 truncate">{user?.email}</p>
                  <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium bg-primary-50 text-primary-800">
                    {isEspecialista ? 'Especialista' : isEnfermero ? 'Enfermería' : isAuditor ? 'Auditoría' : isPortero ? 'Portería' : user?.rol === 'ADMIN' ? 'Administrador' : user?.rol === 'ADMISION_PRINCIPAL' ? 'Admisión principal' : 'Admisión'}
                  </span>
                </div>
              </div>
            </div>
          )}
          <button
            onClick={handleLogout}
            title="Cerrar sesión"
            className={cn(
              'flex items-center gap-3 w-full rounded-xl text-sm font-medium transition-all duration-150',
              collapsed ? 'justify-center px-2 py-2 text-neutral-600 hover:text-danger-700 hover:bg-danger-50' : 'px-3 py-2 text-neutral-600 hover:text-danger-700 hover:bg-danger-50',
            )}
          >
            <LogOut size={18} />
            {!collapsed && <span>Cerrar sesión</span>}
          </button>
          <button
            onClick={() => { setMobileOpen(false); setCollapsed(!collapsed); }}
            className={cn(
              'hidden lg:flex items-center gap-3 w-full rounded-xl text-sm text-neutral-600 hover:text-neutral-800 hover:bg-neutral-50 transition-all duration-150',
              collapsed ? 'justify-center px-2 py-2' : 'px-3 py-2',
            )}
            title={collapsed ? 'Expandir menú' : 'Contraer menú'}
          >
            {collapsed ? <PanelLeft size={18} /> : <PanelLeftClose size={18} />}
            {!collapsed && <span>Colapsar</span>}
          </button>
        </div>
      </aside>
    </>
  );
}
