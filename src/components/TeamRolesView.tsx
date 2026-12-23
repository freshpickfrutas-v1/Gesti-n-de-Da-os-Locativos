import React, { useMemo, useState } from 'react';
import { AlertCircle, Check, HardHat, Loader2, Minus, Search, Trash2, UserCog, UserPlus } from 'lucide-react';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  createAccountInviteInCloud,
  deleteAccountInviteInCloud,
  toggleUserActiveInCloud,
  updateAccountInviteRoleInCloud,
  updateUserRoleInCloud,
} from '../services/cloudDb';
import { AccountInvite, OperarioRosterEntry, User, UserRole } from '../types';
import { StaffCarnetsPanel } from './StaffCarnetsPanel';

const ROLE_OPTIONS: Array<{ value: UserRole; label: string }> = [
  { value: 'admin', label: 'Administrador' },
  { value: 'gerente', label: 'Gerente' },
  { value: 'supervisor', label: 'Supervisor' },
  { value: 'operario', label: 'Operario' },
];

/** Qué puede hacer cada rol (lo aplican la app y las reglas de la base de datos). */
const PERMISSIONS: Array<{ label: string; roles: UserRole[] }> = [
  { label: 'Reportar daños en campo', roles: ['admin', 'gerente', 'supervisor', 'operario'] },
  { label: 'Ver sus propios reportes y arreglos asignados', roles: ['admin', 'gerente', 'supervisor', 'operario'] },
  { label: 'Reportar el arreglo de un daño asignado', roles: ['admin', 'gerente', 'supervisor', 'operario'] },
  { label: 'Panel de supervisión y todos los reportes', roles: ['admin', 'gerente', 'supervisor'] },
  { label: 'Asignar cuadrillas', roles: ['admin', 'gerente', 'supervisor'] },
  { label: 'Aprobar reparaciones (verificación)', roles: ['admin', 'gerente', 'supervisor'] },
  { label: 'Métricas y costos', roles: ['admin', 'gerente', 'supervisor'] },
  { label: 'Equipo y roles, carnets y ajustes', roles: ['admin'] },
];

interface TeamRolesViewProps {
  currentUser: User;
  cloudUsers: User[];
  cloudInvites: AccountInvite[];
  operarioRoster: OperarioRosterEntry[];
  onNotify: (msg: string) => void;
}

type Row =
  | { kind: 'user'; key: string; name: string; email: string; role: UserRole; active: boolean; user: User }
  | { kind: 'invite'; key: string; name: string; email: string; role: UserRole; invite: AccountInvite };

