import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Coins,
  MoreHorizontal,
  Plus,
  Search,
  Users,
  Wrench,
  Check,
} from 'lucide-react';
import { ZONE_GROUPS } from '../data/seedData';
import { CurrencyCode, DamageReport, DamageStatus, User } from '../types';
import type { ReportsPreset } from './SupervisionPanel';
import {
  STATUS_META,
  formatCompactMoney,
  formatPlainMoney,
  formatShortDate,
  isOpenReport,
  parseZoneLabel,
  reportCost,
  reportPermissions,
} from './ui/reportMeta';
import { getReportCostInCurrency } from '../services/currency';

interface DamagesViewProps {
  reports: DamageReport[];
  currentUser: User;
  currency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  preset?: ReportsPreset | null;
  onOpenNewReport: () => void;
  onViewDetail: (report: DamageReport) => void;
  onAssign: (report: DamageReport) => void;
  onRepair: (report: DamageReport) => void;
  onVerify: (report: DamageReport) => void;
}

const STATUS_FILTERS: Array<{ value: 'all' | 'open' | DamageStatus; label: string }> = [
  { value: 'all', label: 'Todos los estados' },
  { value: 'open', label: 'Solo abiertos (sin aprobar)' },
  { value: 'reportado', label: 'Abierto' },
  { value: 'en_proceso', label: 'En reparación' },
  { value: 'reparado', label: 'Por verificar' },
  { value: 'verificado', label: 'Aprobado' },
  { value: 'rechazado', label: 'Con observaciones' },
];

const PRIORITY_DOT: Record<string, string> = {
  alta: 'bg-[#D92D20]',
  media: 'bg-[#E0A21B]',
  baja: 'bg-[#94A3B8]',
};

const RowMenu: React.FC<{
  report: DamageReport;
  currentUser: User;
  onViewDetail: (r: DamageReport) => void;
  onAssign: (r: DamageReport) => void;
  onRepair: (r: DamageReport) => void;
  onVerify: (r: DamageReport) => void;
}> = ({ report, currentUser, onViewDetail, onAssign, onRepair, onVerify }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const perms = reportPermissions(report, currentUser);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);
  const item = (label: string, onClick: () => void) => (
    <button
      type="button"
      role="menuitem"
      onClick={(e) => {
        e.stopPropagation();
        setOpen(false);
        onClick();
      }}
      className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-[#F5F7FB] cursor-pointer"
    >
      {label}
    </button>
  );
  return (
    <div ref={ref} className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        aria-label={`Acciones de ${report.code}`}
        onClick={() => setOpen((v) => !v)}
        className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-600 hover:bg-[#F5F7FB] cursor-pointer"
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full mt-1 z-30 w-48 bg-white border border-[#E2E8F0] rounded-xl shadow-xl p-1">
          {item('Ver detalle', () => onViewDetail(report))}
          {perms.canAssign && item('Asignar cuadrilla', () => onAssign(report))}
          {perms.canRepair && item('Reportar arreglo', () => onRepair(report))}
          {perms.canAudit && item('Aprobar reparación', () => onVerify(report))}
        </div>
      )}
    </div>
  );
};

