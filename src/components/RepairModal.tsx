import React, { useState } from 'react';
import { Check, DollarSign, Package, Wrench, X } from 'lucide-react';
import {
  CURRENCY_META,
  formatMoney,
  getReportCostInCurrency,
} from '../services/currency';
import {
  CurrencyCode,
  DamageReport,
  MediaAttachment,
  MediaCloudConfig,
  User,
} from '../types';
import { MediaUploader } from './MediaUploader';

interface RepairModalProps {
  report: DamageReport;
  currentUser: User;
  currency: CurrencyCode;
  exchangeRates: Record<CurrencyCode, number>;
  mediaConfig?: MediaCloudConfig;
  onClose: () => void;
  onSaveRepair: (
    reportId: string,
    payload: {
      repairNotes: string;
      materialsUsed: string;
      actualCost?: number;
      costCurrency?: CurrencyCode;
      costExchangeRateToUsd?: number;
      mediaRepair: MediaAttachment[];
      repairedBy: { id: string; name: string };
    }
  ) => Promise<void>;
}

export const RepairModal: React.FC<RepairModalProps> = ({
  report,
  currentUser,
  currency,
  exchangeRates,
  mediaConfig,
  onClose,
  onSaveRepair,
}) => {
  const isOperario = currentUser.role === 'operario';

  const initialCostValue = (() => {
    if (typeof report.actualCost === 'number' && report.actualCost > 0) {
      return Math.round(
        getReportCostInCurrency(report, 'actualCost', currency, exchangeRates) *
          100
      ) / 100;
    }
    if (typeof report.estimatedCost === 'number' && report.estimatedCost > 0) {
      return Math.round(
        getReportCostInCurrency(
          report,
          'estimatedCost',
          currency,
          exchangeRates
        ) * 100
      ) / 100;
    }
    return 0;
  })();

  const [repairNotes, setRepairNotes] = useState(report.repairNotes || '');
  const [materialsUsed, setMaterialsUsed] = useState(
    report.materialsUsed || ''
  );
  const [actualCost, setActualCost] = useState<number>(initialCostValue);
  const [mediaRepair, setMediaRepair] = useState<MediaAttachment[]>(
    report.mediaRepair || []
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const currencyMeta = CURRENCY_META[currency];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!repairNotes.trim()) {
      setErrorMsg(
        'Por favor describa los trabajos realizados para solucionar el daño.'
      );
      return;
    }

    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      await onSaveRepair(report.id, {
        repairNotes: repairNotes.trim(),
        materialsUsed: materialsUsed.trim(),
        actualCost: isOperario ? undefined : Number(actualCost) || 0,
        costCurrency: isOperario ? undefined : currency,
        costExchangeRateToUsd: isOperario
          ? undefined
          : exchangeRates[currency] || 1,
        mediaRepair,
        repairedBy: { id: currentUser.id, name: currentUser.name },
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar el arreglo. Intenta nuevamente.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden border border-slate-200 my-6">
        <div className="bg-[#2E6A35] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-white/15 shrink-0">
              <Wrench className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-base font-extrabold tracking-tight">
                Registrar Solución y Evidencia de Reparación
              </h2>
              <p className="text-xs text-emerald-200">
                {report.code} · {report.title}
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

        <form
          onSubmit={handleSubmit}
          className="p-5 sm:p-6 space-y-5 max-h-[75vh] overflow-y-auto"
        >
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">
              {errorMsg}
            </div>
          )}

          <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs text-slate-600">
            <span className="font-bold text-slate-800 block mb-0.5">
              Ubicación del Daño:
            </span>
            {report.zone}{' '}
            {report.specificLocation && `— ${report.specificLocation}`}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Descripción de las Labores Realizadas *
            </label>
            <textarea
              required
              rows={3}
              value={repairNotes}
              onChange={(e) => {
                setRepairNotes(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="Describa el trabajo técnico: qué pieza se cambió, cómo se solucionó la avería..."
              className="w-full text-xs text-slate-800 p-2.5 rounded-xl border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-[#2E6A35]"
            />
          </div>

          <div
            className={`grid grid-cols-1 ${
              isOperario ? '' : 'sm:grid-cols-2'
            } gap-4`}
          >
            <div>
              <label className="text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                <Package className="w-3.5 h-3.5 text-slate-500" />
                Materiales e Insumos Utilizados
              </label>
              <input
                type="text"
                value={materialsUsed}
                onChange={(e) => setMaterialsUsed(e.target.value)}
                placeholder="Ej: 1 Codo PVC 3'', soldadura, 2 tornillos..."
                className="w-full text-xs text-slate-800 p-2.5 rounded-xl border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-[#2E6A35]"
              />
            </div>

            {!isOperario && (
              <div>
                <label className="text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                  <DollarSign className="w-3.5 h-3.5 text-[#3A8A3A]" />
                  Costo Real Incurrido ({currencyMeta.code})
                </label>
                <input
                  type="number"
                  min="0"
                  step={currencyMeta.decimals === 0 ? '1' : 'any'}
                  value={actualCost}
                  onChange={(e) => setActualCost(Number(e.target.value))}
                  placeholder={currencyMeta.decimals === 0 ? '0' : '0.00'}
                  className="w-full text-xs text-slate-900 font-bold p-2.5 rounded-xl border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-[#3A8A3A] tabular-nums"
                />
                {actualCost > 0 && (
                  <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                    Equivalente guardado: {formatMoney(actualCost, currency)}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-slate-200">
            <MediaUploader
              mediaList={mediaRepair}
              onChange={setMediaRepair}
              stage="reparacion"
              mediaConfig={mediaConfig}
              label="Evidencia de la Zona Reparada (Evidencia «Después»)"
              subtitle="Imprescindible para que Gerencia o Supervisión auditen y verifiquen el trabajo."
            />
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              id="btn-guardar-reparacion"
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#3A8A3A] hover:bg-[#2E6A2E] disabled:opacity-60 text-white text-xs font-extrabold shadow-md transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" />
              {isSubmitting
                ? 'Guardando arreglo...'
                : 'Reportar Arreglo y Enviar a Verificación'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
