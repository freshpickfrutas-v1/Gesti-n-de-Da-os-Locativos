import React from 'react';
import { Camera, CheckCircle2, Clock, Info, Layers, QrCode, RefreshCw, WifiOff } from 'lucide-react';
import { DamageReport, MediaCloudConfig, OfflineQueuedReport, User } from '../types';
import { NewReportModal } from './NewReportModal';
import { parseZoneLabel } from './ui/reportMeta';

interface FieldReportPageProps {
  currentUser: User;
  isOnline: boolean;
  mediaConfig: MediaCloudConfig;
  offlineQueue: OfflineQueuedReport[];
  nextReportNumber: number;
  onSaveReport: (report: DamageReport, capturedByHint?: string) => Promise<void>;
  onDone: () => void;
  onOpenSync: () => void;
}

export const FieldReportPage: React.FC<FieldReportPageProps> = ({
  currentUser,
  isOnline,
  mediaConfig,
  offlineQueue,
  nextReportNumber,
  onSaveReport,
  onDone,
  onOpenSync,
}) => {
  const pending = offlineQueue.length;

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex items-start gap-3">
        <Camera className="w-8 h-8 text-[#1F3A24] mt-1 shrink-0" strokeWidth={1.7} />
        <div>
          <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#1F3A24]">Reporte en campo</h1>
          <p className="text-sm text-slate-600 mt-0.5">Registrar un daño en la finca y adjuntar evidencia.</p>
        </div>
      </div>

      {!isOnline && (
        <div className="lg:hidden flex items-center gap-3 px-4 py-3 rounded-2xl border border-[#F3C9AE] bg-[#FDF1E8] text-[#B4471A]">
          <WifiOff className="w-5 h-5 shrink-0" />
          <span className="text-sm font-bold leading-snug">Sin señal: se guardará en la cola offline</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 items-start">
        <div className="lg:col-span-3">
          <NewReportModal
            variant="page"
            offlineMode={!isOnline}
            mediaConfig={mediaConfig}
            currentUser={currentUser}
            onClose={onDone}
            onSaveReport={onSaveReport}
            nextReportNumber={nextReportNumber}
          />
        </div>

        <div className="lg:col-span-2 space-y-3">
          {!isOnline && (
            <div className="hidden lg:flex items-center gap-3 px-4 py-3.5 rounded-2xl border border-[#F3C9AE] bg-[#FDF1E8] text-[#B4471A]">
              <WifiOff className="w-6 h-6 shrink-0" />
              <span className="w-px self-stretch bg-[#F3C9AE]" aria-hidden />
              <span className="text-sm font-bold leading-snug">Sin señal: se guardará en la cola offline</span>
            </div>
          )}

          {pending > 0 ? (
            <div className="bg-white rounded-2xl border border-[#E6E1D6] p-4 space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-extrabold text-[#1F3A24]">
                <Layers className="w-5 h-5" /> Cola offline: {pending} reporte{pending === 1 ? '' : 's'} pendiente
                {pending === 1 ? '' : 's'}
              </h2>
              <ul className="space-y-2">
                {offlineQueue.slice(0, 5).map((item) => {
                  const { zoneKey, valve } = parseZoneLabel(item.report.zone);
                  return (
                    <li
                      key={item.queueId}
                      className="flex items-center gap-3 px-3 py-2.5 rounded-xl border border-[#EFEBE2]"
                    >
                      <span className="flex-1 min-w-0">
                        <span className="block text-xs font-bold text-[#1F3A24] truncate">
                          Zona {zoneKey}
                          {valve ? ` · Válvula ${valve}` : ''}
                        </span>
                        <span className="block text-[11px] text-slate-500 truncate">{item.report.title}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#FDF1E8] text-[#B4471A] text-[10px] font-bold">
                        <Clock className="w-3 h-3" /> Pendiente
                      </span>
                    </li>
                  );
                })}
              </ul>
              <button
                type="button"
                onClick={onOpenSync}
                disabled={!isOnline}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#2E6A35] hover:bg-[#23542A] text-white text-sm font-bold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" /> Sincronizar
              </button>
              <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <Info className="w-3.5 h-3.5" />
                {isOnline
                  ? 'Hay señal: puedes subirlos ahora.'
                  : `Se enviarán ${pending === 1 ? 'el reporte' : `los ${pending} reportes`} cuando haya señal.`}
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-[#E6E1D6] p-4 space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-extrabold text-[#1F3A24]">
                <CheckCircle2 className="w-5 h-5 text-[#3A8A3A]" /> Cola offline vacía
              </h2>
              <p className="text-xs text-slate-600">
                Si no hay señal, el reporte se guarda en el celular y se sube después.
              </p>
              <div className="flex items-start gap-2.5 px-3 py-2.5 rounded-xl bg-[#F4F1EA] text-xs text-[#1F3A24]">
                <QrCode className="w-5 h-5 shrink-0 text-[#2E6A35]" />
                <span>
                  <strong>Consejo:</strong> escanea el QR de la cama o de la válvula. La ubicación se llena sola y queda
                  registrado que estuviste en el punto.
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
