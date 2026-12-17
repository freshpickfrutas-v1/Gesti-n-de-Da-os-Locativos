import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CloudUpload,
  Clock,
  Trash2,
  X,
} from 'lucide-react';
import { detectDuplicateCandidate } from '../services/offlineQueue';
import { DamageReport, OfflineQueuedReport } from '../types';

interface OfflineSyncModalProps {
  queue: OfflineQueuedReport[];
  existingReports: DamageReport[];
  onUploadOne: (item: OfflineQueuedReport) => Promise<void>;
  onDiscardOne: (queueId: string) => void;
  onClose: () => void;
}

export const OfflineSyncModal: React.FC<OfflineSyncModalProps> = ({
  queue,
  existingReports,
  onUploadOne,
  onDiscardOne,
  onClose,
}) => {
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const enrichedQueue = useMemo(() => {
    return queue.map((item) => ({
      item,
      duplicateMatch: detectDuplicateCandidate(item.report, existingReports),
    }));
  }, [queue, existingReports]);

  const handleSyncItem = async (item: OfflineQueuedReport) => {
    if (processingId) return;
    setErrorMsg(null);
    setProcessingId(item.queueId);
    try {
      await onUploadOne(item);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo subir el reporte en cola.'
      );
    } finally {
      setProcessingId(null);
    }
  };

  const handleSyncAllNonDuplicates = async () => {
    if (processingId) return;
    setErrorMsg(null);
    for (const entry of enrichedQueue) {
      if (entry.duplicateMatch) continue;
      setProcessingId(entry.item.queueId);
      try {
        await onUploadOne(entry.item);
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Ocurrió un error al sincronizar la cola.'
        );
        break;
      }
    }
    setProcessingId(null);
  };

  const nonDuplicateCount = enrichedQueue.filter(
    (e) => !e.duplicateMatch
  ).length;

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-t-3xl sm:rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden border border-slate-200 max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#2E6A35] text-white px-5 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-white/15 shrink-0">
              <CloudUpload className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold">
                Sincronización Ordenada de Cola Offline
              </h2>
              <p className="text-xs text-emerald-200">
                {queue.length} reporte(s) ordenado(s) por fecha y hora de captura
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-emerald-200 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">
              {errorMsg}
            </div>
          )}

          {queue.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-[#3A8A3A] mx-auto" />
              <p className="text-sm font-bold text-slate-900">
                Cola offline sincronizada por completo
              </p>
              <p className="text-xs text-slate-500">
                Todos los reportes fueron procesados en orden cronológico.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {enrichedQueue.map(({ item, duplicateMatch }, idx) => (
                <div
                  key={item.queueId}
                  className={`rounded-2xl border p-4 space-y-3 ${
                    duplicateMatch
                      ? 'border-amber-300 bg-amber-50/70'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        <span className="font-extrabold text-[#2E6A35]">
                          #{idx + 1} en cola
                        </span>
                        <span>·</span>
                        <span className="font-mono font-bold text-slate-700">
                          {item.report.code}
                        </span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3 h-3" />
                          {new Date(item.queuedAt).toLocaleString()}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900">
                        {item.report.title}
                      </h4>
                      <p className="text-xs text-slate-600">
                        {item.report.zone} · Prioridad: {item.report.priority}
                      </p>
                    </div>
                  </div>

                  {duplicateMatch && (
                    <div className="p-3 rounded-xl bg-white border border-amber-300 text-xs text-amber-950 space-y-1">
                      <div className="font-extrabold flex items-center gap-1.5 text-amber-800">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>Alerta de posible reporte duplicado en la nube</span>
                      </div>
                      <p className="text-slate-700">
                        Ya existe un registro similar reciente:{' '}
                        <strong>{duplicateMatch.code}</strong> — «
                        {duplicateMatch.title}» (reportado por{' '}
                        {duplicateMatch.reportedBy.name} el{' '}
                        {new Date(duplicateMatch.reportedAt).toLocaleString()}).
                      </p>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      disabled={processingId !== null}
                      onClick={() => onDiscardOne(item.queueId)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-rose-50 hover:text-rose-700 text-xs font-bold text-slate-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>
                        {duplicateMatch ? 'Descartar duplicado' : 'Eliminar'}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={processingId !== null}
                      onClick={() => void handleSyncItem(item)}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs font-bold cursor-pointer disabled:opacity-60 ${
                        duplicateMatch
                          ? 'bg-amber-700 hover:bg-amber-800'
                          : 'bg-[#3A8A3A] hover:bg-[#2E6A2E]'
                      }`}
                    >
                      <CloudUpload className="w-3.5 h-3.5" />
                      <span>
                        {processingId === item.queueId
                          ? 'Subiendo...'
                          : duplicateMatch
                          ? 'Enviar de todas formas'
                          : 'Subir a la Nube'}
                      </span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            Cerrar
          </button>

          {nonDuplicateCount > 0 && (
            <button
              type="button"
              disabled={processingId !== null}
              onClick={() => void handleSyncAllNonDuplicates()}
              className="px-4 py-2 rounded-xl bg-[#2E6A35] hover:bg-[#23542A] disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer"
            >
              Subir {nonDuplicateCount} reporte(s) sin duplicados
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
