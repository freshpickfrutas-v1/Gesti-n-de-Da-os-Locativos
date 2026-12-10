import React, { useEffect, useState } from 'react';
import { StaffCarnetsPanel } from './StaffCarnetsPanel';
import {
  AlertCircle,
  Briefcase,
  Camera,
  CheckCircle2,
  Cloud,
  Crown,
  Film,
  HardHat,
  LogOut,
  Plus,
  ShieldCheck,
  Trash2,
  User as UserIcon,
  UserPlus,
  X,
} from 'lucide-react';
import {
  COMPANY_LOGO_URL,
  COMPANY_NAME,
  HIERARCHY_TIER_INFO,
  MOCK_USERS,
} from '../data/seedData';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  createAccountInviteInCloud,
  deleteAccountInviteInCloud,
  toggleUserActiveInCloud,
  updateUserRoleInCloud,
} from '../services/cloudDb';
import {
  AccountInvite,
  HierarchyLevel,
  MediaCloudConfig,
  OperarioRosterEntry,
  User,
  UserRole,
} from '../types';

interface HierarchyModalProps {
  currentUser: User;
  isCloudAuthenticated: boolean;
  cloudUsers: User[];
  cloudInvites: AccountInvite[];
  operarioRoster: OperarioRosterEntry[];
  mediaConfig: MediaCloudConfig;
  onSaveMediaConfig: (config: MediaCloudConfig) => Promise<void>;
  onSelectUser: (user: User) => void;
  onOpenLoginModal: () => void;
  onSignOut: () => Promise<void>;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

export const HierarchyModal: React.FC<HierarchyModalProps> = ({
  currentUser,
  isCloudAuthenticated,
  cloudUsers,
  cloudInvites,
  operarioRoster,
  mediaConfig,
  onSaveMediaConfig,
  onSelectUser,
  onOpenLoginModal,
  onSignOut,
  onNotify,
  onClose,
}) => {
  const levels: HierarchyLevel[] = [1, 2, 3];
  const canManageAccounts = isCloudAuthenticated && currentUser.role === 'admin';
  const [activeSection, setActiveSection] = useState<
    'perfil' | 'cuentas' | 'videos'
  >(canManageAccounts ? 'cuentas' : 'perfil');

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('supervisor');
  const [inviteDept, setInviteDept] = useState('Supervisión de Finca');

  const [submitting, setSubmitting] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);

