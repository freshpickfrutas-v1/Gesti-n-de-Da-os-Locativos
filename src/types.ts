export type UserRole =
  | 'admin'
  | 'gerente'
  | 'supervisor'
  | 'operario';

export type HierarchyLevel = 1 | 2 | 3;

export type DamageStatus =
  | 'reportado'
  | 'en_proceso'
  | 'reparado'
  | 'verificado'
  | 'rechazado';

export type DamagePriority = 'baja' | 'media' | 'alta';

export type VerificationRating = 'excelente' | 'bueno' | 'con_observaciones';

export interface User {
  id: string;
  uid?: string;
  name: string;
  role: UserRole;
  hierarchyLevel: HierarchyLevel;
  roleLabel: string;
  email: string;
  department: string;
  employeeCode?: string;
  active?: boolean;
  allowedActions: string[];
}

export interface AccountInvite {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  hierarchyLevel: HierarchyLevel;
  roleLabel: string;
  department: string;
  active: boolean;
  createdByUid: string;
}

export interface OperarioRosterEntry {
  id: string;
  employeeCode: string;
  name: string;
  department: string;
  zone: string;
  active: boolean;
  pinConfigured: boolean;
  createdByUid: string;
  /** Fecha de ingreso a la empresa, AAAA-MM-DD (cuentas con carnet). */
  hireDate?: string;
  /** Versión del carnet vigente; sube cada vez que se emite uno nuevo. */
  carnetVersion?: number;
}

export interface StaffDirectoryEntry {
  uid: string;
  name: string;
  role: UserRole;
  hierarchyLevel: HierarchyLevel;
  department: string;
  employeeCode?: string;
  active: boolean;
}

export interface MediaAttachment {
  id: string;
  type: 'image' | 'video';
  url: string;
  fileName?: string;
  caption?: string;
  timestamp: string;
  stage: 'dano' | 'reparacion';
}

export interface HistoryEvent {
  id: string;
  action: string;
  userUid?: string;
  reportOwnerUid?: string;
  assignedToUid?: string;
  reviewerUids?: string[];
  userName: string;
  userRole: UserRole;
  timestamp: string;
  note?: string;
}

export type CurrencyCode = 'COP' | 'USD' | 'EUR' | 'MXN' | 'PEN' | 'CLP';

/** Coordenadas GPS tomadas del celular al momento de reportar. */
export interface GeoFix {
  lat: number;
  lng: number;
  /** Radio de precisión reportado por el teléfono, en metros. */
  accuracyM: number;
  capturedAt: string;
}

/** Prueba de presencia: el operario escaneó el QR fijo de la válvula. */
export interface QrVerification {
  /** Código de válvula leído del QR, p. ej. "22E". */
  valve: string;
  /** Número de tabla dentro de la válvula, si el QR la trae. */
  table?: number;
  /** Número de cama (dentro de la tabla, si hay tabla), si el QR era el de una cama. */
  bed?: number;
  /** Sector de la válvula ("Verticales"). Solo para mostrar; no se guarda en la nube. */
  sector?: string;
  scannedAt: string;
}

export interface DamageReport {
  id: string;
  code: string;
  title: string;
  description: string;
  zone: string;
  specificLocation?: string;
  geoLocation?: GeoFix;
  qrVerification?: QrVerification;
  category: string;
  priority: DamagePriority;
  status: DamageStatus;
  reportedByUid?: string;
  reportedBy: {
    id: string;
    name: string;
    role: UserRole;
  };
  reportedAt: string;
  reviewerUids?: string[];
  mediaDamage: MediaAttachment[];
  mediaRepair: MediaAttachment[];
  assignedToUid?: string;
  assignedTo?: {
    id: string;
    name: string;
    role: UserRole;
  };
  estimatedCost?: number;
  actualCost?: number;
  costCurrency?: CurrencyCode;
  costExchangeRateToUsd?: number;
  materialsUsed?: string;
  repairNotes?: string;
  repairedBy?: {
    id: string;
    name: string;
  };
  repairedAt?: string;
  verificationNotes?: string;
  verificationRating?: VerificationRating;
  verifiedBy?: {
    id: string;
    name: string;
    role: UserRole;
  };
  verifiedAt?: string;
  history: HistoryEvent[];
}

export interface AppNotification {
  id: string;
  recipientUid: string;
  title: string;
  message: string;
  type: 'new_report' | 'assigned' | 'repaired' | 'verified' | 'rejected';
  reportId: string;
  reportCode: string;
  createdByUid: string;
  createdByName: string;
  read: boolean;
  createdAt: string;
}

export interface OfflineQueuedReport {
  queueId: string;
  queuedAt: string;
  capturedByHint: string;
  report: DamageReport;
}

export interface MediaCloudConfig {
  videosEnabled: boolean;
  cloudName: string;
  uploadPreset: string;
  updatedByUid?: string;
}

export type ActiveTab = 'panel' | 'danos' | 'campo' | 'verificacion' | 'metricas' | 'equipo';

