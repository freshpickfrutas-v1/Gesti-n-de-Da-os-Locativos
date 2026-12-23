import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Eye,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { DEFAULT_RATES_TO_USD } from '../services/currency';
import { CurrencyCode, DamageReport, User } from '../types';
import { BeforeAfterComparator } from './BeforeAfterComparator';

interface VerificationViewProps {
  reports: DamageReport[];
  currentUser: User;
  currency?: CurrencyCode;
  exchangeRates?: Record<CurrencyCode, number>;
  onOpenVerificationModal: (report: DamageReport) => void;
  onOpenRepairModal: (report: DamageReport) => void;
  onOpenDetailModal: (report: DamageReport) => void;
}

export const VerificationView: React.FC<VerificationViewProps> = ({
  reports,
  currentUser,
  currency = 'COP',
  exchangeRates = DEFAULT_RATES_TO_USD,
  onOpenVerificationModal,
  onOpenRepairModal,
  onOpenDetailModal,
}) => {
  const [filter, setFilter] = useState<'all' | 'pending' | 'verified'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const verificationReports = reports.filter(
    (r) =>
      r.status === 'reparado' ||
      r.status === 'verificado' ||
      r.status === 'rechazado'
  );

  const filtered = verificationReports.filter((r) => {
    if (filter === 'pending' && r.status !== 'reparado') return false;
    if (filter === 'verified' && r.status !== 'verificado') return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        r.title.toLowerCase().includes(q) ||
        r.zone.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q) ||
        (r.repairedBy?.name || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const pendingCount = verificationReports.filter(
    (r) => r.status === 'reparado'
  ).length;
  const verifiedCount = verificationReports.filter(
    (r) => r.status === 'verificado'
  ).length;
  const canVerify = currentUser.hierarchyLevel <= 2;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="bg-white rounded-2xl p-4 sm:p-6 border border-slate-200 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-xl bg-[#EDF7E8] text-[#33701D] shrink-0">
              <Award className="w-6 h-6" />
            </span>
            <div>
              <h1 className="text-lg sm:text-2xl font-black text-slate-900">
                Demostración y Verificación de Zonas Reparadas
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                Evidencia fotográfica y en video del «Antes vs Después» para
                auditorías de inocuidad, mantenimiento y certificación agrícola.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex items-center gap-3 shrink-0">
            <div className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-600 shrink-0" />
              <div>
                <div className="text-[11px] font-medium text-amber-700">
                  Por Auditar
                </div>
                <div className="text-sm sm:text-base font-extrabold tabular-nums">
                  {pendingCount} zonas
                </div>
              </div>
            </div>
            <div className="px-3.5 py-2 rounded-xl bg-[#EDF7E8] border border-[#46922B]/25 text-[#1F4A11] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#46922B] shrink-0" />
              <div>
                <div className="text-[11px] font-medium text-[#33701D]">
                  Verificadas
                </div>
                <div className="text-sm sm:text-base font-extrabold tabular-nums">
                  {verifiedCount} zonas
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 sm:mt-5 pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
            <button
              id="filter-rep-all"
              type="button"
              onClick={() => setFilter('all')}
              className={`min-h-[40px] px-3 py-1.5 text-xs font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                filter === 'all'
                  ? 'bg-[#213182] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Todas ({verificationReports.length})
            </button>
            <button
              id="filter-rep-pending"
              type="button"
              onClick={() => setFilter('pending')}
              className={`min-h-[40px] px-3 py-1.5 text-xs font-bold rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                filter === 'pending'
                  ? 'bg-amber-600 text-white'
                  : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              Por Verificar ({pendingCount})
            </button>
            <button
              id="filter-rep-verified"
              type="button"
              onClick={() => setFilter('verified')}
              className={`min-h-[40px] px-3 py-1.5 text-xs font-bold rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                filter === 'verified'
                  ? 'bg-[#46922B] text-white'
                  : 'bg-[#EDF7E8] text-[#33701D] hover:bg-[#E1F2D9]'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Verificadas ({verifiedCount})
            </button>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar zona o código..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-[40px] bg-slate-50 text-xs rounded-xl pl-9 pr-3 py-2 border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-[#213182]"
            />
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-slate-200 shadow-2xs">
          <Sparkles className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-800">
            No se encontraron zonas en esta categoría
          </h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            Cuando el personal técnico repare un daño locativo y cargue las
            fotos/videos de solución, aparecerán aquí para su inspección.
          </p>
        </div>
      ) : (
        <div className="space-y-5 sm:space-y-6">
          {filtered.map((report) => {
            const isVerified = report.status === 'verificado';
            const isPending = report.status === 'reparado';
            const isRejected = report.status === 'rechazado';

            return (
              <div
                key={report.id}
                id={`rep-card-${report.id}`}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:border-[#213182]/40 transition-all"
              >
                <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-50/50">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-[#213182] tabular-nums">
                        {report.code}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="font-semibold text-slate-700">
                        {report.zone}
                      </span>
                      {isVerified && (
                        <span className="inline-flex items-center gap-1 font-bold text-[#33701D]">
                          · <CheckCircle2 className="w-3.5 h-3.5" />
                          Verificada Oficialmente
                        </span>
                      )}
                      {isPending && (
                        <span className="inline-flex items-center gap-1 font-bold text-amber-800">
                          · <Clock className="w-3.5 h-3.5" />
                          Pendiente de Verificación
                        </span>
                      )}
                      {isRejected && (
                        <span className="font-bold text-rose-800">
                          · Requiere Corrección Adicional
                        </span>
                      )}
                    </div>
                    <h2 className="text-base sm:text-lg font-bold text-slate-900">
                      {report.title}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      id={`btn-ver-detalle-${report.id}`}
                      type="button"
                      onClick={() => onOpenDetailModal(report)}
                      className="min-h-[42px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Expediente
                    </button>

                    {isPending && canVerify && (
                      <button
                        id={`btn-auditar-${report.id}`}
                        type="button"
                        onClick={() => onOpenVerificationModal(report)}
                        className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#46922B] hover:bg-[#33701D] text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        Auditar y Aprobar
                      </button>
                    )}

                    {isRejected && canVerify && (
                      <button
                        type="button"
                        onClick={() => onOpenRepairModal(report)}
                        className="min-h-[42px] inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        Reportar Nuevo Arreglo
                      </button>
                    )}
                  </div>
                </div>

                <div className="p-4 sm:p-6">
                  <BeforeAfterComparator
                    report={report}
                    showCosts={currentUser.role !== 'operario'}
                    currency={currency}
                    exchangeRates={exchangeRates}
                  />

                  {isVerified && report.verifiedBy && (
                    <div className="mt-4 p-3.5 rounded-xl bg-[#EDF7E8]/80 border border-[#46922B]/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#46922B] text-white flex items-center justify-center font-bold shrink-0">
                          <CheckCircle2 className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-[#1F4A11]">
                            Inspección Aprobada por: {report.verifiedBy.name} (
                            {report.verifiedBy.role.toUpperCase()})
                          </p>
                          <p className="text-[11px] text-[#33701D] mt-0.5 tabular-nums">
                            Fecha de Verificación:{' '}
                            {new Date(report.verifiedAt || '').toLocaleString()}
                          </p>
                          {report.verificationNotes && (
                            <p className="text-xs text-slate-700 mt-1 italic bg-white/80 p-1.5 rounded border border-[#46922B]/20">
                              «{report.verificationNotes}»
                            </p>
                          )}
                        </div>
                      </div>
                      <span className="inline-block px-2.5 py-1 rounded-md bg-[#46922B] text-white text-[11px] font-bold tracking-wide shrink-0">
                        Sello de Conformidad
                      </span>
                    </div>
                  )}

                  {isPending && !canVerify && (
                    <div className="mt-3 text-center p-2.5 bg-amber-50/70 rounded-xl border border-amber-200 text-xs text-amber-900">
                      Esta zona está lista. Requiere la aprobación de un{' '}
                      <strong>Gerente</strong>, <strong>Supervisor</strong> o{' '}
                      <strong>Administrador</strong>.
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
