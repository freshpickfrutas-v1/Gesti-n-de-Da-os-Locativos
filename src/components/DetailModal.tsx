import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  History,
  LocateFixed,
  MapPin,
  Play,
  Printer,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import { subscribeToReportHistory } from '../services/cloudDb';
import { buildMapsUrl, describeQrSpot, formatCoords } from '../services/geo';
import {
  DEFAULT_RATES_TO_USD,
  formatMoney,
  getReportCostInCurrency,
} from '../services/currency';
import {
  CurrencyCode,
  DamageReport,
  HistoryEvent,
  MediaAttachment,
  User,
} from '../types';
import { BeforeAfterComparator } from './BeforeAfterComparator';

interface DetailModalProps {
  report: DamageReport;
  currentUser: User;
  currency?: CurrencyCode;
  exchangeRates?: Record<CurrencyCode, number>;
  isCloudAuthenticated?: boolean;
  onClose: () => void;
  onOpenAssignModal: (report: DamageReport) => void;
  onOpenRepairModal: (report: DamageReport) => void;
  onOpenVerificationModal: (report: DamageReport) => void;
}

export const DetailModal: React.FC<DetailModalProps> = ({
  report,
  currentUser,
  currency = 'COP',
  exchangeRates = DEFAULT_RATES_TO_USD,
  isCloudAuthenticated = false,
  onClose,
  onOpenAssignModal,
  onOpenRepairModal,
  onOpenVerificationModal,
}) => {
  const [lightboxMedia, setLightboxMedia] = useState<MediaAttachment | null>(
    null
  );
  const [cloudHistory, setCloudHistory] = useState<HistoryEvent[] | null>(null);

  useEffect(() => {
    if (!isCloudAuthenticated) {
      setCloudHistory(null);
      return;
    }
    const unsubscribe = subscribeToReportHistory(
      report,
      currentUser,
      (events) => setCloudHistory(events)
    );
    return () => unsubscribe();
  }, [isCloudAuthenticated, report, currentUser]);

  const displayedHistory = cloudHistory ?? report.history;

  const currentUid = currentUser.uid || currentUser.id;
  const isNivel1Or2 = currentUser.hierarchyLevel <= 2;
  const isAssignedOperario =
    currentUser.role === 'operario' &&
    (report.assignedToUid === currentUid ||
      report.assignedTo?.id === currentUser.id);
  const canAudit = isNivel1Or2 && report.status === 'reparado';
  const canAssign =
    isNivel1Or2 &&
    (report.status === 'reportado' ||
      report.status === 'rechazado' ||
      report.status === 'en_proceso');
  const canRepair =
    (isNivel1Or2 &&
      (report.status === 'reportado' ||
        report.status === 'en_proceso' ||
        report.status === 'rechazado')) ||
    (isAssignedOperario &&
      (report.status === 'en_proceso' || report.status === 'rechazado'));
  const canSeeCosts = currentUser.role !== 'operario';
  const hasBeforeAfter =
    report.mediaDamage.length > 0 && report.mediaRepair.length > 0;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl max-w-4xl w-full shadow-2xl overflow-hidden border border-slate-200 my-6 flex flex-col max-h-[90vh]">
        <div className="bg-[#213182] text-white px-6 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono font-extrabold px-2.5 py-1 rounded-md bg-[#46922B] text-white tabular-nums">
              {report.code}
            </span>
            <div>
              <h2 className="text-base sm:text-lg font-bold font-['Outfit']">
                Expediente de Daño Locativo
              </h2>
              <p className="text-xs text-indigo-200">{report.zone}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className="p-2 text-indigo-200 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
              title="Imprimir / Guardar PDF"
            >
              <Printer className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-indigo-200 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5 text-xs text-slate-600">
                <span className="font-semibold text-slate-800">
                  {report.category}
                </span>
                <span>·</span>
                <span
                  className={`font-bold uppercase ${
                    report.priority === 'alta'
                      ? 'text-rose-700'
                      : report.priority === 'media'
                      ? 'text-amber-700'
                      : 'text-[#213182]'
                  }`}
                >
                  Prioridad: {report.priority}
                </span>
                <span>·</span>
                <span className="font-semibold text-slate-500">
                  Estado: {report.status.toUpperCase()}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 font-['Outfit']">
                {report.title}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
              {canAssign && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAssignModal(report);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#213182] hover:bg-[#192563] text-white text-xs font-bold shadow-md transition-colors cursor-pointer"
                >
                  <UserCheck className="w-4 h-4" />
                  {report.assignedTo ? 'Reasignar Operario' : 'Asignar Operario'}
                </button>
              )}
              {canAudit && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenVerificationModal(report);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#46922B] hover:bg-[#33701D] text-white text-xs font-bold shadow-md transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Auditar y Certificar
                </button>
              )}
              {canRepair && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenRepairModal(report);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-md transition-colors cursor-pointer"
                >
                  <Wrench className="w-4 h-4" />
                  Reportar Arreglo
                </button>
              )}
            </div>
          </div>

          {hasBeforeAfter && (
            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles className="w-4 h-4 text-[#46922B]" />
                <h3 className="text-sm font-bold text-slate-900">
                  Demostración y Comparación de la Zona
                </h3>
              </div>
              <BeforeAfterComparator
                report={report}
                showCosts={canSeeCosts}
                currency={currency}
                exchangeRates={exchangeRates}
              />
            </div>
          )}

          <div className="space-y-3">
            <h3 className="text-xs font-bold text-rose-800 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-rose-600" />
              Evidencia del Daño Inicial ({report.mediaDamage.length}{' '}
              fotos/videos)
            </h3>
            {report.mediaDamage.length === 0 ? (
              <p className="text-xs text-slate-500 italic">
                Sin evidencias multimedia adjuntas.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {report.mediaDamage.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => setLightboxMedia(item)}
                    className="relative aspect-video rounded-xl overflow-hidden bg-slate-900 cursor-pointer group shadow-2xs border border-slate-200"
                  >
                    {item.type === 'video' ? (
                      <div className="w-full h-full relative flex items-center justify-center">
                        <video
                          src={item.url}
                          className="w-full h-full object-cover opacity-75"
                        />
                        <div className="absolute inset-0 flex items-center justify-center">
                          <div className="w-8 h-8 rounded-full bg-white/90 text-slate-900 flex items-center justify-center shadow-md">
                            <Play className="w-4 h-4 fill-slate-900 ml-0.5" />
                          </div>
                        </div>
                        <span className="absolute bottom-1 right-1 bg-black/80 text-white text-[9px] font-bold px-1 rounded">
                          VIDEO
                        </span>
                      </div>
                    ) : (
                      <img
                        src={item.url}
                        alt={item.caption || 'Daño'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    )}
                    {item.caption && (
                      <div className="absolute bottom-0 inset-x-0 bg-black/70 text-white text-[10px] p-1 truncate">
                        {item.caption}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {report.mediaRepair.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-[#33701D] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#46922B]" />
                Evidencia de la Zona Reparada ({report.mediaRepair.length}{' '}
                fotos/videos)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {report.mediaRepair.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => setLightboxMedia(item)}
                    className="relative aspect-video rounded-xl overflow-hidden bg-slate-900 cursor-pointer group shadow-2xs border border-slate-200"
                  >
                    {item.type === 'video' ? (
                      <div className="w-full h-full relative flex items-center justify-center">
                        <video
                          src={item.url}
                          className="w-full h-full object-cover opacity-75"
                        />
                        <div className="absolute inset-0 flex items-center justify-center">
                          <div className="w-8 h-8 rounded-full bg-white/90 text-slate-900 flex items-center justify-center shadow-md">
                            <Play className="w-4 h-4 fill-slate-900 ml-0.5" />
                          </div>
                        </div>
                        <span className="absolute bottom-1 right-1 bg-black/80 text-white text-[9px] font-bold px-1 rounded">
                          VIDEO
                        </span>
                      </div>
                    ) : (
                      <img
                        src={item.url}
                        alt={item.caption || 'Reparado'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    )}
                    {item.caption && (
                      <div className="absolute bottom-0 inset-x-0 bg-black/70 text-white text-[10px] p-1 truncate">
                        {item.caption}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-2">
              <span className="text-xs font-bold text-slate-600 block">
                Localización Agrícola
              </span>
              <div className="flex items-start gap-2 text-xs text-slate-800">
                <MapPin className="w-4 h-4 text-[#46922B] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">{report.zone}</p>
                  {report.specificLocation && (
                    <p className="text-slate-600">{report.specificLocation}</p>
                  )}
                </div>
              </div>
              {report.qrVerification && (
                <div className="flex items-start gap-2 text-xs text-[#1F4A11]">
                  <ShieldCheck className="w-4 h-4 text-[#46922B] shrink-0 mt-0.5" />
                  <p>
                    <span className="font-bold">
                      QR escaneado: {describeQrSpot(report.qrVerification)}
                    </span>{' '}
                    <span className="text-slate-600">
                      ·{' '}
                      {new Date(report.qrVerification.scannedAt).toLocaleString('es-CO', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </span>
                  </p>
                </div>
              )}
              {report.geoLocation ? (
                <div className="flex items-start gap-2 text-xs text-slate-800">
                  <LocateFixed className="w-4 h-4 text-[#213182] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold tabular-nums">
                      {formatCoords(report.geoLocation)}{' '}
                      <span className="text-slate-500 font-normal">
                        (±{report.geoLocation.accuracyM} m)
                      </span>
                    </p>
                    <a
                      href={buildMapsUrl(report.geoLocation)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#213182] font-bold hover:underline"
                    >
                      Ver en el mapa
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-slate-500">
                  Sin coordenadas GPS en este reporte.
                </p>
              )}
              <div className="pt-2 border-t border-slate-200 text-xs text-slate-700">
                <span className="font-bold block text-slate-900">
                  Descripción completa:
                </span>
                <p className="mt-1 leading-relaxed">{report.description}</p>
              </div>
            </div>

            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-3">
              <span className="text-xs font-bold text-slate-600 block">
                {canSeeCosts
                  ? 'Costos y Personal Responsable'
                  : 'Personal Responsable'}
              </span>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-slate-500 block">Reportado por:</span>
                  <span className="font-bold text-slate-800">
                    {report.reportedBy.name} ({report.reportedBy.role})
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">
                    Fecha de reporte:
                  </span>
                  <span className="font-semibold text-slate-800 tabular-nums">
                    {new Date(report.reportedAt).toLocaleDateString()}
                  </span>
                </div>
                {report.assignedTo && (
                  <div className="col-span-2">
                    <span className="text-slate-500 block">
                      Asignado para reparación:
                    </span>
                    <span className="font-bold text-[#213182]">
                      {report.assignedTo.name} ({report.assignedTo.role})
                    </span>
                  </div>
                )}
                {canSeeCosts && report.estimatedCost !== undefined && (
                  <div>
                    <span className="text-slate-500 block">
                      Costo estimado:
                    </span>
                    <span className="font-bold text-slate-800 tabular-nums">
                      {formatMoney(
                        getReportCostInCurrency(
                          report,
                          'estimatedCost',
                          currency,
                          exchangeRates
                        ),
                        currency
                      )}
                    </span>
                  </div>
                )}
                {canSeeCosts && report.actualCost !== undefined && (
                  <div>
                    <span className="text-slate-500 block">
                      Costo real ejecutado:
                    </span>
                    <span className="font-extrabold text-[#33701D] tabular-nums">
                      {formatMoney(
                        getReportCostInCurrency(
                          report,
                          'actualCost',
                          currency,
                          exchangeRates
                        ),
                        currency
                      )}
                    </span>
                  </div>
                )}
              </div>

              {report.materialsUsed && (
                <div className="pt-2 border-t border-slate-200 text-xs">
                  <span className="text-slate-500 block font-semibold">
                    Insumos y Repuestos utilizados:
                  </span>
                  <p className="text-slate-800 mt-0.5">
                    {report.materialsUsed}
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl p-4 border border-slate-200 space-y-3">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-slate-600" />
              <h3 className="text-xs font-bold text-slate-700">
                Trazabilidad y Registro de Acciones
              </h3>
            </div>
            <div className="space-y-2">
              {displayedHistory.length === 0 ? (
                <p className="text-xs text-slate-500 italic">
                  Sin eventos registrados aún.
                </p>
              ) : (
                displayedHistory.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start gap-3 text-xs p-2.5 rounded-lg bg-slate-50 border border-slate-100"
                  >
                    <div className="flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900">
                          {item.action}
                        </span>
                        <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                          {new Date(item.timestamp).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-slate-600 text-[11px]">
                        Por:{' '}
                        <span className="font-semibold">{item.userName}</span> (
                        {item.userRole.toUpperCase()})
                      </p>
                      {item.note && (
                        <p className="text-slate-700 mt-0.5 italic">
                          «{item.note}»
                        </p>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="bg-slate-50 px-6 py-3 border-t border-slate-200 flex justify-end shrink-0 no-print">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-[#213182] hover:bg-[#192563] text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
          >
            Cerrar Expediente
          </button>
        </div>
      </div>

      {lightboxMedia && (
        <div
          className="fixed inset-0 z-60 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setLightboxMedia(null)}
        >
          <div
            className="max-w-4xl w-full bg-slate-900 rounded-2xl overflow-hidden p-2"
            onClick={(e) => e.stopPropagation()}
          >
            {lightboxMedia.type === 'video' ? (
              <video
                src={lightboxMedia.url}
                controls
                autoPlay
                className="w-full max-h-[80vh] object-contain"
              />
            ) : (
              <img
                src={lightboxMedia.url}
                alt="Evidencia ampliada"
                referrerPolicy="no-referrer"
                className="w-full max-h-[80vh] object-contain mx-auto"
              />
            )}
            <div className="p-3 text-white flex justify-between items-center text-xs">
              <span>{lightboxMedia.caption || 'Evidencia fotográfica'}</span>
              <button
                type="button"
                onClick={() => setLightboxMedia(null)}
                className="px-3 py-1 bg-slate-800 hover:bg-slate-700 rounded-md font-bold cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
