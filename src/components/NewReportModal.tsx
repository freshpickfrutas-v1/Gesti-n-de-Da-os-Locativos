import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  FileWarning,
  Film,
  Loader2,
  LocateFixed,
  MapPin,
  PenLine,
  Play,
  QrCode,
  RefreshCw,
  Send,
  ShieldCheck,
  Tag,
  Trash2,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import { QrScannerModal } from './QrScannerModal';
import {
  REQUIRE_QR_SCAN,
  findZoneForValve,
  findValveOptions,
  describeQrSpot,
  describeTableBed,
  parseQr,
  watchBestPosition,
} from '../services/geo';
import type { ParsedQr, ValveOption } from '../services/geo';
import {
  AGRICULTURAL_ZONES,
  DAMAGE_CATEGORIES,
  QUICK_REPORT_TEMPLATES,
  SAMPLE_MEDIA_LIBRARY,
  ZONE_GROUPS,
} from '../data/seedData';
import {
  isCloudVideoReady,
  uploadMediaFileWithCloudSupport,
} from '../services/storage';
import {
  DamagePriority,
  DamageReport,
  GeoFix,
  MediaAttachment,
  MediaCloudConfig,
  QrVerification,
  User,
} from '../types';

type GpsStatus = 'searching' | 'ok' | 'error';

interface NewReportModalProps {
  currentUser: User;
  offlineMode?: boolean;
  mediaConfig?: MediaCloudConfig;
  onClose: () => void;
  onSaveReport: (report: DamageReport, capturedByHint?: string) => Promise<void>;
  nextReportNumber: number;
  /** "page": se muestra dentro de la sección "Reporte en campo" en vez de ventana flotante. */
  variant?: 'modal' | 'page';
}

const PRIORITY_OPTIONS: Array<{
  value: DamagePriority;
  label: string;
  activeClass: string;
}> = [
  {
    value: 'baja',
    label: 'Baja',
    activeClass: 'bg-[#2E6A35] text-white border-[#2E6A35] shadow-xs',
  },
  {
    value: 'media',
    label: 'Media',
    activeClass: 'bg-amber-600 text-white border-amber-600 shadow-xs',
  },
  {
    value: 'alta',
    label: 'Alta',
    activeClass: 'bg-rose-600 text-white border-rose-600 shadow-xs',
  },
];