  const [cloudName, setCloudName] = useState(mediaConfig.cloudName);
  const [uploadPreset, setUploadPreset] = useState(mediaConfig.uploadPreset);
  const [savingMedia, setSavingMedia] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);

  useEffect(() => {
    setCloudName(mediaConfig.cloudName);
    setUploadPreset(mediaConfig.uploadPreset);
  }, [mediaConfig.cloudName, mediaConfig.uploadPreset]);

  const handleSaveCloudinary = async (enableVideos: boolean) => {
    setMediaError(null);
    setSavingMedia(true);
    try {
      await onSaveMediaConfig({
        videosEnabled: enableVideos,
        cloudName: cloudName.trim().toLowerCase(),
        uploadPreset: uploadPreset.trim(),
      });
      onNotify(
        enableVideos
          ? 'Videos en la nube activados con Cloudinary para todo el equipo.'
          : 'Modo Solo Fotos activado en toda la plataforma.'
      );
    } catch (err) {
      setMediaError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar la configuración de video.'
      );
    } finally {
      setSavingMedia(false);
    }
  };

  const getRoleIcon = (role: UserRole) => {
    switch (role) {
      case 'admin':
        return <Crown className="w-4 h-4 text-[#213182]" />;
      case 'gerente':
        return <Briefcase className="w-4 h-4 text-[#213182]" />;
      case 'supervisor':
        return <ShieldCheck className="w-4 h-4 text-[#46922B]" />;
      case 'operario':
        return <HardHat className="w-4 h-4 text-amber-700" />;
    }
  };

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim() || !inviteName.trim()) return;
    setAccountError(null);
    setSubmitting(true);
    try {
      await createAccountInviteInCloud(currentUser, {
        email: inviteEmail.trim(),
        name: inviteName.trim(),
        role: inviteRole,
        department: inviteDept.trim() || 'Finca Matriz',
      });
      onNotify(`Autorización guardada para ${inviteEmail.trim()}.`);
      setInviteEmail('');
      setInviteName('');
    } catch (err) {
      setAccountError(
        err instanceof Error ? err.message : 'No se pudo guardar la invitación.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleUserActive = async (targetUser: User) => {
    setAccountError(null);
    try {
      await toggleUserActiveInCloud(targetUser);
      onNotify(
        `Cuenta de ${targetUser.name} ${
          targetUser.active === false ? 'activada' : 'desactivada'
        }.`
      );
    } catch (err) {
      setAccountError(
        err instanceof Error
          ? err.message
          : 'No se pudo actualizar el estado de la cuenta.'
      );
    }
  };

  const handleDeleteInvite = async (inv: AccountInvite) => {
    setAccountError(null);
    try {
      await deleteAccountInviteInCloud(inv.id);
      onNotify(`Autorización revocada para ${inv.email}.`);
    } catch (err) {
      setAccountError(
        err instanceof Error
          ? err.message
          : 'No se pudo revocar la autorización.'
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-t-3xl sm:rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden border border-slate-200 max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 mb-1 shrink-0" />

        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={COMPANY_LOGO_URL}
              alt={COMPANY_NAME}
              className="h-9 w-11 object-contain rounded-lg border border-slate-200 p-0.5 bg-white shrink-0"
            />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-[#213182] font-['Outfit'] truncate">
                Cuentas y Perfiles
              </h2>
              <p className="text-xs text-slate-500 truncate">{COMPANY_NAME}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-4 sm:px-6 pt-3 pb-2 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            {canManageAccounts && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveSection('cuentas')}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                    activeSection === 'cuentas'
                      ? 'bg-[#213182] text-white'
                      : 'bg-white text-slate-700 border border-slate-200'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Administrar Cuentas</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSection('videos')}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                    activeSection === 'videos'
                      ? 'bg-[#213182] text-white'
                      : 'bg-white text-slate-700 border border-slate-200'
                  }`}
                >
                  <Film className="w-3.5 h-3.5" />
                  <span>Videos (Cloudinary)</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setActiveSection('perfil')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                activeSection === 'perfil'
                  ? 'bg-[#213182] text-white'
                  : 'bg-white text-slate-700 border border-slate-200'
              }`}
            >
              <UserIcon className="w-3.5 h-3.5" />
              <span>
                {isCloudAuthenticated ? 'Mi Perfil' : 'Perfiles de Prueba'}
              </span>
            </button>
          </div>

          {isCloudAuthenticated ? (
            <button
              type="button"
              onClick={async () => {
                await onSignOut();
                onClose();
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100 flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Cerrar sesión</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenLoginModal();
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold bg-[#213182] text-white hover:bg-[#192563] flex items-center gap-1.5 cursor-pointer"
            >
              <Cloud className="w-3.5 h-3.5" />
              <span>Iniciar sesión nube</span>
            </button>
          )}
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto space-y-5">
          {activeSection === 'cuentas' && canManageAccounts ? (
            <div className="space-y-6">
              {accountError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{accountError}</span>
                </div>
              )}

              <form
                onSubmit={handleCreateInvite}
                className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
              >
                <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                  1. Autorizar Cuenta Google (Administración, Gerencia y
                  Supervisión)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    required
                    type="text"
                    value={inviteName}
                    onChange={(e) => setInviteName(e.target.value)}
                    placeholder="Nombre completo"
                    className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                  />
                  <input
                    required
                    type="email"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="correo@gmail.com"
                    className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                  />
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as UserRole)}
                    className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
                  >
                    <option value="gerente">Gerente</option>
                    <option value="supervisor">Supervisor</option>
                    <option value="admin">Administrador</option>
                  </select>
                  <input
                    type="text"
                    value={inviteDept}
                    onChange={(e) => setInviteDept(e.target.value)}
                    placeholder="Área o Finca"
                    className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#213182] hover:bg-[#192563] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Guardar Autorización Google</span>
                </button>
              </form>

              <StaffCarnetsPanel
                currentUser={currentUser}
                operarioRoster={operarioRoster}
                onNotify={onNotify}
              />

              {cloudUsers.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-slate-700">
                    Cuentas Registradas en Nube ({cloudUsers.length})
                  </h4>
                  <div className="space-y-2">
                    {cloudUsers.map((u) => {
                      const isMainAdmin =
                        u.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL;
                      const isUserActive = u.active !== false;
                      return (
                        <div
                          key={u.id}
                          className="p-3 rounded-xl border border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-slate-900 truncate">
                              {u.name}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {u.employeeCode
                                ? `Código: ${u.employeeCode}`
                                : u.email}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <select
                              value={u.role}
                              disabled={isMainAdmin}
                              onChange={(e) =>
                                void updateUserRoleInCloud(
                                  u,
                                  e.target.value as UserRole
                                )
                              }
                              className="min-h-[34px] px-2 py-1 rounded-lg border border-slate-300 text-xs font-semibold bg-slate-50 disabled:opacity-60"
                            >
                              <option value="admin">Administrador</option>
                              <option value="gerente">Gerente</option>
                              <option value="supervisor">Supervisor</option>
                              <option value="operario">Operario</option>
                            </select>
                            {!isMainAdmin && (
                              <button
                                type="button"
                                onClick={() => void handleToggleUserActive(u)}
                                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                                  isUserActive
                                    ? 'bg-[#EDF7E8] text-[#33701D] hover:bg-[#E1F2D9]'
                                    : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                                }`}
                              >
                                {isUserActive ? 'Activo' : 'Inactivo'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {cloudInvites.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-slate-700">
                    Correos Google Pre-autorizados ({cloudInvites.length})
                  </h4>
                  <div className="space-y-1.5">
                    {cloudInvites.map((inv) => (
                      <div
                        key={inv.id}
                        className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between text-xs gap-2"
                      >
                        <span className="font-semibold text-slate-800 truncate">
                          {inv.name} ({inv.email})
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="px-2 py-0.5 rounded-md bg-[#EEF1FA] text-[#213182] font-bold text-[11px]">
                            {inv.roleLabel}
                          </span>
                          <button
                            type="button"
                            title="Revocar autorización"
                            onClick={() => void handleDeleteInvite(inv)}
                            className="p-1.5 rounded-lg text-rose-700 hover:bg-rose-100 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            </div>
          ) : activeSection === 'videos' && canManageAccounts ? (
            <div className="space-y-4">
              {mediaError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{mediaError}</span>
                </div>
              )}

              <div
                className={`p-4 rounded-2xl border ${
                  mediaConfig.videosEnabled &&
                  mediaConfig.cloudName &&
                  mediaConfig.uploadPreset
                    ? 'bg-[#EDF7E8] border-[#46922B]/30'
                    : 'bg-[#EEF1FA] border-[#213182]/20'
                }`}
              >
                <div className="flex items-start gap-3">
                  <span className="p-2 rounded-xl bg-white border border-slate-200 shrink-0">
                    {mediaConfig.videosEnabled &&
                    mediaConfig.cloudName &&
                    mediaConfig.uploadPreset ? (
                      <Film className="w-5 h-5 text-[#46922B]" />
                    ) : (
                      <Camera className="w-5 h-5 text-[#213182]" />
                    )}
                  </span>
                  <div className="space-y-1">
                    <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                      {mediaConfig.videosEnabled &&
                      mediaConfig.cloudName &&
                      mediaConfig.uploadPreset
                        ? 'Estado actual: Videos Activos con Cloudinary'
                        : 'Estado actual: Modo Solo Fotos en la Nube (Gratis)'}
                    </h3>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {mediaConfig.videosEnabled &&
                      mediaConfig.cloudName &&
                      mediaConfig.uploadPreset
                        ? 'Todo el equipo puede grabar y subir videos visibles desde cualquier celular o computador.'
                        : 'Las fotografías se comprimen y sincronizan entre todos los dispositivos sin costo. Si deseas permitir videos en campo sin usar tarjeta en Firebase, conecta una cuenta gratuita de Cloudinary abajo.'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <h4 className="text-xs font-extrabold text-slate-900">
                  Conectar Cloudinary Gratis (Sin Tarjeta de Crédito)
                </h4>
                <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-700">
                  <li>
                    Crea una cuenta gratuita en{' '}
                    <span className="font-bold text-[#213182]">
                      cloudinary.com
                    </span>{' '}
                    (plan Free, 25 GB de espacio y ancho de banda mensual sin tarjeta).
                  </li>
                  <li>
                    En el panel principal, copia tu{' '}
                    <strong>Cloud Name</strong> (ej: <code>andean-fruit</code>).
                  </li>
                  <li>
                    Ve a <strong>Settings → Upload → Upload presets → Add upload preset</strong>, selecciona{' '}
                    <strong>Signing Mode: Unsigned</strong>, guarda y copia el nombre del preset.
                  </li>
                </ol>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Cloud Name (Cloudinary)
                    </label>
                    <input
                      type="text"
                      value={cloudName}
                      onChange={(e) =>
                        setCloudName(e.target.value.toLowerCase())
                      }
                      placeholder="ej: dxyz123abc"
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Upload Preset (Unsigned)
                    </label>
                    <input
                      type="text"
                      value={uploadPreset}
                      onChange={(e) => setUploadPreset(e.target.value)}
                      placeholder="ej: andean_videos"
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={savingMedia}
                    onClick={() => void handleSaveCloudinary(true)}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#46922B] hover:bg-[#33701D] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Film className="w-4 h-4" />
                    <span>
                      {savingMedia
                        ? 'Guardando...'
                        : 'Guardar y Activar Videos'}
                    </span>
                  </button>

                  {mediaConfig.videosEnabled && (
                    <button
                      type="button"
                      disabled={savingMedia}
                      onClick={() => void handleSaveCloudinary(false)}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Camera className="w-4 h-4 text-[#213182]" />
                      <span>Volver a Modo Solo Fotos</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : isCloudAuthenticated ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#EEF1FA] border border-[#213182]/20 flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <span className="p-2 rounded-xl bg-white border border-slate-200 shrink-0">
                    {getRoleIcon(currentUser.role)}
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#213182]">
                      <Cloud className="w-3.5 h-3.5" />
                      Sesión conectada en la nube
                    </span>
                    <div className="text-sm font-extrabold text-slate-900 truncate">
                      {currentUser.name}
                    </div>
                    <div className="text-xs font-semibold text-slate-700">
                      {currentUser.roleLabel} · {currentUser.department}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {currentUser.employeeCode
                        ? `Código de empleado: ${currentUser.employeeCode}`
                        : currentUser.email}
                    </div>
                  </div>
                </div>
                <CheckCircle2 className="w-5 h-5 text-[#46922B] shrink-0" />
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <h3 className="text-xs font-bold text-slate-800">
                  Acciones habilitadas para tu perfil
                </h3>
                <ul className="space-y-1.5">
                  {currentUser.allowedActions.map((action, idx) => (
                    <li
                      key={idx}
                      className="text-xs text-slate-700 flex items-center gap-2"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#46922B] shrink-0" />
                      <span>{action}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <p className="text-xs text-slate-600">
                Selecciona un perfil o inicia sesión en la nube arriba.
              </p>

              {levels.map((level) => {
                const tierInfo = HIERARCHY_TIER_INFO[level];
                const tierUsers = MOCK_USERS.filter(
                  (u) => u.hierarchyLevel === level
                );

                return (
                  <div key={level} className="space-y-2.5">
                    <div className="flex flex-col gap-0.5">
                      <span
                        className={`inline-flex self-start text-[11px] font-bold px-2.5 py-0.5 rounded-md ${tierInfo.badgeClass}`}
                      >
                        {tierInfo.title}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {tierUsers.map((user) => {
                        const isActive = currentUser.id === user.id;
                        return (
                          <button
                            key={user.id}
                            type="button"
                            onClick={() => {
                              onSelectUser(user);
                              onClose();
                            }}
                            className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer flex items-start justify-between gap-3 ${
                              isActive
                                ? 'bg-[#EEF1FA] border-[#213182] ring-1 ring-[#213182]'
                                : 'bg-slate-50/70 border-slate-200 hover:bg-white hover:border-slate-300'
                            }`}
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="p-1.5 rounded-lg bg-white border border-slate-200 shrink-0">
                                  {getRoleIcon(user.role)}
                                </span>
                                <div className="min-w-0">
                                  <div className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                                    {user.name} · {user.roleLabel}
                                  </div>
                                  <div className="text-[11px] text-slate-500 truncate">
                                    {user.department}
                                  </div>
                                </div>
                              </div>
                            </div>

                            {isActive && (
                              <CheckCircle2 className="w-5 h-5 text-[#46922B] shrink-0 mt-1" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2 bg-[#213182] hover:bg-[#192563] text-white text-xs font-bold rounded-xl cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
