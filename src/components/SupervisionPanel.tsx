import React, { useMemo } from 'react';
import { AlertTriangle, CheckCircle2, ChevronRight, ClipboardCheck, Wrench } from 'lucide-react';
import { CURRENCY_META } from '../services/currency';
import { CurrencyCode, DamageReport, DamageStatus } from '../types';
import { ZoneMap } from './ZoneMap';
import {
  STATUS_META,
  formatPlainMoney,
  formatShortDate,
  parseZoneLabel,
  reportCost,
} from './ui/reportMeta';

export interface ReportsPreset {
  zone?: string;
  status?: DamageStatus;
  query?: string;
}

interface SupervisionPanelProps {
  reports: DamageReport[];
  currency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  onViewDetail: (report: DamageReport) => void;
  onOpenReports: (preset?: ReportsPreset) => void;
}

export const SupervisionPanel: React.FC<SupervisionPanelProps> = ({
  reports,
  currency,
  rates,
  onViewDetail,
  onOpenReports,
}) => {
  const now = new Date();
  const monthName = now.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });

  const monthCost = useMemo(() => {
    const y = now.getFullYear();
    const m = now.getMonth();
    return reports
      .filter((r) => {
        const d = new Date(r.repairedAt || r.reportedAt);
        return d.getFullYear() === y && d.getMonth() === m;
      })
      .reduce((acc, r) => acc + reportCost(r, currency, rates), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reports, currency, rates]);

  const count = (s: DamageStatus) => reports.filter((r) => r.status === s).length;
  const kpis: Array<{
    label: string;
    value: number;
    status: DamageStatus;
    icon: React.ReactNode;
  }> = [
    {
      label: 'Reportes abiertos',
      value: count('reportado') + count('rechazado'),
      status: 'reportado',
      icon: <AlertTriangle className="w-7 h-7 text-[#D9662B]" strokeWidth={1.8} />,
    },
    {
      label: 'En reparación',
      value: count('en_proceso'),
      status: 'en_proceso',
      icon: <Wrench className="w-7 h-7 text-[#1F3A24]" strokeWidth={1.8} />,
    },
    {
      label: 'Por verificar',
      value: count('reparado'),
      status: 'reparado',
      icon: <ClipboardCheck className="w-7 h-7 text-[#B7861A]" strokeWidth={1.8} />,
    },
    {
      label: 'Aprobados',
      value: count('verificado'),
      status: 'verificado',
      icon: <CheckCircle2 className="w-7 h-7 text-[#3A8A3A]" strokeWidth={1.8} />,
    },
  ];

  const recent = [...reports]
    .sort((a, b) => new Date(b.reportedAt).getTime() - new Date(a.reportedAt).getTime())
    .slice(0, 6);

  return (
    <div className="space-y-4 sm:space-y-5">
      <div>
        <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#1F3A24]">
          Panel de supervisión
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Estado de zonas, válvulas, reportes y costos de mantenimiento de la finca.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-[#E6E1D6] p-4 sm:p-5 flex items-center gap-4 sm:gap-5">
        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#E5EFDB] flex items-center justify-center shrink-0">
          <Wrench className="w-7 h-7 sm:w-8 sm:h-8 text-[#1F3A24]" strokeWidth={1.7} />
        </div>
        <div className="w-px self-stretch bg-[#E6E1D6]" aria-hidden />
        <div className="min-w-0">
          <p className="text-sm sm:text-base font-bold text-[#1F3A24]">Costo de reparaciones del mes</p>
          <p className="text-3xl sm:text-[40px] leading-tight font-extrabold tracking-tight text-[#1F3A24] tabular-nums">
            {formatPlainMoney(monthCost, currency)}{' '}
            <span className="text-xl sm:text-3xl">{CURRENCY_META[currency]?.code || currency}</span>
          </p>
          <p className="text-[11px] text-slate-500">
            Reportes de {monthName} · costo real si ya se reparó, si no el estimado
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpis.map((k) => (
          <button
            key={k.label}
            type="button"
            onClick={() => onOpenReports({ status: k.status })}
            className="bg-white rounded-2xl border border-[#E6E1D6] px-4 py-3.5 flex items-center gap-3 text-left hover:border-[#C9DBB8] hover:shadow-xs transition-all cursor-pointer"
          >
            {k.icon}
            <span className="min-w-0">
              <span className="block text-xs sm:text-sm font-bold text-[#1F3A24] truncate">{k.label}</span>
              <span className="block text-2xl sm:text-[28px] leading-tight font-extrabold tabular-nums text-[#1F3A24]">
                {k.value}
              </span>
            </span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <div className="lg:col-span-3">
          <ZoneMap reports={reports} onOpenReports={(p) => onOpenReports(p)} />
        </div>

        <div className="lg:col-span-2 bg-white rounded-2xl border border-[#E6E1D6] overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#EFEBE2]">
            <h2 className="text-base font-extrabold text-[#1F3A24]">Reportes recientes</h2>
            <button
              type="button"
              onClick={() => onOpenReports()}
              className="text-xs font-bold text-[#2E6A35] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
            >
              Ver todos <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          {recent.length === 0 ? (
            <p className="px-4 py-10 text-center text-xs text-slate-500">Todavía no hay reportes.</p>
          ) : (
            <ul>
              {recent.map((r) => {
                const meta = STATUS_META[r.status];
                const { zoneKey, valve } = parseZoneLabel(r.zone);
                return (
                  <li key={r.id} className="border-b border-[#EFEBE2] last:border-b-0">
                    <button
                      type="button"
                      onClick={() => onViewDetail(r)}
                      className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-[#FAF8F3] cursor-pointer"
                    >
                      <span className="w-[84px] shrink-0">
                        <span className="block text-xs font-extrabold text-[#1F3A24]">{r.code}</span>
                        <span className="block text-[10px] text-slate-500">{formatShortDate(r.reportedAt)}</span>
                      </span>
                      <span className="w-px self-stretch bg-[#EFEBE2]" aria-hidden />
                      <span className="flex-1 min-w-0">
                        <span className="block text-xs font-bold text-[#1F3A24] truncate">{r.title}</span>
                        <span className="block text-[10px] text-slate-500 truncate">
                          Zona {zoneKey}
                          {valve ? ` · Válvula ${valve}` : ''}
                        </span>
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${meta.chip}`}>
                        {meta.label}
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
