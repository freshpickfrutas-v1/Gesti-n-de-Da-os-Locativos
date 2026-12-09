import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  Film,
  Image as ImageIcon,
  MapPin,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  UserCheck,
  Wrench,
} from 'lucide-react';
import {
  DamagePriority,
  DamageReport,
  DamageStatus,
  User,
} from '../types';
import { describeQrSpot } from '../services/geo';

interface DamageCardProps {
  report: DamageReport;
  currentUser: User;
  onViewDetail: (report: DamageReport) => void;
  onAssign: (report: DamageReport) => void;
  onRepair: (report: DamageReport) => void;
  onVerify: (report: DamageReport) => void;
}

export const DamageCard: React.FC<DamageCardProps> = ({
  report,
  currentUser,
  onViewDetail,
  onAssign,
  onRepair,
  onVerify,
}) => {
  const [imgError, setImgError] = useState(false);

  const getPriorityBadgeClass = (priority: DamagePriority) => {
    switch (priority) {
      case 'alta':
        return 'bg-rose-600 text-white font-extrabold';
      case 'media':
        return 'bg-amber-600 text-white font-bold';
      case 'baja':
        return 'bg-slate-700 text-white font-semibold';
    }
  };

  const renderStatusLabel = (status: DamageStatus) => {
    switch (status) {
      case 'reportado':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-900/80 text-white">
            <Clock className="w-3 h-3 text-slate-300" />
            Pendiente
          </span>
        );
      case 'en_proceso':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#213182]/95 text-white">
            <Wrench className="w-3 h-3" />
            En Reparación
          </span>
        );
      case 'reparado':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-600/95 text-white">
            <Sparkles className="w-3 h-3" />
            Por Verificar
          </span>
        );
      case 'verificado':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#46922B]/95 text-white">
            <CheckCircle2 className="w-3 h-3" />
            Verificado
          </span>
        );
      case 'rechazado':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-rose-700/95 text-white">
            <AlertTriangle className="w-3 h-3" />
            Con Observaciones
          </span>
        );
    }
  };

  const coverMedia = report.mediaDamage[0] || report.mediaRepair[0] || null;
  const hasVideo = [...report.mediaDamage, ...report.mediaRepair].some(
    (m) => m.type === 'video'
  );
  const hasBeforeAfter =
    report.mediaDamage.length > 0 && report.mediaRepair.length > 0;
  const currentUid = currentUser.uid || currentUser.id;
  const isNivel1Or2 =
    currentUser.role === 'admin' ||
    currentUser.role === 'gerente' ||
    currentUser.role === 'supervisor';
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

  return (
    <div
      id={`damage-card-${report.id}`}
      className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md hover:border-[#213182]/40 transition-all flex flex-col group"
    >
      <div
        onClick={() => onViewDetail(report)}
        className="relative aspect-video bg-slate-900 cursor-pointer overflow-hidden"
      >
        {coverMedia && !imgError ? (
          coverMedia.type === 'video' ? (
            <video
              src={coverMedia.url}
              className="w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform duration-300"
            />
          ) : (
            <img
              src={coverMedia.url}
              alt={report.title}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          )
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-slate-800 text-slate-300 text-xs px-4 text-center">
            <ImageIcon className="w-8 h-8 mb-1.5 text-slate-400" />
            <span>Sin imagen disponible</span>
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-black/35 pointer-events-none" />

        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 z-10">
          <span className="text-[11px] font-mono font-bold bg-black/75 text-white px-2 py-0.5 rounded-md tabular-nums">
            {report.code}
          </span>
          <span
            className={`text-[10px] uppercase tracking-wide px-2 py-0.5 rounded-md ${getPriorityBadgeClass(
              report.priority
            )}`}
          >
            {report.priority}
          </span>
        </div>

        <div className="absolute top-2.5 right-2.5 z-10">
          {renderStatusLabel(report.status)}
        </div>

        <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between z-10">
          <div className="flex items-center gap-1.5">
            {hasVideo && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-[#213182]/90 text-white px-2 py-0.5 rounded-md">
                <Film className="w-3 h-3" />
                Video
              </span>
            )}
            {hasBeforeAfter && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-[#46922B]/90 text-white px-2 py-0.5 rounded-md">
                <Sparkles className="w-3 h-3" />
                Antes y Después
              </span>
            )}
          </div>
          <span className="text-[11px] text-white/90 font-medium tabular-nums">
            {report.mediaDamage.length + report.mediaRepair.length} adjunto(s)
          </span>
        </div>
      </div>

      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-[#33701D] font-semibold mb-1 truncate">
            <MapPin className="w-3.5 h-3.5 shrink-0 text-[#46922B]" />
            <span className="truncate">{report.zone}</span>
            {report.qrVerification && (
              <span
                title={`QR escaneado en campo: ${describeQrSpot(report.qrVerification)}`}
                className="inline-flex items-center gap-0.5 shrink-0 px-1.5 py-0.5 rounded-md bg-[#EDF7E8] text-[#1F4A11] text-[10px] font-extrabold"
              >
                <ShieldCheck className="w-3 h-3" />
                QR
              </span>
            )}
          </div>
          <h3
            onClick={() => onViewDetail(report)}
            className="text-sm font-bold text-slate-900 group-hover:text-[#213182] transition-colors line-clamp-2 cursor-pointer"
          >
            {report.title}
          </h3>
          <p className="text-xs text-slate-600 mt-1.5 line-clamp-2">
            {report.description}
          </p>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100">
          {report.assignedTo && (
            <div className="mb-2 px-2.5 py-1 rounded-lg bg-[#EEF1FA] border border-[#213182]/20 text-[11px] font-semibold text-[#192563] flex items-center gap-1.5 truncate">
              <UserCheck className="w-3.5 h-3.5 text-[#213182] shrink-0" />
              <span className="truncate">
                Asignado a: {report.assignedTo.name}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between text-xs text-slate-500 mb-3">
            <span className="flex items-center gap-1 truncate">
              <UserIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{report.reportedBy.name}</span>
            </span>
            <span className="tabular-nums shrink-0">
              {new Date(report.reportedAt).toLocaleDateString()}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onViewDetail(report)}
              className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5" />
              Detalles
            </button>

            {canAssign && (
              <button
                type="button"
                onClick={() => onAssign(report)}
                className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#213182] hover:bg-[#192563] text-white text-xs font-bold shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
              >
                <UserCheck className="w-3.5 h-3.5" />
                {report.assignedTo ? 'Reasignar' : 'Asignar'}
              </button>
            )}

            {canAudit ? (
              <button
                type="button"
                onClick={() => onVerify(report)}
                className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#46922B] hover:bg-[#33701D] text-white text-xs font-bold shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Auditar
              </button>
            ) : canRepair ? (
              <button
                type="button"
                onClick={() => onRepair(report)}
                className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
              >
                <Wrench className="w-3.5 h-3.5" />
                Reportar Arreglo
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};