export const NewReportModal: React.FC<NewReportModalProps> = ({
  currentUser,
  offlineMode = false,
  mediaConfig,
  onClose,
  onSaveReport,
  variant = 'modal',
}) => {
  const videoReady = isCloudVideoReady(mediaConfig) && !offlineMode;
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [isOtherDamage, setIsOtherDamage] = useState(false);
  const [title, setTitle] = useState('');
  const [zone, setZone] = useState(AGRICULTURAL_ZONES[0]);
  const [specificLocation, setSpecificLocation] = useState('');
  const [category, setCategory] = useState(DAMAGE_CATEGORIES[0]);
  const [priority, setPriority] = useState<DamagePriority>('media');
  const [description, setDescription] = useState('');
  // Con sesión iniciada (sección "Reporte en campo") ya sabemos quién reporta.
  const [capturedByHint, setCapturedByHint] = useState(
    variant === 'page'
      ? `${currentUser.employeeCode ? `${currentUser.employeeCode} · ` : ''}${currentUser.name}`
      : ''
  );
  const [mediaDamage, setMediaDamage] = useState<MediaAttachment[]>([]);
  const [previewVideoUrl, setPreviewVideoUrl] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadWarning, setUploadWarning] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [showQrScanner, setShowQrScanner] = useState(false);
  const [qrVerification, setQrVerification] = useState<QrVerification | null>(null);
  // QR de una válvula con varias variedades sin definir: el operario elige cuál es.
  const [pendingVariety, setPendingVariety] = useState<{
    parsed: ParsedQr;
    options: ValveOption[];
  } | null>(null);
  const [geoFix, setGeoFix] = useState<GeoFix | null>(null);
  const [gpsStatus, setGpsStatus] = useState<GpsStatus>('searching');
  const [gpsError, setGpsError] = useState<string | null>(null);
  const stopGpsRef = useRef<(() => void) | null>(null);

  const photoInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // GPS: arranca al abrir el formulario y se vuelve a tomar al escanear el QR,
  // para que la coordenada corresponda al punto donde está el daño.
  const startGps = useCallback(() => {
    stopGpsRef.current?.();
    setGpsStatus('searching');
    setGpsError(null);
    stopGpsRef.current = watchBestPosition({
      onFix: (fix, done) => {
        setGeoFix(fix);
        if (done) setGpsStatus('ok');
      },
      onError: (message) => {
        setGpsStatus('error');
        setGpsError(message);
      },
    });
  }, []);

  useEffect(() => {
    startGps();
    return () => stopGpsRef.current?.();
  }, [startGps]);

  const applyQrSpot = (option: ValveOption, parsed: ParsedQr) => {
    const { table, bed, sector } = parsed;
    setZone(option.value);
    setQrVerification({
      valve: option.valve,
      ...(table ? { table } : {}),
      ...(bed ? { bed } : {}),
      ...(sector ? { sector } : {}),
      scannedAt: new Date().toISOString(),
    });
    // Sector, tabla y cama del QR llenan la referencia, sin pisar lo que el operario escribió.
    setSpecificLocation((prev) => {
      const isAuto =
        !prev.trim() ||
        /^((Verticales · )?Tabla [A-Z0-9]+( · Cama \d+)?|Cama \d+)$/.test(prev.trim());
      if (!isAuto) return prev;
      return describeTableBed({ table, bed, sector });
    });
    setPendingVariety(null);
    setShowQrScanner(false);
    setErrorMsg(null);
    startGps();
  };

  const handleQrDetected = (text: string): string | null => {
    const parsed = parseQr(text);
    if (!parsed) {
      return 'Este QR no es de la finca. Busca el QR de la cama o del poste de la válvula.';
    }
    const options = findValveOptions(parsed.valve);
    if (options.length === 0) {
      return `La válvula ${parsed.valve} no está en la lista de la app. Avísale al administrador.`;
    }
    if (options.length === 1) {
      applyQrSpot(options[0], parsed);
      return null;
    }
    // La válvula tiene varias variedades y el QR no dice cuál: se pregunta.
    setPendingVariety({ parsed, options });
    setShowQrScanner(false);
    setErrorMsg(null);
    return null;
  };

  const handleZoneChange = (value: string) => {
    setZone(value);
    // Si cambian la válvula a mano, el QR escaneado ya no corresponde.
    if (qrVerification && findZoneForValve(qrVerification.valve) !== value) {
      setQrVerification(null);
    }
  };

  const handleCaptureFiles = async (
    e: React.ChangeEvent<HTMLInputElement>,
    forcedType?: 'image' | 'video'
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploadWarning(null);
    const added: MediaAttachment[] = [];
    try {
      for (const file of Array.from(files)) {
        const isVideo =
          forcedType === 'video' ||
          file.type.startsWith('video/') ||
          /\.(mp4|webm|mov|avi)$/i.test(file.name);
        if (isVideo) {
          setUploadProgress(5);
        }
        const res = await uploadMediaFileWithCloudSupport(
          file,
          'dano',
          (pct) => setUploadProgress(pct),
          offlineMode ? undefined : mediaConfig
        );
        if (res.warning) {
          setUploadWarning(res.warning);
        }
        if (res.rejected || !res.url) {
          continue;
        }
        added.push({
          id: `med-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          type: isVideo ? 'video' : 'image',
          url: res.url,
          fileName: file.name,
          caption: isVideo
            ? 'Video de evidencia en campo'
            : 'Foto de evidencia en campo',
          timestamp: new Date().toISOString(),
          stage: 'dano',
        });
      }

      if (added.length > 0) {
        setMediaDamage((prev) => [...prev, ...added].slice(0, 4));
      }
      setErrorMsg(null);
    } finally {
      setUploadProgress(null);
      e.target.value = '';
    }
  };

  const handleAddSamplePhoto = () => {
    const sample = SAMPLE_MEDIA_LIBRARY[0];
    if (!sample) return;
    const item: MediaAttachment = {
      id: `sample-${Date.now()}`,
      type: sample.type,
      url: sample.url,
      fileName: sample.title,
      caption: 'Foto agrícola de prueba',
      timestamp: new Date().toISOString(),
      stage: 'dano',
    };
    setMediaDamage((prev) => [...prev, item].slice(0, 4));
  };

  const handleRemoveMedia = (id: string) => {
    setMediaDamage((prev) => prev.filter((item) => item.id !== id));
  };

  const applyTemplate = (tpl: {
    title: string;
    category: string;
    priority: DamagePriority;
  }) => {
    setSelectedTemplate(tpl.title);
    setIsOtherDamage(false);
    setTitle(tpl.title);
    setCategory(tpl.category);
    setPriority(tpl.priority);
    setErrorMsg(null);
  };

  const selectOtherDamage = () => {
    setSelectedTemplate(null);
    setIsOtherDamage(true);
    setTitle('');
    setCategory('Otro Daño Locativo');
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || uploadProgress !== null) return;
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setErrorMsg(
        'Selecciona un daño rápido o escribe qué daño ocurrió en el campo.'
      );
      return;
    }
    if (offlineMode && !capturedByHint.trim()) {
      setErrorMsg(
        'Indica tu nombre o código de empleado para registrar el turno en la cola offline.'
      );
      return;
    }
    if (REQUIRE_QR_SCAN && !qrVerification) {
      setErrorMsg(
        'Escanea el QR del poste de la válvula antes de enviar el reporte.'
      );
      return;
    }

    stopGpsRef.current?.();
    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const year = new Date().getFullYear();
      const suffix =
        Date.now().toString(36).slice(-4).toUpperCase() +
        Math.random().toString(36).substring(2, 4).toUpperCase();
      const nowIso = new Date().toISOString();
      const reporterName = offlineMode
        ? capturedByHint.trim()
        : currentUser.name;
      const locationNotes = [
        `Registrado en la zona: ${zone}`,
        qrVerification ? `QR escaneado: ${describeQrSpot(qrVerification)}` : null,
        geoFix ? `GPS ±${geoFix.accuracyM} m` : 'Sin GPS',
      ].filter(Boolean);
      const report: DamageReport = {
        id: `dmg-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
        code: `DÑ-${year}-${suffix}`,
        title: cleanTitle,
        description:
          description.trim() || 'Reportado desde la aplicación en campo.',
        zone,
        specificLocation: specificLocation.trim() || undefined,
        geoLocation: geoFix || undefined,
        qrVerification: qrVerification || undefined,
        category,
        priority,
        status: 'reportado',
        reportedBy: {
          id: currentUser.id,
          name: reporterName,
          role: offlineMode ? 'operario' : currentUser.role,
        },
        reportedAt: nowIso,
        mediaDamage,
        mediaRepair: [],
        history: [
          {
            id: `hist-${Date.now()}`,
            action: offlineMode
              ? 'Daño capturado en Cola Offline'
              : 'Daño locativo registrado',
            userName: reporterName,
            userRole: offlineMode ? 'operario' : currentUser.role,
            timestamp: nowIso,
            note: locationNotes.join(' · '),
          },
        ],
      };

      await onSaveReport(report, capturedByHint.trim() || reporterName);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo enviar el reporte. Intenta nuevamente.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const isPage = variant === 'page';

  return (
    <div
      className={
        isPage
          ? ''
          : 'fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4'
      }
      onClick={isPage ? undefined : onClose}
    >
      <div
        className={
          isPage
            ? 'bg-white rounded-2xl w-full border border-[#E6E1D6] flex flex-col'
            : 'bg-white rounded-t-3xl sm:rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden border border-slate-200 max-h-[92vh] flex flex-col'
        }
        onClick={(e) => e.stopPropagation()}
      >
        {!isPage && (
          <div className="sm:hidden w-10 h-1.5 bg-emerald-200/70 rounded-full mx-auto mt-2.5 shrink-0" />
        )}

        <div
          className={`${isPage ? 'hidden' : ''} ${
            offlineMode ? 'bg-amber-800' : 'bg-[#2E6A35]'
          } text-white px-5 py-3.5 sm:py-4 flex items-center justify-between shrink-0`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-white/15 shrink-0">
              {offlineMode ? (
                <WifiOff className="w-5 h-5 text-amber-100" />
              ) : (
                <FileWarning className="w-5 h-5 text-emerald-100" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold tracking-tight truncate">
                {offlineMode
                  ? 'Capturar Daño en Cola Offline'
                  : 'Reportar Daño Locativo'}
              </h2>
              <p className="text-[11px] sm:text-xs text-white/80 truncate">
                {offlineMode
                  ? 'Se guardará en orden cronológico para subir al reconectar'
                  : `${currentUser.name} · ${currentUser.roleLabel}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className={`p-4 sm:p-6 space-y-5 flex-1 ${isPage ? '' : 'overflow-y-auto'}`}
        >
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">
              {errorMsg}
            </div>
          )}

          {offlineMode && variant !== 'page' && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
              <label className="block text-xs font-extrabold text-amber-950">
                Nombre o Código de Empleado (Trazabilidad en Cola Offline) *
              </label>
              <input
                required
                type="text"
                value={capturedByHint}
                onChange={(e) => setCapturedByHint(e.target.value)}
                placeholder="Ej: OP-101 · Juan Pérez"
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs font-semibold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-amber-600"
              />
              <p className="text-[11px] text-amber-800">
                Al volver la conexión deberás iniciar sesión nuevamente para validar duplicados y subir este reporte a la nube.
              </p>
            </div>
          )}

          {/* Paso 1: Foto o Video directo */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-slate-800">
                {videoReady
                  ? 'Paso 1 · Foto o Video del Daño'
                  : 'Paso 1 · Fotografía del Daño (Modo Solo Fotos)'}
              </span>
              <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                {mediaDamage.length}/4 adjuntos
              </span>
            </div>

            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => void handleCaptureFiles(e, 'image')}
            />
            <input
              ref={videoInputRef}
              type="file"
              accept="video/*"
              capture="environment"
              className="hidden"
              onChange={(e) => void handleCaptureFiles(e, 'video')}
            />
            <input
              ref={fileInputRef}
              type="file"
              accept={videoReady ? 'image/*,video/*' : 'image/*'}
              multiple
              className="hidden"
              onChange={(e) => void handleCaptureFiles(e)}
            />

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={uploadProgress !== null}
                onClick={() => photoInputRef.current?.click()}
                className="flex items-center justify-center gap-2.5 p-3.5 rounded-2xl border-2 border-[#3A8A3A]/35 bg-[#E5EFDB] hover:bg-[#E1F2D9] active:scale-[0.98] transition-all text-[#1F4224] cursor-pointer disabled:opacity-60"
              >
                <div className="w-9 h-9 rounded-full bg-[#3A8A3A] text-white flex items-center justify-center shrink-0">
                  <Camera className="w-5 h-5" />
                </div>
                <div className="text-left">
                  <span className="text-xs sm:text-sm font-extrabold block leading-tight">
                    Tomar Foto
                  </span>
                  <span className="text-[10px] text-[#2E6A2E]">Cámara</span>
                </div>
              </button>

              {videoReady ? (
                <button
                  type="button"
                  disabled={uploadProgress !== null}
                  onClick={() => videoInputRef.current?.click()}
                  className="flex items-center justify-center gap-2.5 p-3.5 rounded-2xl border-2 border-[#2E6A35]/30 bg-[#EEF3E7] hover:bg-[#E0E6F8] active:scale-[0.98] transition-all text-[#23542A] cursor-pointer disabled:opacity-60"
                >
                  <div className="w-9 h-9 rounded-full bg-[#2E6A35] text-white flex items-center justify-center shrink-0">
                    <Film className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <span className="text-xs sm:text-sm font-extrabold block leading-tight">
                      Grabar Video
                    </span>
                    <span className="text-[10px] text-[#2E6A35]">
                      {uploadProgress !== null
                        ? `${uploadProgress}%`
                        : 'Cloudinary nube'}
                    </span>
                  </div>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={uploadProgress !== null}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center justify-center gap-2.5 p-3.5 rounded-2xl border-2 border-[#2E6A35]/25 bg-[#EEF3E7] hover:bg-[#E0E6F8] active:scale-[0.98] transition-all text-[#23542A] cursor-pointer disabled:opacity-60"
                >
                  <div className="w-9 h-9 rounded-full bg-[#2E6A35] text-white flex items-center justify-center shrink-0">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <span className="text-xs sm:text-sm font-extrabold block leading-tight">
                      Subir Foto
                    </span>
                    <span className="text-[10px] text-[#2E6A35]">Galería</span>
                  </div>
                </button>
              )}
            </div>

            {!videoReady && (
              <p className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                {offlineMode
                  ? 'En Modo Offline adjunta fotografías; se comprimen y sincronizan en la nube al reconectar.'
                  : 'Modo Solo Fotos activo en la nube (gratis). Para habilitar videos en todos los dispositivos, el Administrador puede conectar Cloudinary gratis en «Cuentas y Configuración».'}
              </p>
            )}

            {uploadProgress !== null && (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-bold text-[#2E6A35]">
                  <span>Subiendo video a Cloudinary...</span>
                  <span className="tabular-nums">{uploadProgress}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full bg-[#2E6A35] transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            {uploadWarning && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                {uploadWarning}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              {videoReady ? (
                <button
                  type="button"
                  disabled={uploadProgress !== null}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 text-[#2E6A35] font-bold hover:underline cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Subir foto o video desde galería</span>
                </button>
              ) : (
                <span className="text-slate-500">
                  Hasta 4 fotos por reporte (compresión automática).
                </span>
              )}

              {mediaDamage.length === 0 && (
                <button
                  type="button"
                  onClick={handleAddSamplePhoto}
                  className="text-slate-500 hover:text-slate-800 underline cursor-pointer"
                >
                  + Usar foto de prueba
                </button>
              )}
            </div>

            {mediaDamage.length > 0 && (
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {mediaDamage.map((item) => (
                  <div
                    key={item.id}
                    className="relative w-22 h-22 rounded-xl bg-slate-900 shrink-0 overflow-hidden border border-slate-300 group"
                  >
                    {item.type === 'video' ? (
                      <div
                        onClick={() => setPreviewVideoUrl(item.url)}
                        className="w-full h-full cursor-pointer relative flex items-center justify-center"
                      >
                        <video
                          src={item.url}
                          className="w-full h-full object-cover opacity-75"
                        />
                        <Play className="w-5 h-5 text-white fill-white absolute" />
                      </div>
                    ) : (
                      <img
                        src={item.url}
                        alt="Evidencia"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => handleRemoveMedia(item.id)}
                      aria-label="Quitar evidencia"
                      className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/75 text-white flex items-center justify-center hover:bg-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Paso 2: Ubicación (QR de válvula + GPS) */}
          <div className="space-y-2.5">
            <label className="text-xs font-extrabold text-slate-800 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#3A8A3A]" />
              Paso 2 · Ubicación del Daño *
            </label>

            {pendingVariety && (
              <div className="p-3 rounded-2xl border-2 border-[#2E6A35]/30 bg-[#EEF3E7] space-y-2">
                <p className="text-xs font-extrabold text-[#2E6A35] leading-snug">
                  Escaneaste {describeQrSpot(pendingVariety.parsed)}. ¿Qué variedad es?
                </p>
                <div className="flex flex-wrap gap-2">
                  {pendingVariety.options.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => applyQrSpot(opt, pendingVariety.parsed)}
                      className="px-3 py-2 rounded-xl bg-white border border-[#2E6A35]/30 text-xs font-bold text-[#2E6A35] hover:bg-[#2E6A35] hover:text-white active:scale-95 transition-all cursor-pointer"
                    >
                      {opt.valve} · {opt.variety}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setPendingVariety(null)}
                    className="px-3 py-2 rounded-xl text-xs font-bold text-slate-500 hover:underline cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}

            {qrVerification ? (
              <div className="flex items-center justify-between gap-2 p-3 rounded-2xl border-2 border-[#3A8A3A]/40 bg-[#E5EFDB]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-[#3A8A3A] text-white flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs sm:text-sm font-extrabold text-[#1F4224] block leading-tight">
                      {describeQrSpot(qrVerification)} verificada con QR
                    </span>
                    <span className="text-[10px] text-[#2E6A2E]">
                      Escaneado a las{' '}
                      {new Date(qrVerification.scannedAt).toLocaleTimeString('es-CO', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowQrScanner(true)}
                  className="text-[11px] font-bold text-[#2E6A35] hover:underline cursor-pointer shrink-0"
                >
                  Escanear otro
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowQrScanner(true)}
                className="w-full flex items-center gap-2.5 p-3.5 rounded-2xl border-2 border-dashed border-[#3A8A3A]/50 bg-white hover:bg-[#E5EFDB] active:scale-[0.99] transition-all text-[#1F4224] cursor-pointer"
              >
                <div className="w-9 h-9 rounded-full bg-[#3A8A3A] text-white flex items-center justify-center shrink-0">
                  <QrCode className="w-5 h-5" />
                </div>
                <div className="text-left">
                  <span className="text-xs sm:text-sm font-extrabold block leading-tight">
                    Escanear QR de la Cama o Válvula
                    {REQUIRE_QR_SCAN ? ' *' : ''}
                  </span>
                  <span className="text-[10px] text-[#2E6A2E]">
                    Llena la ubicación sola y confirma que estás en el punto
                  </span>
                </div>
              </button>
            )}

            <div
              className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-[11px] ${
                gpsStatus === 'error'
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : gpsStatus === 'ok'
                  ? 'bg-slate-50 border-slate-200 text-slate-700'
                  : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}
            >
              <span className="flex items-center gap-1.5 min-w-0">
                {gpsStatus === 'searching' ? (
                  <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin text-[#2E6A35]" />
                ) : gpsStatus === 'ok' ? (
                  <LocateFixed className="w-3.5 h-3.5 shrink-0 text-[#3A8A3A]" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                )}
                <span className="truncate">
                  {gpsStatus === 'error'
                    ? gpsError
                    : gpsStatus === 'ok' && geoFix
                    ? `GPS registrado · precisión ±${geoFix.accuracyM} m`
                    : geoFix
                    ? `GPS ±${geoFix.accuracyM} m · afinando precisión...`
                    : 'Buscando señal GPS...'}
                </span>
              </span>
              {gpsStatus !== 'searching' && (
                <button
                  type="button"
                  onClick={startGps}
                  className="inline-flex items-center gap-1 font-bold text-[#2E6A35] hover:underline cursor-pointer shrink-0"
                >
                  <RefreshCw className="w-3 h-3" />
                  {gpsStatus === 'error' ? 'Reintentar' : 'Actualizar'}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Zona, Válvula y Variedad
              </label>
              <select
                value={zone}
                onChange={(e) => handleZoneChange(e.target.value)}
                className="w-full min-h-[44px] text-xs font-semibold text-slate-900 px-3 py-2 rounded-xl border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-[#2E6A35] bg-slate-50 focus:bg-white"
              >
                {ZONE_GROUPS.map((group) => (
                  <optgroup key={group.zoneKey} label={group.zoneLabel}>
                    {group.items.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.optionLabel}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Referencia exacta / Surco (Opcional)
              </label>
              <input
                type="text"
                value={specificLocation}
                onChange={(e) => setSpecificLocation(e.target.value)}
                placeholder="Ej: Surco 4, cabecera norte..."
                className="w-full min-h-[44px] text-xs text-slate-800 px-3 py-2 rounded-xl border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-[#2E6A35] bg-white"
              />
            </div>
          </div>

          {/* Paso 3: ¿Qué ocurrió? (8 atajos + Otro daño) */}
          <div className="space-y-2.5">
            <label className="block text-xs font-extrabold text-slate-800">
              Paso 3 · ¿Qué ocurrió? *
            </label>
            <div className="grid grid-cols-2 gap-2">
              {QUICK_REPORT_TEMPLATES.map((tpl) => {
                const isSelected =
                  !isOtherDamage && selectedTemplate === tpl.title;
                return (
                  <button
                    key={tpl.title}
                    type="button"
                    onClick={() => applyTemplate(tpl)}
                    className={`min-h-[46px] px-3 py-2 rounded-xl border text-left text-xs font-bold transition-all cursor-pointer flex items-center justify-between gap-1.5 ${
                      isSelected
                        ? 'border-[#2E6A35] bg-[#EEF3E7] text-[#23542A] ring-2 ring-[#2E6A35]/40'
                        : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800'
                    }`}
                  >
                    <span className="leading-snug">{tpl.title}</span>
                    {isSelected && (
                      <CheckCircle2 className="w-4 h-4 text-[#2E6A35] shrink-0" />
                    )}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={selectOtherDamage}
                className={`col-span-2 min-h-[44px] px-3 py-2 rounded-xl border text-left text-xs font-bold transition-all cursor-pointer flex items-center justify-between gap-2 ${
                  isOtherDamage
                    ? 'border-amber-600 bg-amber-50 text-amber-950 ring-2 ring-amber-400'
                    : 'border-dashed border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
                }`}
              >
                <span className="flex items-center gap-2">
                  <PenLine className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>Otro daño (escribir cuál)</span>
                </span>
                {isOtherDamage && (
                  <CheckCircle2 className="w-4 h-4 text-amber-700 shrink-0" />
                )}
              </button>
            </div>

            {(isOtherDamage || selectedTemplate) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {isOtherDamage
                      ? 'Describe cuál es el otro daño *'
                      : 'Título del reporte (editable)'}
                  </label>
                  <input
                    required
                    type="text"
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="Ej: Llave de paso dañada en entrada..."
                    className="w-full min-h-[40px] text-xs text-slate-900 font-semibold px-3 py-2 rounded-lg border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-[#2E6A35] bg-white"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
                    <Tag className="w-3 h-3 text-slate-500" />
                    Tipo de Daño
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full min-h-[40px] text-xs text-slate-800 px-2.5 py-2 rounded-lg border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-[#2E6A35] bg-white"
                  >
                    {DAMAGE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* Paso 4: Prioridad (Baja, Media, Alta) + Nota opcional */}
          <div className="space-y-3">
            <div>
              <label className="text-xs font-extrabold text-slate-800 mb-1.5 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                Paso 4 · Prioridad
              </label>
              <div className="grid grid-cols-3 gap-2">
                {PRIORITY_OPTIONS.map((opt) => {
                  const isActive = priority === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setPriority(opt.value)}
                      className={`min-h-[44px] rounded-xl border text-xs font-extrabold transition-all cursor-pointer ${
                        isActive
                          ? opt.activeClass
                          : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Observaciones adicionales (Opcional)
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Agrega detalles útiles para la reparación si es necesario..."
                className="w-full text-xs text-slate-800 p-2.5 rounded-xl border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-[#2E6A35] bg-white"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 rounded-xl hover:bg-slate-100 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              id="btn-confirmar-guardar-dano"
              type="submit"
              disabled={isSubmitting || uploadProgress !== null}
              className={`flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-white text-xs sm:text-sm font-extrabold shadow-md transition-all cursor-pointer disabled:opacity-60 ${
                offlineMode
                  ? 'bg-amber-700 hover:bg-amber-800'
                  : 'bg-[#3A8A3A] hover:bg-[#2E6A2E]'
              }`}
            >
              <Send className="w-4 h-4" />
              <span>
                {isSubmitting
                  ? 'Guardando...'
                  : offlineMode
                  ? 'Guardar en Cola Offline'
                  : 'Enviar Reporte de Daño'}
              </span>
            </button>
          </div>
        </form>
      </div>

      {showQrScanner && (
        <div onClick={(e) => e.stopPropagation()}>
          <QrScannerModal
            onDetected={handleQrDetected}
            onClose={() => setShowQrScanner(false)}
          />
        </div>
      )}

      {previewVideoUrl && (
        <div
          className="fixed inset-0 z-60 bg-black/85 flex items-center justify-center p-4"
          onClick={() => setPreviewVideoUrl(null)}
        >
          <div
            className="bg-black rounded-2xl overflow-hidden max-w-xl w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <video
              src={previewVideoUrl}
              controls
              autoPlay
              className="w-full max-h-[70vh] object-contain"
            />
            <div className="p-3 bg-slate-900 flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewVideoUrl(null)}
                className="px-3 py-1.5 bg-slate-800 text-white text-xs font-bold rounded-lg cursor-pointer"
              >
                Cerrar video
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
