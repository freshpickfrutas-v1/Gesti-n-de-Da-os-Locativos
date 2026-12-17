import React, { useState } from 'react';
import {
  CheckCircle2,
  FileCheck2,
  X,
  XCircle,
} from 'lucide-react';
import { DEFAULT_RATES_TO_USD } from '../services/currency';
import {
  CurrencyCode,
  DamageReport,
  User,
  VerificationRating,
} from '../types';
import { BeforeAfterComparator } from './BeforeAfterComparator';

interface VerificationModalProps {
  report: DamageReport;
  currentUser: User;
  currency?: CurrencyCode;
  exchangeRates?: Record<CurrencyCode, number>;
  onClose: () => void;
  onConfirmVerification: (
    reportId: string,
    rating: VerificationRating,
    notes: string,
    approved: boolean
  ) => Promise<void>;
}

export const VerificationModal: React.FC<VerificationModalProps> = ({
  report,
  currentUser,
  currency = 'COP',
  exchangeRates = DEFAULT_RATES_TO_USD,
  onClose,
  onConfirmVerification,
}) => {
  const [rating, setRating] = useState<VerificationRating>('excelente');
  const [notes, setNotes] = useState(
    'Zona inspeccionada visual y funcionalmente en terreno. Cumple con los estándares de seguridad agrícola y calidad requeridos.'
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleApprove = async () => {
    if (isSubmitting) return;
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      await onConfirmVerification(report.id, rating, notes.trim(), true);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo certificar la zona. Intenta nuevamente.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReject = async () => {
    if (isSubmitting) return;
    if (!notes.trim()) {
      setErrorMsg(
        'Por favor ingrese las observaciones de por qué no se aprueba la reparación.'
      );
      return;
    }
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      await onConfirmVerification(report.id, rating, notes.trim(), false);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo devolver la reparación. Intenta nuevamente.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl overflow-hidden border border-slate-200 my-8">
        <div className="bg-[#2E6A35] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-white/15 shrink-0">
              <FileCheck2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-base font-extrabold tracking-tight">
                Auditoría y Verificación de Reparación
              </h2>
              <p className="text-xs text-emerald-200">
                {report.code} · {report.zone}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-emerald-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">
              {errorMsg}
            </div>
          )}

          <div>
            <h3 className="text-sm font-bold text-slate-900">{report.title}</h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Reparado por:{' '}
              <span className="font-semibold text-slate-800">
                {report.repairedBy?.name || 'Técnico asignado'}
              </span>{' '}
              · Finalizado:{' '}
              <span className="tabular-nums">
                {report.repairedAt
                  ? new Date(report.repairedAt).toLocaleString()
                  : 'Recientemente'}
              </span>
            </p>
          </div>

          <div className="border border-slate-200 rounded-xl p-3 bg-slate-50">
            <BeforeAfterComparator
              report={report}
              showCosts={currentUser.role !== 'operario'}
              currency={currency}
              exchangeRates={exchangeRates}
            />
          </div>

          <div className="space-y-4 pt-2 border-t border-slate-200">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Calificación de la Reparación
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setRating('excelente')}
                  className={`p-2.5 rounded-xl border text-xs font-bold text-center transition-all cursor-pointer ${
                    rating === 'excelente'
                      ? 'bg-[#E5EFDB] border-[#3A8A3A] text-[#1F4224] ring-2 ring-[#3A8A3A]/50'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  Excelente (Impecable)
                </button>
                <button
                  type="button"
                  onClick={() => setRating('bueno')}
                  className={`p-2.5 rounded-xl border text-xs font-bold text-center transition-all cursor-pointer ${
                    rating === 'bueno'
                      ? 'bg-[#EEF3E7] border-[#2E6A35] text-[#23542A] ring-2 ring-[#2E6A35]/40'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  Bueno (Aceptable)
                </button>
                <button
                  type="button"
                  onClick={() => setRating('con_observaciones')}
                  className={`p-2.5 rounded-xl border text-xs font-bold text-center transition-all cursor-pointer ${
                    rating === 'con_observaciones'
                      ? 'bg-amber-100 border-amber-600 text-amber-900 ring-2 ring-amber-500'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  Con Observaciones
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Dictamen y Observaciones del Auditor
              </label>
              <textarea
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                rows={3}
                placeholder="Indique los hallazgos de la inspección física, pruebas de funcionamiento o requerimientos fitosanitarios..."
                className="w-full text-xs text-slate-800 p-2.5 rounded-xl border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-[#2E6A35]"
              />
            </div>

            <div className="bg-slate-100 p-3 rounded-xl text-xs text-slate-600 flex items-center justify-between gap-2">
              <div>
                <span className="font-semibold text-slate-800 block">
                  Auditor Certificador:
                </span>
                <span>
                  {currentUser.name} ({currentUser.role.toUpperCase()} -{' '}
                  {currentUser.department})
                </span>
              </div>
              <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                {new Date().toLocaleDateString()}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-slate-50 px-5 py-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              id="btn-rechazar-reparacion"
              type="button"
              disabled={isSubmitting}
              onClick={handleReject}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-rose-100 hover:bg-rose-200 disabled:opacity-60 text-rose-800 text-xs font-bold transition-colors cursor-pointer"
            >
              <XCircle className="w-4 h-4" />
              {isSubmitting ? 'Procesando...' : 'Solicitar Corrección'}
            </button>
            <button
              id="btn-aprobar-reparacion"
              type="button"
              disabled={isSubmitting}
              onClick={handleApprove}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-xl bg-[#3A8A3A] hover:bg-[#2E6A2E] disabled:opacity-60 text-white text-xs font-extrabold shadow-md transition-all cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              {isSubmitting ? 'Certificando...' : 'Aprobar y Certificar Zona'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
