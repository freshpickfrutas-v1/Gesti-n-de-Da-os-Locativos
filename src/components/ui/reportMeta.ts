import { getReportCostInCurrency } from '../../services/currency';
import { CurrencyCode, DamageReport, DamageStatus, User } from '../../types';

/** Colores de la app: azul Andean con verde hoja (la paleta de siempre). */
export const UI = {
  bg: '#F5F7FB',
  ink: '#192563',
  primary: '#213182',
  primaryHover: '#192563',
  leaf: '#46922B',
  leafSoft: '#EDF7E8',
  navActive: '#E0E6F8',
  line: '#E2E8F0',
  orange: '#D9662B',
};

export const STATUS_META: Record<
  DamageStatus,
  { label: string; chip: string; dot: string }
> = {
  reportado: {
    label: 'Abierto',
    chip: 'bg-[#FBE3D3] text-[#B4471A]',
    dot: 'bg-[#D9662B]',
  },
  en_proceso: {
    label: 'En reparación',
    chip: 'bg-[#EEF1FA] text-[#213182]',
    dot: 'bg-[#213182]',
  },
  reparado: {
    label: 'Por verificar',
    chip: 'bg-[#FCEFC7] text-[#8A5A00]',
    dot: 'bg-[#D9A21B]',
  },
  verificado: {
    label: 'Aprobado',
    chip: 'bg-[#E1F2D9] text-[#33701D]',
    dot: 'bg-[#46922B]',
  },
  rechazado: {
    label: 'Con observaciones',
    chip: 'bg-[#FDE2E1] text-[#B42318]',
    dot: 'bg-[#D92D20]',
  },
};

/** Un daño sigue "abierto" mientras no esté aprobado. */
export const isOpenReport = (r: DamageReport) => r.status !== 'verificado';

/** "Zona A · Válvula 6V · Victoria" → { zoneKey: "A", valve: "6V", variety: "Victoria" } */
export function parseZoneLabel(zone: string): {
  zoneKey: string;
  valve: string;
  variety: string;
} {
  const zoneKey = (zone.match(/Zona\s+([A-Z])/i)?.[1] || '').toUpperCase();
  const valve = (zone.match(/V[aá]lvula\s+([0-9]{1,2}[A-Z]?)/i)?.[1] || '').toUpperCase();
  const parts = zone.split('·').map((p) => p.trim());
  const variety = parts.length >= 3 ? parts[parts.length - 1] : '';
  return { zoneKey, valve, variety };
}

export function reportPermissions(report: DamageReport, currentUser: User) {
  const currentUid = currentUser.uid || currentUser.id;
  const isNivel1Or2 =
    currentUser.role === 'admin' ||
    currentUser.role === 'gerente' ||
    currentUser.role === 'supervisor';
  const isAssignedOperario =
    currentUser.role === 'operario' &&
    (report.assignedToUid === currentUid || report.assignedTo?.id === currentUser.id);
  return {
    isNivel1Or2,
    canAudit: isNivel1Or2 && report.status === 'reparado',
    canAssign:
      isNivel1Or2 &&
      (report.status === 'reportado' ||
        report.status === 'rechazado' ||
        report.status === 'en_proceso'),
    canRepair:
      (isNivel1Or2 &&
        (report.status === 'reportado' ||
          report.status === 'en_proceso' ||
          report.status === 'rechazado')) ||
      (isAssignedOperario &&
        (report.status === 'en_proceso' || report.status === 'rechazado')),
  };
}

/** Costo de un reporte: el real si ya se reparó, si no el estimado. */
export function reportCost(
  report: DamageReport,
  currency: CurrencyCode,
  rates: Record<CurrencyCode, number>
): number {
  if (typeof report.actualCost === 'number') {
    return getReportCostInCurrency(report, 'actualCost', currency, rates);
  }
  return getReportCostInCurrency(report, 'estimatedCost', currency, rates);
}

/** Dinero compacto como en el diseño: "$18.450.000". */
export function formatPlainMoney(amount: number, currency: CurrencyCode): string {
  const decimals = currency === 'COP' ? 0 : 2;
  return `$${amount.toLocaleString('es-CO', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

/** Dinero corto para pantallas pequeñas: "$10,4 M", "$850 mil". */
export function formatCompactMoney(amount: number): string {
  if (amount >= 1_000_000) {
    return `$${(amount / 1_000_000).toLocaleString('es-CO', { maximumFractionDigits: 1 })} M`;
  }
  if (amount >= 1_000) return `$${Math.round(amount / 1_000)} mil`;
  return `$${Math.round(amount)}`;
}

/** "Hoy, 10:24", "Ayer, 17:52" o "12 dic, 08:10". */
export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const time = d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: false });
  const today = new Date();
  const startOfDay = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diffDays = Math.round((startOfDay(today) - startOfDay(d)) / 86400000);
  if (diffDays === 0) return `Hoy, ${time}`;
  if (diffDays === 1) return `Ayer, ${time}`;
  const date = d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }).replace('.', '');
  return `${date}, ${time}`;
}