export const TeamRolesView: React.FC<TeamRolesViewProps> = ({
  currentUser,
  cloudUsers,
  cloudInvites,
  operarioRoster,
  onNotify,
}) => {
  const [section, setSection] = useState<'google' | 'carnets' | 'permisos'>('google');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('supervisor');
  const [area, setArea] = useState('Supervisión de Finca');
  const [adding, setAdding] = useState(false);

  const currentUid = currentUser.uid || currentUser.id;

  const rows: Row[] = useMemo(() => {
    // Cuentas de Google: las que tienen correo real (las de carnet usan un correo interno).
    const googleUsers = cloudUsers.filter(
      (u) => u.email && !u.employeeCode && !/^op-/.test(u.email.toLowerCase())
    );
    const registered = new Set(googleUsers.map((u) => u.email.toLowerCase()));
    const userRows: Row[] = googleUsers.map((u) => ({
      kind: 'user',
      key: `u-${u.id}`,
      name: u.name,
      email: u.email,
      role: u.role,
      active: u.active !== false,
      user: u,
    }));
    const inviteRows: Row[] = cloudInvites
      .filter((i) => i.active !== false && !registered.has(i.email.toLowerCase()))
      .map((i) => ({ kind: 'invite', key: `i-${i.id}`, name: i.name, email: i.email, role: i.role, invite: i }));
    const order: Record<UserRole, number> = { admin: 0, gerente: 1, supervisor: 2, operario: 3 };
    return [...userRows, ...inviteRows].sort(
      (a, b) => order[a.role] - order[b.role] || a.name.localeCompare(b.name)
    );
  }, [cloudUsers, cloudInvites]);

  const filtered = rows.filter((r) => {
    const q = query.trim().toLowerCase();
    return !q || r.name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q);
  });

  const run = async (key: string, fn: () => Promise<void>, okMsg: string) => {
    setSaving(key);
    setError('');
    try {
      await fn();
      onNotify(okMsg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el cambio.');
    } finally {
      setSaving(null);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    setAdding(true);
    setError('');
    try {
      await createAccountInviteInCloud(currentUser, {
        email: email.trim(),
        name: name.trim(),
        role,
        department: area.trim() || 'Finca Matriz',
      });
      onNotify(`${email.trim()} quedó autorizado como ${ROLE_OPTIONS.find((r) => r.value === role)?.label}.`);
      setName('');
      setEmail('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo autorizar el correo.');
    } finally {
      setAdding(false);
    }
  };

  const tabButton = (id: typeof section, label: string) => (
    <button
      type="button"
      onClick={() => setSection(id)}
      className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition-colors cursor-pointer ${
        section === id
          ? 'bg-[#213182] border-[#213182] text-white'
          : 'bg-white border-[#E2E8F0] text-[#192563] hover:border-[#C7D0EE]'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex items-start gap-3">
        <UserCog className="w-8 h-8 text-[#192563] mt-1 shrink-0" strokeWidth={1.7} />
        <div>
          <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#192563]">Equipo y roles</h1>
          <p className="text-sm text-slate-600 mt-0.5 max-w-3xl">
            Autoriza el correo de Google de quien deba entrar al panel y elige su rol. Al primer ingreso queda activo
            con ese rol. Los operarios de campo entran con su carnet.
          </p>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto no-scrollbar">
        {tabButton('google', `Cuentas de Google (${rows.length})`)}
        {tabButton('carnets', `Personal de campo (${operarioRoster.filter((o) => o.active).length})`)}
        {tabButton('permisos', 'Qué puede hacer cada rol')}
      </div>

      {error && (
        <p className="text-sm bg-rose-50 text-rose-700 border border-rose-200 rounded-xl px-4 py-2.5 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" /> {error}
        </p>
      )}

      {section === 'google' && (
        <>
          <form
            onSubmit={handleAdd}
            className="bg-white rounded-2xl border border-[#E2E8F0] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.2fr_1.4fr_0.9fr_1fr_auto] gap-2.5 items-end"
          >
            <label className="text-xs font-bold text-[#192563]">
              Persona
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nombre completo"
                className="mt-1 w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] text-sm font-normal focus:outline-hidden focus:ring-2 focus:ring-[#213182]/40"
              />
            </label>
            <label className="text-xs font-bold text-[#192563]">
              Correo de Google
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="correo@gmail.com"
                className="mt-1 w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] text-sm font-normal focus:outline-hidden focus:ring-2 focus:ring-[#213182]/40"
              />
            </label>
            <label className="text-xs font-bold text-[#192563]">
              Rol
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="mt-1 w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] bg-white text-sm font-semibold"
              >
                {ROLE_OPTIONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-bold text-[#192563]">
              Área
              <input
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="Área o finca"
                className="mt-1 w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] text-sm font-normal focus:outline-hidden focus:ring-2 focus:ring-[#213182]/40"
              />
            </label>
            <button
              type="submit"
              disabled={adding}
              className="min-h-[42px] px-4 rounded-xl bg-[#213182] hover:bg-[#192563] text-white text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
              Autorizar
            </button>
          </form>

          <label className="relative block max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar persona o correo"
              className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-[#E2E8F0] bg-white text-xs focus:outline-hidden focus:ring-2 focus:ring-[#213182]/40"
            />
          </label>

          <div className="bg-white rounded-2xl border border-[#E2E8F0] overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F8FAFC] text-[#192563] text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="text-left px-4 py-3">Persona</th>
                  <th className="text-left px-4 py-3">Correo</th>
                  <th className="text-left px-4 py-3">Rol</th>
                  <th className="text-left px-4 py-3">Estado</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => {
                  const isMainAdmin = r.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL;
                  const isSelf = r.kind === 'user' && (r.user.uid || r.user.id) === currentUid;
                  const locked = isMainAdmin || isSelf;
                  return (
                    <tr key={r.key} className="border-t border-[#EEF1F6]">
                      <td className="px-4 py-3 font-semibold text-[#192563]">
                        {r.name || '—'}
                        {isSelf && <span className="ml-1.5 text-[10px] font-bold text-slate-400">(tú)</span>}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{r.email}</td>
                      <td className="px-4 py-3">
                        <select
                          value={r.role}
                          disabled={saving === r.key || locked}
                          title={
                            isMainAdmin
                              ? 'La cuenta administradora principal no se puede cambiar'
                              : isSelf
                              ? 'No puedes cambiar tu propio rol'
                              : undefined
                          }
                          onChange={(e) => {
                            const next = e.target.value as UserRole;
                            const label = ROLE_OPTIONS.find((o) => o.value === next)?.label;
                            void run(
                              r.key,
                              () =>
                                r.kind === 'user'
                                  ? updateUserRoleInCloud(r.user, next)
                                  : updateAccountInviteRoleInCloud(r.invite, next),
                              `${r.name}: ahora es ${label}.`
                            );
                          }}
                          className="border border-[#CBD5E1] rounded-lg px-2 py-1.5 text-sm bg-white disabled:opacity-60"
                        >
                          {ROLE_OPTIONS.map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        {r.kind === 'invite' ? (
                          <span className="inline-flex px-2.5 py-1 rounded-full bg-[#FCEFC7] text-[#8A5A00] text-[11px] font-bold whitespace-nowrap">
                            Pendiente de primer ingreso
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={locked || saving === r.key}
                            onClick={() =>
                              void run(
                                r.key,
                                () => toggleUserActiveInCloud(r.user),
                                `${r.name}: cuenta ${r.active ? 'desactivada' : 'activada'}.`
                              )
                            }
                            className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap disabled:cursor-default cursor-pointer ${
                              r.active ? 'bg-[#E1F2D9] text-[#192563]' : 'bg-slate-200 text-slate-600'
                            }`}
                            title={locked ? undefined : r.active ? 'Clic para desactivar' : 'Clic para activar'}
                          >
                            {r.active ? 'Activo' : 'Inactivo'}
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {saving === r.key ? (
                          <Loader2 className="w-4 h-4 animate-spin text-slate-400 inline" />
                        ) : r.kind === 'invite' ? (
                          <button
                            type="button"
                            title="Quitar autorización"
                            onClick={() =>
                              void run(
                                r.key,
                                () => deleteAccountInviteInCloud(r.invite.id),
                                `Autorización retirada para ${r.email}.`
                              )
                            }
                            className="p-1.5 rounded-lg text-rose-700 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                      {rows.length === 0 ? 'Aún no hay cuentas registradas.' : 'Nadie coincide con la búsqueda.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {section === 'carnets' && (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5">
          <div className="flex items-center gap-2 mb-3 text-[#192563]">
            <HardHat className="w-5 h-5" />
            <h2 className="text-base font-extrabold">Personal de campo con carnet</h2>
          </div>
          <StaffCarnetsPanel currentUser={currentUser} operarioRoster={operarioRoster} onNotify={onNotify} />
        </div>
      )}

      {section === 'permisos' && (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#F8FAFC] text-[#192563] text-[11px] uppercase tracking-wider">
              <tr>
                <th className="text-left px-4 py-3">Permiso</th>
                {ROLE_OPTIONS.map((r) => (
                  <th key={r.value} className="px-4 py-3 text-center">
                    {r.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERMISSIONS.map((p) => (
                <tr key={p.label} className="border-t border-[#EEF1F6]">
                  <td className="px-4 py-3 font-semibold text-[#192563]">{p.label}</td>
                  {ROLE_OPTIONS.map((r) => (
                    <td key={r.value} className="px-4 py-3 text-center">
                      {p.roles.includes(r.value) ? (
                        <Check className="w-4 h-4 text-[#213182] inline" />
                      ) : (
                        <Minus className="w-4 h-4 text-slate-300 inline" />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="px-4 py-3 text-[11px] text-slate-500 border-t border-[#EEF1F6]">
            Los operarios de campo (carnet) tienen los mismos permisos que el rol Operario.
          </p>
        </div>
      )}
    </div>
  );
};
