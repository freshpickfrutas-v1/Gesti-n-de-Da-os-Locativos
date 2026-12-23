import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Camera,
  CheckCheck,
  ChevronDown,
  ClipboardList,
  CloudUpload,
  LayoutGrid,
  LogOut,
  UserCog,
  UserCircle2,
  Users,
  WifiOff,
} from 'lucide-react';
import { ActiveTab, AppNotification, User } from '../types';
import { NotificationBell } from './NotificationBell';
import { BrandMark } from './ui/BrandMark';

interface NavItem {
  id: ActiveTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

interface AppShellProps {
  currentUser: User;
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  isOnline: boolean;
  offlineQueueCount: number;
  pendingVerificationsCount: number;
  notifications: AppNotification[];
  onMarkNotificationAsRead: (id: string) => void;
  onMarkAllNotificationsAsRead: () => void;
  onSelectNotificationReport: (reportId: string) => void;
  onOpenAccounts: () => void;
  onOpenSync: () => void;
  onSignOut: () => void;
  children: React.ReactNode;
}

const isLevel12 = (u: User) => u.role !== 'operario';

export function navItemsFor(user: User, pendingVerifications: number): NavItem[] {
  if (!isLevel12(user)) {
    return [
      { id: 'danos', label: 'Mis reportes', shortLabel: 'Reportes', icon: ClipboardList },
      { id: 'campo', label: 'Reporte en campo', shortLabel: 'Reportar', icon: Camera },
    ];
  }
  return [
    { id: 'panel', label: 'Panel de supervisión', shortLabel: 'Panel', icon: LayoutGrid },
    { id: 'danos', label: 'Reportes de daños', shortLabel: 'Reportes', icon: ClipboardList },
    { id: 'campo', label: 'Reporte en campo', shortLabel: 'Reportar', icon: Camera },
    {
      id: 'verificacion',
      label: 'Verificación',
      shortLabel: 'Verificar',
      icon: CheckCheck,
      badge: pendingVerifications || undefined,
    },
    { id: 'metricas', label: 'Métricas y costos', shortLabel: 'Métricas', icon: BarChart3 },
    ...(user.role === 'admin'
      ? [{ id: 'equipo' as ActiveTab, label: 'Equipo y roles', shortLabel: 'Equipo', icon: UserCog }]
      : []),
  ];
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

const UserMenu: React.FC<{
  currentUser: User;
  onOpenAccounts: () => void;
  onOpenTeam?: () => void;
  onSignOut: () => void;
  placement: 'up' | 'down';
  variant: 'card' | 'pill';
}> = ({ currentUser, onOpenAccounts, onOpenTeam, onSignOut, placement, variant }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={
          variant === 'card'
            ? 'w-full flex items-center gap-2.5 p-2 rounded-xl hover:bg-[#E6EAF5] transition-colors cursor-pointer text-left'
            : 'flex items-center gap-2 pl-1 pr-2 py-1 rounded-full hover:bg-[#E6EAF5] transition-colors cursor-pointer'
        }
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <span className="w-8 h-8 rounded-full bg-[#E0E6F8] text-[#192563] text-[11px] font-extrabold flex items-center justify-center shrink-0">
          {initials(currentUser.name) || <UserCircle2 className="w-4 h-4" />}
        </span>
        <span className={`min-w-0 ${variant === 'pill' ? 'hidden sm:block' : 'flex-1'}`}>
          <span className="block text-xs font-bold text-[#192563] truncate max-w-[150px]">
            {currentUser.name}
          </span>
          {variant === 'card' && (
            <span className="block text-[10px] text-slate-500 truncate">
              {currentUser.roleLabel}
            </span>
          )}
        </span>
        <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
      </button>

      {open && (
        <div
          role="menu"
          className={`absolute z-40 ${
            placement === 'up' ? 'bottom-full mb-2 left-0' : 'top-full mt-2 right-0'
          } w-56 bg-white rounded-2xl border border-[#E2E8F0] shadow-xl p-1.5`}
        >
          <div className="px-3 py-2 border-b border-[#EEF1F6] mb-1">
            <p className="text-xs font-extrabold text-[#192563] truncate">{currentUser.name}</p>
            <p className="text-[10px] text-slate-500 truncate">
              {currentUser.roleLabel}
              {currentUser.email ? ` · ${currentUser.email}` : ''}
            </p>
          </div>
          {onOpenTeam && currentUser.role === 'admin' && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onOpenTeam();
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-[#F5F7FB] cursor-pointer"
            >
              <UserCog className="w-4 h-4 text-[#213182]" />
              Equipo y roles
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onOpenAccounts();
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-[#F5F7FB] cursor-pointer"
          >
            <Users className="w-4 h-4 text-[#213182]" />
            {currentUser.role === 'admin' ? 'Mi perfil y ajustes' : 'Mi cuenta'}
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onSignOut();
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Cerrar sesión
          </button>
        </div>
      )}
    </div>
  );
};

export const AppShell: React.FC<AppShellProps> = ({
  currentUser,
  activeTab,
  onSelectTab,
  isOnline,
  offlineQueueCount,
  pendingVerificationsCount,
  notifications,
  onMarkNotificationAsRead,
  onMarkAllNotificationsAsRead,
  onSelectNotificationReport,
  onOpenAccounts,
  onOpenSync,
  onSignOut,
  children,
}) => {
  const items = navItemsFor(currentUser, pendingVerificationsCount);
  // En el celular, "Reportar" va al centro como botón grande.
  const mobileItems = items.filter((i) => i.id !== 'campo' && i.id !== 'equipo');
  const half = Math.ceil(mobileItems.length / 2);
  const mobileLeft = mobileItems.slice(0, half);
  const mobileRight = mobileItems.slice(half);

  const offlineNotice = (!isOnline || offlineQueueCount > 0) && (
    <button
      type="button"
      onClick={offlineQueueCount > 0 && isOnline ? onOpenSync : undefined}
      className={`flex items-center gap-2 text-[11px] font-semibold ${
        offlineQueueCount > 0 && isOnline ? 'cursor-pointer hover:underline' : 'cursor-default'
      } ${isOnline ? 'text-[#213182]' : 'text-[#B4471A]'}`}
    >
      {isOnline ? <CloudUpload className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
      {isOnline
        ? `${offlineQueueCount} en cola offline · subir`
        : `Modo offline${offlineQueueCount ? ` · ${offlineQueueCount} en cola` : ''}`}
    </button>
  );

  const bell = (
    <NotificationBell
      notifications={notifications}
      onMarkAsRead={onMarkNotificationAsRead}
      onMarkAllAsRead={onMarkAllNotificationsAsRead}
      onSelectReport={onSelectNotificationReport}
    />
  );

  return (
    <div className="min-h-screen bg-[#F5F7FB] text-[#192563] font-['Plus_Jakarta_Sans',sans-serif] md:flex overflow-x-hidden">
      {/* Menú lateral (computador) */}
      <aside className="no-print hidden md:flex md:flex-col w-60 lg:w-64 shrink-0 border-r border-[#E2E8F0] bg-[#F5F7FB] sticky top-0 h-screen">
        <div className="px-5 pt-6 pb-4">
          <BrandMark />
          <div className="mt-4 pt-3 border-t border-[#E2E8F0] text-[13px] font-bold text-[#192563]">
            Asistente Finca
          </div>
        </div>
        <nav className="px-3 space-y-1 flex-1" aria-label="Secciones">
          {items.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                id={`tab-${item.id}`}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#E0E6F8] text-[#192563]'
                    : 'text-slate-700 hover:bg-[#E6EAF5]'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span className="flex-1 text-left">{item.label}</span>
                {item.badge ? (
                  <span className="min-w-5 h-5 px-1.5 rounded-full bg-[#D9662B] text-white text-[10px] font-bold flex items-center justify-center">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
        <div className="px-4 pb-2">{offlineNotice}</div>
        <div className="px-3 pb-4 pt-2 border-t border-[#E2E8F0]">
          <UserMenu
            currentUser={currentUser}
            onOpenAccounts={onOpenAccounts}
            onSignOut={onSignOut}
            placement="up"
            variant="card"
          />
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Barra superior */}
        <header className="no-print sticky top-0 z-30 bg-[#F5F7FB]/95 backdrop-blur-sm border-b border-[#E2E8F0] md:border-b-0">
          <div className="h-14 md:h-16 px-3 sm:px-5 lg:px-8 flex items-center justify-between gap-3">
            <div className="md:hidden min-w-0">
              <BrandMark compact />
            </div>
            <div className="hidden md:block" />
            <div className="flex items-center gap-1.5 sm:gap-3">
              <div className="md:hidden">{offlineNotice}</div>
              {bell}
              <span className="hidden sm:block w-px h-6 bg-[#E2E8F0]" aria-hidden />
              <UserMenu
                currentUser={currentUser}
                onOpenAccounts={onOpenAccounts}
                onOpenTeam={() => onSelectTab('equipo')}
                onSignOut={onSignOut}
                placement="down"
                variant="pill"
              />
            </div>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1200px] mx-auto px-3 sm:px-5 lg:px-8 pt-3 md:pt-0 pb-28 md:pb-10">
          {children}
        </main>
      </div>

      {/* Barra inferior (celular) */}
      <nav
        className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-[#E2E8F0] pb-[env(safe-area-inset-bottom)]"
        aria-label="Secciones"
      >
        <div className="h-16 grid grid-flow-col auto-cols-fr items-stretch">
          {[...mobileLeft, null, ...mobileRight].map((item, idx) => {
            if (item === null) {
              const active = activeTab === 'campo';
              return (
                <div key="campo" className="flex items-center justify-center">
                  <button
                    type="button"
                    id="tab-campo-mobile"
                    onClick={() => onSelectTab('campo')}
                    className={`-mt-6 w-14 h-14 rounded-2xl shadow-lg flex flex-col items-center justify-center text-white cursor-pointer transition-transform active:scale-95 ${
                      active ? 'bg-[#192563]' : 'bg-[#213182]'
                    }`}
                    aria-label="Reporte en campo"
                  >
                    <Camera className="w-6 h-6" />
                  </button>
                </div>
              );
            }
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id ?? idx}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold cursor-pointer ${
                  active ? 'text-[#213182]' : 'text-slate-500'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                <Icon className="w-5 h-5" />
                {item.shortLabel}
                {item.badge ? (
                  <span className="absolute top-2 right-[22%] min-w-4 h-4 px-1 rounded-full bg-[#D9662B] text-white text-[9px] flex items-center justify-center">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