export const DamagesView: React.FC<DamagesViewProps> = ({
  reports,
  currentUser,
  currency,
  rates,
  preset,
  onOpenNewReport,
  onViewDetail,
  onAssign,
  onRepair,
  onVerify,
}) => {
  const isOperario = currentUser.role === 'operario';
  const [zoneFilter, setZoneFilter] = useState<string>(preset?.zone || 'all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | DamageStatus>(preset?.status || 'all');
  const [query, setQuery] = useState(preset?.query || '');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (!preset) return;
    setZoneFilter(preset.zone || 'all');
    setStatusFilter(preset.status || 'all');
    setQuery(preset.query || '');
  }, [preset]);

  const currentUid = currentUser.uid || currentUser.id;
  const scoped = useMemo(
    () =>
      isOperario
        ? reports.filter(
            (r) =>
              r.reportedByUid === currentUid ||
              r.reportedBy.id === currentUser.id ||
              r.assignedToUid === currentUid ||
              r.assignedTo?.id === currentUser.id
          )
        : reports,
    [reports, isOperario, currentUid, currentUser.id]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...scoped]
      .filter((r) => {
        const { zoneKey } = parseZoneLabel(r.zone);
        if (zoneFilter !== 'all' && zoneKey !== zoneFilter) return false;
        if (statusFilter === 'open' && !isOpenReport(r)) return false;
        if (statusFilter !== 'all' && statusFilter !== 'open' && r.status !== statusFilter) return false;
        if (q) {
          const hay = [
            r.code,
            r.title,
            r.description,
            r.zone,
            r.category,
            r.specificLocation || '',
            r.assignedTo?.name || '',
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.reportedAt).getTime() - new Date(a.reportedAt).getTime());
  }, [scoped, zoneFilter, statusFilter, query]);

  const openCount = scoped.filter(isOpenReport).length;
  const estimatedOpenCost = scoped
    .filter(isOpenReport)
    .reduce((acc, r) => acc + getReportCostInCurrency(r, 'estimatedCost', currency, rates), 0);
  const approvedCount = scoped.filter((r) => r.status === 'verificado').length;

  const selected = filtered.find((r) => r.id === selectedId) || null;
  const selectedPerms = selected ? reportPermissions(selected, currentUser) : null;

  const zoneChip = (zoneKey: string) => (
    <span className="inline-flex px-2.5 py-1 rounded-lg bg-[#E0E6F8] text-[#192563] text-[11px] font-bold whitespace-nowrap">
      Zona {zoneKey || '—'}
    </span>
  );

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <ClipboardList className="w-8 h-8 text-[#192563] mt-1 shrink-0" strokeWidth={1.7} />
          <div>
            <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#192563]">
              {isOperario ? 'Mis reportes' : 'Reportes de daños'}
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              {isOperario
                ? 'Los daños que reportaste y los arreglos que te asignaron.'
                : 'Consulta, gestiona y aprueba las reparaciones registradas en cada zona y válvula.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenNewReport}
          className="hidden sm:inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#213182] hover:bg-[#192563] text-white text-sm font-bold shadow-sm cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" /> Reporte en campo
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-3 sm:p-3.5 flex items-center gap-3 min-w-0">
          <span className="hidden sm:flex w-12 h-12 rounded-xl bg-[#FBE3D3] items-center justify-center shrink-0">
            <Wrench className="w-6 h-6 text-[#D9662B]" />
          </span>
          <span className="hidden sm:block w-px self-stretch bg-[#EEF1F6]" aria-hidden />
          <span className="min-w-0">
            <span className="block text-lg sm:text-2xl font-extrabold tabular-nums text-[#192563] truncate">{openCount}</span>
            <span className="block text-[10px] sm:text-xs text-slate-600 leading-tight">Reportes abiertos</span>
          </span>
        </div>
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-3 sm:p-3.5 flex items-center gap-3 min-w-0">
          <span className="hidden sm:flex w-12 h-12 rounded-xl bg-[#EDF7E8] items-center justify-center shrink-0">
            <Coins className="w-6 h-6 text-[#213182]" />
          </span>
          <span className="hidden sm:block w-px self-stretch bg-[#EEF1F6]" aria-hidden />
          <span className="min-w-0">
            <span className="block text-lg sm:text-2xl font-extrabold tabular-nums text-[#192563] truncate">
              <span className="sm:hidden">{formatCompactMoney(estimatedOpenCost)}</span>
              <span className="hidden sm:inline">{formatPlainMoney(estimatedOpenCost, currency)}</span>
            </span>
            <span className="block text-[10px] sm:text-xs text-slate-600 leading-tight">Costo estimado de reparación</span>
          </span>
        </div>
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-3 sm:p-3.5 flex items-center gap-3 min-w-0">
          <span className="hidden sm:flex w-12 h-12 rounded-xl bg-[#EDF7E8] items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6 text-[#213182]" />
          </span>
          <span className="hidden sm:block w-px self-stretch bg-[#EEF1F6]" aria-hidden />
          <span className="min-w-0">
            <span className="block text-lg sm:text-2xl font-extrabold tabular-nums text-[#192563] truncate">{approvedCount}</span>
            <span className="block text-[10px] sm:text-xs text-slate-600 leading-tight">Reparaciones aprobadas</span>
          </span>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-3 px-3 sm:mx-0 sm:px-0">
          {['all', ...ZONE_GROUPS.map((g) => g.zoneKey)].map((z) => {
            const active = zoneFilter === z;
            return (
              <button
                key={z}
                type="button"
                onClick={() => setZoneFilter(z)}
                className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#213182] border-[#213182] text-white'
                    : 'bg-white border-[#E2E8F0] text-[#192563] hover:border-[#C7D0EE]'
                }`}
              >
                {z === 'all' ? 'Todas' : `Zona ${z}`}
              </button>
            );
          })}
        </div>
        <div className="flex gap-2 w-full lg:w-auto">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            aria-label="Filtrar por estado"
            className="min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold text-[#192563] focus:outline-hidden focus:ring-2 focus:ring-[#213182]/40"
          >
            {STATUS_FILTERS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          <label className="relative flex-1 lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar reporte (válvula, daño, cuadrilla)"
              className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-[#E2E8F0] bg-white text-xs text-[#192563] placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#213182]/40"
            />
          </label>
        </div>
      </div>

      {/* Tabla (computador) */}
      <div className="hidden md:block bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#F8FAFC] text-left text-[#192563]">
                {!isOperario && <th className="w-10 pl-4 py-3" />}
                <th className="px-3 py-3 font-bold">Zona</th>
                <th className="px-3 py-3 font-bold">Válvula</th>
                <th className="px-3 py-3 font-bold">Daño</th>
                <th className="px-3 py-3 font-bold">Estado</th>
                <th className="px-3 py-3 font-bold">Cuadrilla</th>
                <th className="px-3 py-3 font-bold text-right">Costo</th>
                <th className="w-12 pr-3 py-3" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => {
                const { zoneKey, valve } = parseZoneLabel(r.zone);
                const meta = STATUS_META[r.status];
                const cost = reportCost(r, currency, rates);
                const isSel = selectedId === r.id;
                return (
                  <tr
                    key={r.id}
                    onClick={() => onViewDetail(r)}
                    className={`border-t border-[#EEF1F6] cursor-pointer ${isSel ? 'bg-[#EEF1FA]' : 'hover:bg-[#F8FAFC]'}`}
                  >
                    {!isOperario && (
                      <td className="pl-4 py-2.5" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isSel}
                          onChange={() => setSelectedId(isSel ? null : r.id)}
                          aria-label={`Seleccionar ${r.code}`}
                          className="w-4 h-4 accent-[#213182] cursor-pointer"
                        />
                      </td>
                    )}
                    <td className="px-3 py-2.5">{zoneChip(zoneKey)}</td>
                    <td className="px-3 py-2.5 font-semibold text-[#192563] whitespace-nowrap">
                      {valve ? `Válvula ${valve}` : '—'}
                    </td>
                    <td className="px-3 py-2.5 min-w-[200px]">
                      <span className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${PRIORITY_DOT[r.priority] || 'bg-slate-300'}`} title={`Prioridad ${r.priority}`} />
                        <span className="font-semibold text-[#192563]">{r.title}</span>
                      </span>
                      <span className="block pl-4 text-[10px] text-slate-500">
                        {r.code} · {formatShortDate(r.reportedAt)}
                        {r.specificLocation ? ` · ${r.specificLocation}` : ''}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap ${meta.chip}`}>
                        {meta.label}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-[#192563] whitespace-nowrap">{r.assignedTo?.name || '—'}</td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-[#192563] whitespace-nowrap">
                      {cost > 0 ? formatPlainMoney(cost, currency) : '—'}
                    </td>
                    <td className="pr-3 py-2.5">
                      <RowMenu
                        report={r}
                        currentUser={currentUser}
                        onViewDetail={onViewDetail}
                        onAssign={onAssign}
                        onRepair={onRepair}
                        onVerify={onVerify}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          <p className="px-4 py-12 text-center text-sm text-slate-500">No hay reportes con estos filtros.</p>
        )}
        {!isOperario && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-[#EEF1F6]">
            <span className="text-xs text-slate-600">
              {selected ? `1 reporte seleccionado · ${selected.code}` : `${filtered.length} reporte(s)`}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={!selectedPerms?.canAssign}
                onClick={() => selected && onAssign(selected)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#213182] text-[#192563] text-xs font-bold hover:bg-[#EEF1FA] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <Users className="w-4 h-4" /> Asignar cuadrilla
              </button>
              <button
                type="button"
                disabled={!selectedPerms?.canAudit}
                onClick={() => selected && onVerify(selected)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#213182] hover:bg-[#192563] text-white text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                title={selected && !selectedPerms?.canAudit ? 'Solo se aprueban reparaciones en estado "Por verificar"' : undefined}
              >
                <Check className="w-4 h-4" /> Aprobar reparación
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Lista (celular) */}
      <div className="md:hidden space-y-2.5">
        {filtered.length === 0 && (
          <p className="py-10 text-center text-sm text-slate-500 bg-white rounded-2xl border border-[#E2E8F0]">
            No hay reportes con estos filtros.
          </p>
        )}
        {filtered.map((r) => {
          const { zoneKey, valve } = parseZoneLabel(r.zone);
          const meta = STATUS_META[r.status];
          const cost = reportCost(r, currency, rates);
          const perms = reportPermissions(r, currentUser);
          return (
            <div key={r.id} className="bg-white rounded-2xl border border-[#E2E8F0] p-3.5">
              <button type="button" onClick={() => onViewDetail(r)} className="w-full text-left cursor-pointer">
                <div className="flex items-center gap-2">
                  {zoneChip(zoneKey)}
                  <span className="text-xs font-bold text-[#192563]">{valve ? `Válvula ${valve}` : ''}</span>
                  <span className={`ml-auto px-2.5 py-1 rounded-full text-[10px] font-bold whitespace-nowrap ${meta.chip}`}>
                    {meta.label}
                  </span>
                </div>
                <div className="mt-2 flex items-start gap-2">
                  <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${PRIORITY_DOT[r.priority] || 'bg-slate-300'}`} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#192563] leading-snug">{r.title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {r.code} · {formatShortDate(r.reportedAt)}
                      {r.specificLocation ? ` · ${r.specificLocation}` : ''}
                    </p>
                    <p className="text-[11px] text-slate-600 mt-1">
                      {r.assignedTo?.name ? `Cuadrilla: ${r.assignedTo.name}` : 'Sin cuadrilla'}
                      {cost > 0 ? ` · ${formatPlainMoney(cost, currency)}` : ''}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 mt-1 shrink-0" />
                </div>
              </button>
              {(perms.canAssign || perms.canRepair || perms.canAudit) && (
                <div className="mt-3 pt-3 border-t border-[#EEF1F6] flex gap-2">
                  {perms.canAssign && (
                    <button type="button" onClick={() => onAssign(r)} className="flex-1 min-h-[40px] rounded-xl border border-[#213182] text-[#192563] text-xs font-bold cursor-pointer">
                      Asignar
                    </button>
                  )}
                  {perms.canRepair && (
                    <button type="button" onClick={() => onRepair(r)} className="flex-1 min-h-[40px] rounded-xl bg-[#EDF7E8] text-[#192563] text-xs font-bold cursor-pointer">
                      Reportar arreglo
                    </button>
                  )}
                  {perms.canAudit && (
                    <button type="button" onClick={() => onVerify(r)} className="flex-1 min-h-[40px] rounded-xl bg-[#213182] text-white text-xs font-bold cursor-pointer">
                      Aprobar
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
