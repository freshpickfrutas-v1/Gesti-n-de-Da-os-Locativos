import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Columns2,
  Sparkles,
  SplitSquareVertical,
} from 'lucide-react';
import {
  DEFAULT_RATES_TO_USD,
  formatMoney,
  getReportCostInCurrency,
} from '../services/currency';
import { CurrencyCode, DamageReport } from '../types';

interface BeforeAfterComparatorProps {
  report: DamageReport;
  showCosts?: boolean;
  currency?: CurrencyCode;
  exchangeRates?: Record<CurrencyCode, number>;
}

export const BeforeAfterComparator: React.FC<BeforeAfterComparatorProps> = ({
  report,
  showCosts = true,
  currency = 'COP',
  exchangeRates = DEFAULT_RATES_TO_USD,
}) => {
  const [sliderPos, setSliderPos] = useState(50);
  const [mode, setMode] = useState<'side-by-side' | 'slider'>('side-by-side');
  const [damageIdx, setDamageIdx] = useState(0);
  const [repairIdx, setRepairIdx] = useState(0);

  const damageList = report.mediaDamage || [];
  const repairList = report.mediaRepair || [];
  const selectedDamage = damageList[damageIdx] || null;
  const selectedRepair = repairList[repairIdx] || null;

  if (!selectedDamage && !selectedRepair) {
    return (
      <div className="p-8 text-center bg-slate-100 rounded-xl text-slate-500 text-sm">
        No hay registros multimedia disponibles para esta zona.
      </div>
    );
  }

  const convertedActualCost =
    showCosts && report.actualCost !== undefined
      ? getReportCostInCurrency(report, 'actualCost', currency, exchangeRates)
      : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-100 p-2 rounded-xl">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-700 px-1">
            Comparador Visual:
          </span>
          <div className="inline-flex rounded-lg bg-white p-1 border border-slate-200">
            <button
              type="button"
              onClick={() => setMode('side-by-side')}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'side-by-side'
                  ? 'bg-[#213182] text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" />
              Lado a Lado
            </button>
            <button
              type="button"
              onClick={() => setMode('slider')}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'slider'
                  ? 'bg-[#213182] text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <SplitSquareVertical className="w-3.5 h-3.5" />
              Deslizador (Slider)
            </button>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-600">
          {damageList.length > 1 && (
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-bold text-rose-700">
                Foto Daño:
              </span>
              <select
                aria-label="Seleccionar foto de daño inicial"
                value={damageIdx}
                onChange={(e) => setDamageIdx(Number(e.target.value))}
                className="bg-white text-xs border border-slate-300 rounded px-1.5 py-0.5"
              >
                {damageList.map((_, idx) => (
                  <option key={idx} value={idx}>
                    Foto #{idx + 1}
                  </option>
                ))}
              </select>
            </div>
          )}

          {repairList.length > 1 && (
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-bold text-[#33701D]">
                Foto Reparación:
              </span>
              <select
                aria-label="Seleccionar foto de reparación realizada"
                value={repairIdx}
                onChange={(e) => setRepairIdx(Number(e.target.value))}
                className="bg-white text-xs border border-slate-300 rounded px-1.5 py-0.5"
              >
                {repairList.map((_, idx) => (
                  <option key={idx} value={idx}>
                    Reparación #{idx + 1}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {mode === 'side-by-side' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl overflow-hidden border border-rose-200 bg-white shadow-xs flex flex-col">
            <div className="bg-rose-50 px-4 py-2.5 border-b border-rose-200 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-900">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                Antes: Daño Locativo
              </span>
              <span className="text-[11px] font-medium text-rose-800 tabular-nums">
                {new Date(report.reportedAt).toLocaleDateString()}
              </span>
            </div>
            <div className="relative aspect-video bg-slate-900 flex items-center justify-center overflow-hidden">
              {selectedDamage ? (
                selectedDamage.type === 'video' ? (
                  <div className="relative w-full h-full">
                    <video
                      src={selectedDamage.url}
                      controls
                      className="w-full h-full object-contain"
                    />
                    <span className="absolute top-2 left-2 bg-black/70 text-white text-[10px] font-bold px-2 py-0.5 rounded">
                      Video del daño
                    </span>
                  </div>
                ) : (
                  <img
                    src={selectedDamage.url}
                    alt="Evidencia del daño inicial"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                )
              ) : (
                <div className="text-slate-400 text-xs">Sin foto inicial</div>
              )}
            </div>
            <div className="p-3 bg-rose-50/40 text-xs text-slate-700 flex-1 border-t border-rose-100">
              <p className="font-semibold text-rose-950">
                {selectedDamage?.caption || report.title}
              </p>
              <p className="text-[11px] text-slate-600 mt-1 line-clamp-2">
                {report.description}
              </p>
            </div>
          </div>

          <div className="rounded-2xl overflow-hidden border border-[#46922B]/30 bg-white shadow-xs flex flex-col">
            <div className="bg-[#EDF7E8] px-4 py-2.5 border-b border-[#46922B]/25 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1F4A11]">
                <CheckCircle2 className="w-4 h-4 text-[#46922B]" />
                Después: Zona Reparada
              </span>
              <span className="text-[11px] font-medium text-[#33701D] tabular-nums">
                {report.repairedAt
                  ? new Date(report.repairedAt).toLocaleDateString()
                  : 'En proceso'}
              </span>
            </div>
            <div className="relative aspect-video bg-slate-900 flex items-center justify-center overflow-hidden">
              {selectedRepair ? (
                selectedRepair.type === 'video' ? (
                  <div className="relative w-full h-full">
                    <video
                      src={selectedRepair.url}
                      controls
                      className="w-full h-full object-contain"
                    />
                    <span className="absolute top-2 left-2 bg-black/70 text-white text-[10px] font-bold px-2 py-0.5 rounded">
                      Video de zona reparada
                    </span>
                  </div>
                ) : (
                  <img
                    src={selectedRepair.url}
                    alt="Zona reparada final"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                )
              ) : (
                <div className="flex flex-col items-center justify-center p-6 text-center text-slate-400 text-xs">
                  <Sparkles className="w-8 h-8 text-slate-300 mb-2" />
                  <span>Pendiente de fotos/videos de reparación</span>
                </div>
              )}
            </div>
            <div className="p-3 bg-[#EDF7E8]/40 text-xs text-slate-700 flex-1 border-t border-[#46922B]/15">
              <p className="font-semibold text-[#1F4A11]">
                {selectedRepair?.caption ||
                  (report.repairNotes
                    ? 'Reparación ejecutada'
                    : 'En espera de resolución')}
              </p>
              <p className="text-[11px] text-slate-600 mt-1 line-clamp-2">
                {report.repairNotes ||
                  'El personal de mantenimiento no ha cargado la descripción de la reparación aún.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {mode === 'slider' && selectedDamage && selectedRepair && (
        <div className="space-y-2">
          <div className="relative w-full aspect-video rounded-2xl overflow-hidden shadow-md select-none border border-slate-200 bg-slate-900">
            <img
              src={selectedRepair.url}
              alt="Después"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <span className="absolute top-3 right-3 bg-[#46922B]/90 text-white text-xs font-bold px-3 py-1 rounded-lg shadow-xs">
              Después (Reparado)
            </span>

            <div
              className="absolute inset-0 overflow-hidden"
              style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
            >
              <img
                src={selectedDamage.url}
                alt="Antes"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <span className="absolute top-3 left-3 bg-rose-800/90 text-white text-xs font-bold px-3 py-1 rounded-lg shadow-xs">
                Antes (Daño)
              </span>
            </div>

            <div
              className="absolute top-0 bottom-0 w-1 bg-white cursor-ew-resize shadow-md flex items-center justify-center pointer-events-none"
              style={{ left: `calc(${sliderPos}% - 2px)` }}
            >
              <div className="w-8 h-8 rounded-full bg-white shadow-lg flex items-center justify-center border border-slate-300 text-slate-700 text-xs font-bold">
                ↔
              </div>
            </div>
          </div>

          <div className="px-2">
            <input
              type="range"
              min="0"
              max="100"
              value={sliderPos}
              onChange={(e) => setSliderPos(Number(e.target.value))}
              className="w-full accent-[#213182] cursor-ew-resize"
              aria-label="Deslizar para comparar antes y después"
            />
            <div className="flex justify-between text-[11px] font-bold text-slate-500">
              <span className="text-rose-700">← Ver Daño Original</span>
              <span className="text-[#33701D]">Ver Zona Reparada →</span>
            </div>
          </div>
        </div>
      )}

      {mode === 'slider' && (!selectedDamage || !selectedRepair) && (
        <div className="p-6 text-center bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600">
          Para usar el deslizador comparativo se requieren fotos tanto del daño
          inicial como de la zona reparada.
        </div>
      )}

      {report.materialsUsed && (
        <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 text-xs text-slate-700 flex flex-wrap gap-4 items-center justify-between">
          <div>
            <span className="font-bold text-slate-900 block">
              Materiales e Insumos Utilizados:
            </span>
            <span className="text-slate-600">{report.materialsUsed}</span>
          </div>
          {showCosts && report.actualCost !== undefined && (
            <div className="text-right">
              <span className="font-bold text-slate-900 block">
                Costo de Reparación:
              </span>
              <span className="font-extrabold text-[#33701D] text-sm tabular-nums">
                {formatMoney(convertedActualCost, currency)}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
