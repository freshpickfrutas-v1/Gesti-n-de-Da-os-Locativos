import {
  User as FirebaseUser,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { SEED_DAMAGE_REPORTS } from '../data/seedData';
import {
  IssuedCarnet,
  buildCarnetQrPayload,
  carnetAuthEmail,
  carnetAuthPassword,
  formatCedula,
  generateCarnetToken,
  isCedulaCode,
  normalizeCedula,
  parseCarnetQr,
  publicEmployeeCode,
} from './carnet';
import {
  OperationType,
  auth,
  db,
  getSecondaryAuth,
  handleFirestoreError,
} from '../firebase';
import {
  AppNotification,
  AccountInvite,
  CurrencyCode,
  DamageReport,
  GeoFix,
  HierarchyLevel,
  HistoryEvent,
  MediaAttachment,
  MediaCloudConfig,
  OperarioRosterEntry,
  QrVerification,
  StaffDirectoryEntry,
  User,
  UserRole,
  VerificationRating,
} from '../types';

export const BOOTSTRAP_ADMIN_EMAIL = 'andeanasistente@gmail.com';

const ROLE_ALLOWED_ACTIONS: Record<UserRole, string[]> = {
  admin: [
    'Control total de reparaciones y estados',
    'Auditoría y certificación final de zonas',
    'Métricas ejecutivas, costos e impresión',
    'Gestión de cuentas y permisos operativos',
  ],
  gerente: [
    'Visión completa de todas las zonas y costos',
    'Aprobación y certificación oficial (Sello)',
    'Acceso a informes ejecutivos y métricas',
    'Supervisión general de cumplimiento',
  ],
  supervisor: [
    'Superioridad sobre cuentas de operarios',
    'Ejecutar y documentar reparaciones en finca',
    'Auditar y validar reparaciones con observaciones',
    'Consultar métricas operativas (sin admin)',
  ],
  operario: [
    'Reportar daños en Modo Rápido o formulario',
    'Consultar únicamente el estado de sus reportes',
    'Sin acceso a costos, métricas ni auditoría',
  ],
};

export function getHierarchyLevelForRole(role: UserRole): HierarchyLevel {
  if (role === 'admin' || role === 'gerente') return 1;
  if (role === 'supervisor') return 2;
  return 3;
}

export function getRoleLabelForRole(role: UserRole): string {
  switch (role) {
    case 'admin':
      return 'Administrador General';
    case 'gerente':
      return 'Gerente General';
    case 'supervisor':
      return 'Supervisor de Finca';
    case 'operario':
      return 'Operario de Campo';
  }
}

function clampStr(value: string | undefined, max: number): string {
  return (value ?? '').trim().slice(0, max);
}

function sanitizeId(value: string): string {
  const cleaned = value.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `id_${Date.now()}`;
}

function sanitizeMediaList(
  items: MediaAttachment[],
  stage: 'dano' | 'reparacion'
): MediaAttachment[] {
  return items
    .filter((item) => Boolean(item.url) && !item.url.startsWith('blob:'))
    .slice(0, 4)
    .map((item) => {
      const clean: MediaAttachment = {
        id: sanitizeId(item.id),
        type: item.type === 'video' ? 'video' : 'image',
        url: (item.url || '').slice(0, 240000),
        timestamp: clampStr(item.timestamp, 40) || new Date().toISOString(),
        stage,
      };
      if (item.fileName) clean.fileName = clampStr(item.fileName, 200);
      if (item.caption) clean.caption = clampStr(item.caption, 300);
      return clean;
    });
}

function sanitizeGeoFix(value: unknown): GeoFix | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  const lat = Number(v.lat);
  const lng = Number(v.lng);
  const accuracyM = Number(v.accuracyM);
  if (
    !Number.isFinite(lat) || lat < -90 || lat > 90 ||
    !Number.isFinite(lng) || lng < -180 || lng > 180 ||
    !Number.isFinite(accuracyM) || accuracyM < 0
  ) {
    return null;
  }
  return {
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
    accuracyM: Math.min(Math.round(accuracyM), 100000),
    capturedAt:
      clampStr(typeof v.capturedAt === 'string' ? v.capturedAt : '', 40) ||
      new Date().toISOString(),
  };
}

function sanitizeQrVerification(value: unknown): QrVerification | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  const valve = clampStr(typeof v.valve === 'string' ? v.valve : '', 8).toUpperCase();
  if (!/^\d{1,2}[A-Z]$/.test(valve)) return null;
  const bed = Number(v.bed);
  const hasBed = Number.isInteger(bed) && bed >= 1 && bed <= 999;
  const table = Number(v.table);
  const hasTable = Number.isInteger(table) && table >= 1 && table <= 99;
  return {
    valve,
    ...(hasTable ? { table } : {}),
    ...(hasBed ? { bed } : {}),
    scannedAt:
      clampStr(typeof v.scannedAt === 'string' ? v.scannedAt : '', 40) ||
      new Date().toISOString(),
  };
}

export function buildOperarioAuthEmail(employeeCode: string): string {
  const slug = employeeCode
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-');
  return `op-${slug}@andeanfruit.com`;
}

export function buildOperarioAuthPassword(pin: string): string {
  return `AFC-PIN-${pin.trim()}`;
}

export async function resolveOrBootstrapUserProfile(
  fbUser: FirebaseUser
): Promise<User> {
  const uid = fbUser.uid;
  const email = (fbUser.email || '').toLowerCase();
  const userPath = `users/${uid}`;

  let snap;
  try {
    snap = await getDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (snap.exists()) {
    const data = snap.data();
    if (data.active === false) {
      await signOut(auth);
      throw new Error('Tu cuenta ha sido desactivada por Administración.');
    }
    const role = (data.role as UserRole) || 'operario';
    const resolved: User = {
      id: uid,
      uid,
      name: String(data.name || fbUser.displayName || 'Usuario Andean'),
      role,
      hierarchyLevel:
        (data.hierarchyLevel as HierarchyLevel) ||
        getHierarchyLevelForRole(role),
      roleLabel: String(data.roleLabel || getRoleLabelForRole(role)),
      email: String(data.email || email),
      department: String(data.department || 'Finca Matriz'),
      employeeCode: data.employeeCode ? String(data.employeeCode) : undefined,
      active: data.active !== false,
      allowedActions: ROLE_ALLOWED_ACTIONS[role],
    };

    if (role !== 'operario') {
      const dirPayload: Record<string, unknown> = {
        uid,
        name: clampStr(resolved.name, 100),
        role: resolved.role,
        hierarchyLevel: resolved.hierarchyLevel,
        department: clampStr(resolved.department, 120),
        active: resolved.active !== false,
        updatedAt: serverTimestamp(),
      };
      const publicCode = publicEmployeeCode(resolved.employeeCode);
      if (publicCode) {
        dirPayload.employeeCode = publicCode;
      }
      await setDoc(doc(db, 'staff_directory', uid), dirPayload).catch(
        () => undefined
      );
    }

    return resolved;
  }

  if (email.startsWith('op-') && email.endsWith('@andeanfruit.com')) {
    await signOut(auth);
    throw new Error(
      'Esta cuenta de operario no está autorizada o fue retirada por Administración.'
    );
  }

  let role: UserRole = 'operario';
  let department = 'Cuadrilla de Campo';
  let name = clampStr(fbUser.displayName || email.split('@')[0], 100) || 'Usuario';
  let roleLabel = getRoleLabelForRole('operario');
  let inviteId: string | undefined;

  if (email === BOOTSTRAP_ADMIN_EMAIL) {
    role = 'admin';
    roleLabel = 'Administrador General';
    department = 'Administración de App y Reparaciones';
    name = clampStr(fbUser.displayName || 'Andean Admin', 100);
  } else {
    if (email) {
      try {
        const inviteQuery = query(
          collection(db, 'account_invites'),
          where('email', '==', email)
        );
        const inviteSnap = await getDocs(inviteQuery);
        const activeInvite = inviteSnap.docs.find(
          (d) => d.data().active === true
        );
        if (activeInvite) {
          const inv = activeInvite.data();
          inviteId = activeInvite.id;
          role = (inv.role as UserRole) || 'operario';
          roleLabel = String(inv.roleLabel || getRoleLabelForRole(role));
          department = String(inv.department || 'Finca Matriz');
          name = String(inv.name || name);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'account_invites');
      }
    }

    if (!inviteId) {
      await signOut(auth);
      throw new Error(
        'Tu cuenta de Google aún no está autorizada. Solicita a Administración que registre tu correo.'
      );
    }
  }

  const hierarchyLevel = getHierarchyLevelForRole(role);
  const profilePayload: Record<string, unknown> = {
    uid,
    name: clampStr(name, 100),
    role,
    hierarchyLevel,
    roleLabel: clampStr(roleLabel, 80),
    email: clampStr(email, 160),
    department: clampStr(department, 120),
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (inviteId) {
    profilePayload.inviteId = inviteId;
  }

  const batch = writeBatch(db);
  batch.set(doc(db, 'users', uid), profilePayload);
  batch.set(doc(db, 'staff_directory', uid), {
    uid,
    name: clampStr(name, 100),
    role,
    hierarchyLevel,
    department: clampStr(department, 120),
    active: true,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, userPath);
  }

  return {
    id: uid,
    uid,
    name: String(profilePayload.name),
    role,
    hierarchyLevel,
    roleLabel,
    email,
    department,
    active: true,
    allowedActions: ROLE_ALLOWED_ACTIONS[role],
  };
}

function mapDocToDamageReport(
  docId: string,
  d: Record<string, any>
): DamageReport {
  return {
    id: docId,
    code: String(d.code || ''),
    title: String(d.title || ''),
    description: String(d.description || ''),
    zone: String(d.zone || ''),
    specificLocation: d.specificLocation
      ? String(d.specificLocation)
      : undefined,
    geoLocation: sanitizeGeoFix(d.geoLocation) || undefined,
    qrVerification: sanitizeQrVerification(d.qrVerification) || undefined,
    category: String(d.category || ''),
    priority:
      d.priority === 'critica'
        ? 'alta'
        : (d.priority as DamageReport['priority']) || 'media',
    status: d.status,
    reportedByUid: d.reportedByUid ? String(d.reportedByUid) : undefined,
    reportedBy: d.reportedBy,
    reportedAt: String(d.reportedAt || new Date().toISOString()),
    reviewerUids: Array.isArray(d.reviewerUids)
      ? (d.reviewerUids as string[])
      : [],
    mediaDamage: Array.isArray(d.mediaDamage)
      ? (d.mediaDamage as MediaAttachment[])
      : [],
    mediaRepair: Array.isArray(d.mediaRepair)
      ? (d.mediaRepair as MediaAttachment[])
      : [],
    assignedToUid: d.assignedToUid ? String(d.assignedToUid) : undefined,
    assignedTo: d.assignedTo,
    estimatedCost:
      typeof d.estimatedCost === 'number' ? d.estimatedCost : undefined,
    actualCost:
      typeof d.actualCost === 'number' ? d.actualCost : undefined,
    costCurrency: d.costCurrency
      ? (String(d.costCurrency) as CurrencyCode)
      : 'USD',
    costExchangeRateToUsd:
      typeof d.costExchangeRateToUsd === 'number'
        ? d.costExchangeRateToUsd
        : undefined,
    materialsUsed: d.materialsUsed ? String(d.materialsUsed) : undefined,
    repairNotes: d.repairNotes ? String(d.repairNotes) : undefined,
    repairedBy: d.repairedBy,
    repairedAt: d.repairedAt ? String(d.repairedAt) : undefined,
    verificationNotes: d.verificationNotes
      ? String(d.verificationNotes)
      : undefined,
    verificationRating: d.verificationRating,
    verifiedBy: d.verifiedBy,
    verifiedAt: d.verifiedAt ? String(d.verifiedAt) : undefined,
    history: [],
  };
}

export function subscribeToDamageReports(
  currentUser: User,
  onData: (reports: DamageReport[]) => void,
  onError?: (err: Error) => void
): () => void {
  const uid = currentUser.uid || currentUser.id;
  const isBootstrap =
    currentUser.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL;

  if (currentUser.role === 'operario' && !isBootstrap) {
    const ownedMap = new Map<string, DamageReport>();
    const assignedMap = new Map<string, DamageReport>();

    const emitMerged = () => {
      const merged = new Map<string, DamageReport>([
        ...ownedMap,
        ...assignedMap,
      ]);
      const items = Array.from(merged.values()).sort(
        (a, b) =>
          new Date(b.reportedAt).getTime() - new Date(a.reportedAt).getTime()
      );
      onData(items);
    };

    const unsubOwned = onSnapshot(
      query(
        collection(db, 'damage_reports'),
        where('reportedByUid', '==', uid)
      ),
      (snapshot) => {
        ownedMap.clear();
        snapshot.docs.forEach((docSnap) => {
          ownedMap.set(
            docSnap.id,
            mapDocToDamageReport(docSnap.id, docSnap.data())
          );
        });
        emitMerged();
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'damage_reports');
        } catch (wrapped) {
          if (onError && wrapped instanceof Error) onError(wrapped);
        }
      }
    );

    const unsubAssigned = onSnapshot(
      query(
        collection(db, 'damage_reports'),
        where('assignedToUid', '==', uid)
      ),
      (snapshot) => {
        assignedMap.clear();
        snapshot.docs.forEach((docSnap) => {
          assignedMap.set(
            docSnap.id,
            mapDocToDamageReport(docSnap.id, docSnap.data())
          );
        });
        emitMerged();
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'damage_reports');
        } catch (wrapped) {
          if (onError && wrapped instanceof Error) onError(wrapped);
        }
      }
    );

    return () => {
      unsubOwned();
      unsubAssigned();
    };
  }

  // Niveles 1 y 2 (administración, gerencia y supervisión) ven todos los reportes.
  const seesAll =
    isBootstrap ||
    ((currentUser.role === 'admin' ||
      currentUser.role === 'gerente' ||
      currentUser.role === 'supervisor') &&
      currentUser.active !== false);
  const q = seesAll
    ? query(collection(db, 'damage_reports'))
    : query(
        collection(db, 'damage_reports'),
        where('reviewerUids', 'array-contains', uid)
      );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: DamageReport[] = snapshot.docs.map((docSnap) =>
        mapDocToDamageReport(docSnap.id, docSnap.data())
      );

      items.sort(
        (a, b) =>
          new Date(b.reportedAt).getTime() - new Date(a.reportedAt).getTime()
      );
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'damage_reports');
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export function subscribeToReportHistory(
  report: DamageReport,
  currentUser: User,
  onData: (events: HistoryEvent[]) => void
): () => void {
  const uid = currentUser.uid || currentUser.id;
  const isBootstrap =
    currentUser.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL;
  const colRef = collection(db, 'damage_reports', report.id, 'history');

  const isAssignedOnly =
    currentUser.role === 'operario' &&
    report.assignedToUid === uid &&
    report.reportedByUid !== uid;

  const q = isBootstrap || currentUser.role !== 'operario'
    ? query(colRef)
    : currentUser.role === 'operario'
    ? isAssignedOnly
      ? query(colRef, where('assignedToUid', '==', uid))
      : query(colRef, where('reportOwnerUid', '==', uid))
    : query(colRef, where('reviewerUids', 'array-contains', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const events: HistoryEvent[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          action: String(data.action || ''),
          userUid: data.userUid ? String(data.userUid) : undefined,
          reportOwnerUid: data.reportOwnerUid
            ? String(data.reportOwnerUid)
            : undefined,
          assignedToUid: data.assignedToUid
            ? String(data.assignedToUid)
            : undefined,
          reviewerUids: Array.isArray(data.reviewerUids)
            ? (data.reviewerUids as string[])
            : [],
          userName: String(data.userName || ''),
          userRole: data.userRole as UserRole,
          timestamp: String(data.timestamp || ''),
          note: data.note ? String(data.note) : undefined,
        };
      });
      events.sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );
      onData(events);
    },
    (error) => {
      handleFirestoreError(
        error,
        OperationType.LIST,
        `damage_reports/${report.id}/history`
      );
    }
  );
}

export async function createDamageReportInCloud(
  report: DamageReport,
  currentUser: User,
  reviewerUids: string[]
): Promise<void> {
  const uid = currentUser.uid || currentUser.id;
  const reportId = sanitizeId(report.id);
  const safeReviewerUids = Array.from(new Set(reviewerUids))
    .filter(Boolean)
    .slice(0, 30);

  const reportRef = doc(db, 'damage_reports', reportId);
  const initialEvent = report.history[0] || {
    id: `hist-${Date.now()}`,
    action: 'Daño locativo registrado',
    userName: currentUser.name,
    userRole: currentUser.role,
    timestamp: new Date().toISOString(),
    note: `Registrado en la zona: ${report.zone}`,
  };
  const eventId = sanitizeId(initialEvent.id);
  const eventRef = doc(db, 'damage_reports', reportId, 'history', eventId);

  const reportPayload: Record<string, unknown> = {
    id: reportId,
    code: clampStr(report.code, 32),
    title: clampStr(report.title, 200),
    description: clampStr(report.description, 2000),
    zone: clampStr(report.zone, 160),
    category: clampStr(report.category, 120),
    priority: report.priority,
    status: 'reportado',
    reportedByUid: uid,
    reportedBy: {
      id: uid,
      name: clampStr(currentUser.name, 100),
      role: currentUser.role,
    },
    reportedAt: clampStr(report.reportedAt, 40) || new Date().toISOString(),
    reviewerUids: safeReviewerUids,
    mediaDamage: sanitizeMediaList(report.mediaDamage, 'dano'),
    mediaRepair: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (report.specificLocation?.trim()) {
    reportPayload.specificLocation = clampStr(report.specificLocation, 200);
  }
  const geo = sanitizeGeoFix(report.geoLocation);
  if (geo) {
    reportPayload.geoLocation = geo;
  }
  const qr = sanitizeQrVerification(report.qrVerification);
  if (qr) {
    reportPayload.qrVerification = qr;
  }
  if (
    typeof report.estimatedCost === 'number' &&
    !Number.isNaN(report.estimatedCost) &&
    report.estimatedCost >= 0
  ) {
    reportPayload.estimatedCost = Math.min(report.estimatedCost, 1000000000);
    if (report.costCurrency) {
      reportPayload.costCurrency = report.costCurrency;
    }
    if (
      typeof report.costExchangeRateToUsd === 'number' &&
      report.costExchangeRateToUsd > 0
    ) {
      reportPayload.costExchangeRateToUsd = report.costExchangeRateToUsd;
    }
  }

  const eventPayload: Record<string, unknown> = {
    id: eventId,
    action: clampStr(initialEvent.action, 200),
    userUid: uid,
    reportOwnerUid: uid,
    reviewerUids: safeReviewerUids,
    userName: clampStr(currentUser.name, 100),
    userRole: currentUser.role,
    timestamp: clampStr(initialEvent.timestamp, 40) || new Date().toISOString(),
    createdAt: serverTimestamp(),
  };
  if (initialEvent.note?.trim()) {
    eventPayload.note = clampStr(initialEvent.note, 1000);
  }

  const batch = writeBatch(db);
  batch.set(reportRef, reportPayload);
  batch.set(eventRef, eventPayload);

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `damage_reports/${reportId}`
    );
  }

  await dispatchNotificationsInCloud(
    safeReviewerUids,
    {
      title: `Nuevo daño reportado (${clampStr(report.code, 32)})`,
      message: `${clampStr(report.title, 140)} · ${clampStr(report.zone, 120)}`,
      type: 'new_report',
      reportId,
      reportCode: clampStr(report.code, 32),
    },
    currentUser
  );
}

export async function assignRepairInCloud(
  report: DamageReport,
  assignee: {
    uid: string;
    name: string;
    role: UserRole;
    note?: string;
  },
  currentUser: User
): Promise<void> {
  const uid = currentUser.uid || currentUser.id;
  const reportId = sanitizeId(report.id);
  const reportRef = doc(db, 'damage_reports', reportId);
  const eventId = `hist_${Date.now()}`;
  const eventRef = doc(db, 'damage_reports', reportId, 'history', eventId);
  const nowIso = new Date().toISOString();

  const updateData: Record<string, unknown> = {
    status: 'en_proceso',
    assignedToUid: sanitizeId(assignee.uid),
    assignedTo: {
      id: sanitizeId(assignee.uid),
      name: clampStr(assignee.name, 100),
      role: assignee.role,
    },
    updatedAt: serverTimestamp(),
  };

  const eventPayload: Record<string, unknown> = {
    id: eventId,
    action: `Asignado a ${clampStr(assignee.name, 80)} · En Reparación`,
    userUid: uid,
    reportOwnerUid: report.reportedByUid || report.reportedBy.id,
    assignedToUid: sanitizeId(assignee.uid),
    reviewerUids: (report.reviewerUids || []).slice(0, 30),
    userName: clampStr(currentUser.name, 100),
    userRole: currentUser.role,
    timestamp: nowIso,
    createdAt: serverTimestamp(),
  };
  if (assignee.note?.trim()) {
    eventPayload.note = clampStr(assignee.note, 1000);
  }

  const batch = writeBatch(db);
  batch.update(reportRef, updateData);
  batch.set(eventRef, eventPayload);

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `damage_reports/${reportId}`
    );
  }

  await dispatchNotificationsInCloud(
    [sanitizeId(assignee.uid)],
    {
      title: `Tarea asignada (${clampStr(report.code, 32)})`,
      message: `Se te asignó la reparación: ${clampStr(report.title, 140)} · ${clampStr(report.zone, 120)}`,
      type: 'assigned',
      reportId,
      reportCode: clampStr(report.code, 32),
    },
    currentUser
  );
}

export async function saveRepairInCloud(
  report: DamageReport,
  payload: {
    repairNotes: string;
    materialsUsed: string;
    actualCost?: number;
    costCurrency?: CurrencyCode;
    costExchangeRateToUsd?: number;
    mediaRepair: MediaAttachment[];
    repairedBy: { id: string; name: string };
  },
  currentUser: User
): Promise<void> {
  const uid = currentUser.uid || currentUser.id;
  const reportId = sanitizeId(report.id);
  const reportRef = doc(db, 'damage_reports', reportId);
  const eventId = `hist_${Date.now()}`;
  const eventRef = doc(db, 'damage_reports', reportId, 'history', eventId);

  const isOperario = currentUser.role === 'operario';
  const safeCost = Math.max(
    0,
    Math.min(Number(payload.actualCost) || 0, 1000000000)
  );
  const currency: CurrencyCode = payload.costCurrency || 'COP';
  const nowIso = new Date().toISOString();

  const updateData: Record<string, unknown> = {
    status: 'reparado',
    repairNotes: clampStr(payload.repairNotes, 2000),
    materialsUsed: clampStr(payload.materialsUsed, 1000),
    mediaRepair: sanitizeMediaList(payload.mediaRepair, 'reparacion'),
    repairedBy: {
      id: uid,
      name: clampStr(payload.repairedBy.name || currentUser.name, 100),
    },
    repairedAt: nowIso,
    updatedAt: serverTimestamp(),
  };

  if (!isOperario) {
    updateData.actualCost = safeCost;
    updateData.costCurrency = currency;
    if (
      typeof payload.costExchangeRateToUsd === 'number' &&
      payload.costExchangeRateToUsd > 0
    ) {
      updateData.costExchangeRateToUsd = payload.costExchangeRateToUsd;
    }
  }

  const eventPayload: Record<string, unknown> = {
    id: eventId,
    action: 'Arreglo reportado y documentado',
    userUid: uid,
    reportOwnerUid: report.reportedByUid || report.reportedBy.id,
    reviewerUids: (report.reviewerUids || []).slice(0, 30),
    userName: clampStr(currentUser.name, 100),
    userRole: currentUser.role,
    timestamp: nowIso,
    note: isOperario
      ? 'Evidencia de reparación cargada en campo.'
      : `Evidencia fotográfica/video adjuntada. Costo registrado: ${safeCost.toLocaleString()} ${currency}.`,
    createdAt: serverTimestamp(),
  };
  if (report.assignedToUid) {
    eventPayload.assignedToUid = report.assignedToUid;
  }

  const batch = writeBatch(db);
  batch.update(reportRef, updateData);
  batch.set(eventRef, eventPayload);

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `damage_reports/${reportId}`
    );
  }

  await dispatchNotificationsInCloud(
    report.reviewerUids || [],
    {
      title: `Arreglo listo para auditar (${clampStr(report.code, 32)})`,
      message: `${clampStr(currentUser.name, 60)} reportó arreglo en ${clampStr(report.zone, 100)}.`,
      type: 'repaired',
      reportId,
      reportCode: clampStr(report.code, 32),
    },
    currentUser
  );
}

export async function saveVerificationInCloud(
  report: DamageReport,
  rating: VerificationRating,
  notes: string,
  approved: boolean,
  currentUser: User
): Promise<void> {
  const uid = currentUser.uid || currentUser.id;
  const reportId = sanitizeId(report.id);
  const reportRef = doc(db, 'damage_reports', reportId);
  const eventId = `hist_${Date.now()}`;
  const eventRef = doc(db, 'damage_reports', reportId, 'history', eventId);
  const nowIso = new Date().toISOString();

  const updateData: Record<string, unknown> = {
    status: approved ? 'verificado' : 'rechazado',
    verificationRating: rating,
    verificationNotes: clampStr(notes, 2000),
    verifiedBy: {
      id: uid,
      name: clampStr(currentUser.name, 100),
      role: currentUser.role,
    },
    verifiedAt: nowIso,
    updatedAt: serverTimestamp(),
  };

  const eventPayload: Record<string, unknown> = {
    id: eventId,
    action: approved
      ? 'Zona Reparada Verificada y Certificada'
      : 'Reparación Devuelta con Observaciones',
    userUid: uid,
    reportOwnerUid: report.reportedByUid || report.reportedBy.id,
    reviewerUids: (report.reviewerUids || []).slice(0, 30),
    userName: clampStr(currentUser.name, 100),
    userRole: currentUser.role,
    timestamp: nowIso,
    note: clampStr(`Dictamen: ${notes}`, 1000),
    createdAt: serverTimestamp(),
  };
  if (report.assignedToUid) {
    eventPayload.assignedToUid = report.assignedToUid;
  }

  const batch = writeBatch(db);
  batch.update(reportRef, updateData);
  batch.set(eventRef, eventPayload);

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `damage_reports/${reportId}`
    );
  }

  const recipients = [
    report.reportedByUid || report.reportedBy.id,
    report.assignedToUid || '',
  ].filter(Boolean);

  await dispatchNotificationsInCloud(
    recipients,
    {
      title: approved
        ? `Trabajo verificado (${clampStr(report.code, 32)})`
        : `Trabajo devuelto con observaciones (${clampStr(report.code, 32)})`,
      message: clampStr(notes, 240),
      type: approved ? 'verified' : 'rejected',
      reportId,
      reportCode: clampStr(report.code, 32),
    },
    currentUser
  );
}

async function dispatchNotificationsInCloud(
  recipientUids: string[],
  input: {
    title: string;
    message: string;
    type: AppNotification['type'];
    reportId: string;
    reportCode: string;
  },
  currentUser: User
): Promise<void> {
  const senderUid = currentUser.uid || currentUser.id;
  const targets = Array.from(new Set(recipientUids))
    .map((id) => sanitizeId(id))
    .filter((id) => Boolean(id) && id !== senderUid)
    .slice(0, 25);

  if (targets.length === 0) return;

  const batch = writeBatch(db);
  targets.forEach((recipientUid, idx) => {
    const notifId = sanitizeId(`notif_${Date.now()}_${idx}_${recipientUid.slice(0, 8)}`);
    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      recipientUid,
      title: clampStr(input.title, 140),
      message: clampStr(input.message, 400),
      type: input.type,
      reportId: sanitizeId(input.reportId),
      reportCode: clampStr(input.reportCode, 32),
      createdByUid: sanitizeId(senderUid),
      createdByName: clampStr(currentUser.name, 100),
      read: false,
      createdAt: serverTimestamp(),
    });
  });

  await batch.commit().catch((err) => {
    console.warn('No se pudieron enviar algunas notificaciones:', err);
  });
}

export function subscribeToNotifications(
  currentUser: User,
  onData: (items: AppNotification[]) => void
): () => void {
  const uid = currentUser.uid || currentUser.id;
  const q = query(
    collection(db, 'notifications'),
    where('recipientUid', '==', uid)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: AppNotification[] = snap.docs.map((d) => {
        const data = d.data();
        const createdAtTs = data.createdAt as { toDate?: () => Date } | undefined;
        const iso =
          createdAtTs && typeof createdAtTs.toDate === 'function'
            ? createdAtTs.toDate().toISOString()
            : typeof data.createdAt === 'string'
            ? data.createdAt
            : new Date().toISOString();
        return {
          id: d.id,
          recipientUid: String(data.recipientUid || ''),
          title: String(data.title || ''),
          message: String(data.message || ''),
          type: (data.type as AppNotification['type']) || 'new_report',
          reportId: String(data.reportId || ''),
          reportCode: String(data.reportCode || ''),
          createdByUid: String(data.createdByUid || ''),
          createdByName: String(data.createdByName || ''),
          read: Boolean(data.read),
          createdAt: iso,
        };
      });
      list.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      onData(list.slice(0, 40));
    },
    (err) => {
      console.warn('Error en listener de notificaciones:', err);
    }
  );
}

export async function markNotificationAsReadInCloud(
  notificationId: string
): Promise<void> {
  await updateDoc(doc(db, 'notifications', sanitizeId(notificationId)), {
    read: true,
  }).catch(() => undefined);
}

export async function markAllNotificationsAsReadInCloud(
  items: AppNotification[]
): Promise<void> {
  const unread = items.filter((n) => !n.read).slice(0, 40);
  if (unread.length === 0) return;
  const batch = writeBatch(db);
  for (const n of unread) {
    batch.update(doc(db, 'notifications', sanitizeId(n.id)), { read: true });
  }
  await batch.commit().catch(() => undefined);
}

export async function seedSampleReportsToCloud(
  currentUser: User,
  reviewerUids: string[]
): Promise<void> {
  const uid = currentUser.uid || currentUser.id;
  const safeReviewerUids = Array.from(new Set([uid, ...reviewerUids]))
    .filter(Boolean)
    .slice(0, 30);

  for (const sample of SEED_DAMAGE_REPORTS) {
    const reportId = sanitizeId(sample.id);
    const reportRef = doc(db, 'damage_reports', reportId);
    const batch = writeBatch(db);

    const payload: Record<string, unknown> = {
      id: reportId,
      code: sample.code,
      title: clampStr(sample.title, 200),
      description: clampStr(sample.description, 2000),
      zone: clampStr(sample.zone, 160),
      category: clampStr(sample.category, 120),
      priority: sample.priority,
      status: sample.status,
      reportedByUid: uid,
      reportedBy: {
        id: uid,
        name: clampStr(currentUser.name, 100),
        role: currentUser.role,
      },
      reportedAt: sample.reportedAt,
      reviewerUids: safeReviewerUids,
      mediaDamage: sanitizeMediaList(sample.mediaDamage, 'dano'),
      mediaRepair: sanitizeMediaList(sample.mediaRepair, 'reparacion'),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (sample.specificLocation) {
      payload.specificLocation = clampStr(sample.specificLocation, 200);
    }
    if (typeof sample.estimatedCost === 'number') {
      payload.estimatedCost = sample.estimatedCost;
    }
    if (typeof sample.actualCost === 'number') {
      payload.actualCost = sample.actualCost;
    }
    if (sample.materialsUsed) {
      payload.materialsUsed = clampStr(sample.materialsUsed, 1000);
    }
    if (sample.repairNotes) {
      payload.repairNotes = clampStr(sample.repairNotes, 2000);
    }
    if (sample.repairedBy) {
      payload.repairedBy = {
        id: uid,
        name: clampStr(sample.repairedBy.name, 100),
      };
    }
    if (sample.repairedAt) payload.repairedAt = sample.repairedAt;
    if (sample.verificationNotes) {
      payload.verificationNotes = clampStr(sample.verificationNotes, 2000);
    }
    if (sample.verificationRating) {
      payload.verificationRating = sample.verificationRating;
    }
    if (sample.verifiedBy) {
      payload.verifiedBy = {
        id: uid,
        name: clampStr(sample.verifiedBy.name, 100),
        role: sample.verifiedBy.role,
      };
    }
    if (sample.verifiedAt) payload.verifiedAt = sample.verifiedAt;

    batch.set(reportRef, payload);

    for (const h of sample.history.slice(0, 5)) {
      const eventId = sanitizeId(`${reportId}_${h.id}`);
      const eventRef = doc(db, 'damage_reports', reportId, 'history', eventId);
      const eventData: Record<string, unknown> = {
        id: eventId,
        action: clampStr(h.action, 200),
        userUid: uid,
        reportOwnerUid: uid,
        reviewerUids: safeReviewerUids,
        userName: clampStr(h.userName, 100),
        userRole: h.userRole,
        timestamp: h.timestamp,
        createdAt: serverTimestamp(),
      };
      if (h.note) eventData.note = clampStr(h.note, 1000);
      batch.set(eventRef, eventData);
    }

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.WRITE,
        `damage_reports/${reportId}`
      );
    }
  }
}

export function subscribeToAdminDirectories(
  currentUser: User,
  callbacks: {
    onUsers: (users: User[]) => void;
    onInvites: (invites: AccountInvite[]) => void;
    onOperarios: (entries: OperarioRosterEntry[]) => void;
  }
): () => void {
  const uid = currentUser.uid || currentUser.id;
  // La cuenta principal y cualquier Administrador activo administran el equipo.
  const isBootstrap =
    currentUser.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL ||
    (currentUser.role === 'admin' && currentUser.active !== false);

  const unsubscribers: Array<() => void> = [];

  if (isBootstrap) {
    unsubscribers.push(
      onSnapshot(
        collection(db, 'users'),
        (snap) => {
          const list: User[] = snap.docs.map((d) => {
            const data = d.data();
            const role = (data.role as UserRole) || 'operario';
            return {
              id: d.id,
              uid: String(data.uid || d.id),
              name: String(data.name || ''),
              role,
              hierarchyLevel:
                (data.hierarchyLevel as HierarchyLevel) ||
                getHierarchyLevelForRole(role),
              roleLabel: String(data.roleLabel || getRoleLabelForRole(role)),
              email: String(data.email || ''),
              department: String(data.department || ''),
              employeeCode: data.employeeCode
                ? String(data.employeeCode)
                : undefined,
              active: data.active !== false,
              allowedActions: ROLE_ALLOWED_ACTIONS[role],
            };
          });
          callbacks.onUsers(list);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'users')
      )
    );
  }

  const invitesQuery = isBootstrap
    ? query(collection(db, 'account_invites'))
    : query(
        collection(db, 'account_invites'),
        where('email', '==', currentUser.email.toLowerCase())
      );

  unsubscribers.push(
    onSnapshot(
      invitesQuery,
      (snap) => {
        const list: AccountInvite[] = snap.docs.map((d) => {
          const data = d.data();
          const role = (data.role as UserRole) || 'supervisor';
          return {
            id: d.id,
            email: String(data.email || ''),
            name: String(data.name || ''),
            role,
            hierarchyLevel:
              (data.hierarchyLevel as HierarchyLevel) ||
              getHierarchyLevelForRole(role),
            roleLabel: String(data.roleLabel || getRoleLabelForRole(role)),
            department: String(data.department || ''),
            active: data.active !== false,
            createdByUid: String(data.createdByUid || ''),
          };
        });
        callbacks.onInvites(list);
      },
      (error) =>
        handleFirestoreError(error, OperationType.LIST, 'account_invites')
    )
  );

  const rosterQuery = isBootstrap
    ? query(collection(db, 'operario_roster'))
    : query(
        collection(db, 'operario_roster'),
        where('createdByUid', '==', uid)
      );

  if (currentUser.role === 'admin') {
    unsubscribers.push(
      onSnapshot(
        rosterQuery,
        (snap) => {
          const list: OperarioRosterEntry[] = snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              employeeCode: String(data.employeeCode || ''),
              name: String(data.name || ''),
              department: String(data.department || ''),
              zone: String(data.zone || ''),
              active: data.active !== false,
              pinConfigured: Boolean(data.pinConfigured),
              createdByUid: String(data.createdByUid || ''),
              hireDate:
                typeof data.hireDate === 'string' ? data.hireDate : undefined,
              carnetVersion:
                typeof data.carnetVersion === 'number'
                  ? data.carnetVersion
                  : undefined,
            };
          });
          callbacks.onOperarios(list);
        },
        (error) =>
          handleFirestoreError(error, OperationType.LIST, 'operario_roster')
      )
    );
  }

  return () => {
    for (const unsub of unsubscribers) {
      unsub();
    }
  };
}

export async function createAccountInviteInCloud(
  currentUser: User,
  input: {
    email: string;
    name: string;
    role: UserRole;
    department: string;
  }
): Promise<void> {
  const uid = currentUser.uid || currentUser.id;
  const inviteId = `inv_${Date.now()}_${Math.random()
    .toString(36)
    .substring(2, 6)}`;
  const hierarchyLevel = getHierarchyLevelForRole(input.role);
  const roleLabel = getRoleLabelForRole(input.role);

  try {
    await setDoc(doc(db, 'account_invites', inviteId), {
      id: inviteId,
      email: clampStr(input.email.toLowerCase(), 160),
      name: clampStr(input.name, 100),
      role: input.role,
      hierarchyLevel,
      roleLabel,
      department: clampStr(input.department, 120),
      active: true,
      createdByUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `account_invites/${inviteId}`
    );
  }
}

export function subscribeToStaffDirectory(
  onData: (entries: StaffDirectoryEntry[]) => void
): () => void {
  const q = query(
    collection(db, 'staff_directory'),
    where('active', '==', true)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: StaffDirectoryEntry[] = snap.docs.map((d) => {
        const data = d.data();
        const role = (data.role as UserRole) || 'operario';
        return {
          uid: String(data.uid || d.id),
          name: String(data.name || ''),
          role,
          hierarchyLevel:
            (data.hierarchyLevel as HierarchyLevel) ||
            getHierarchyLevelForRole(role),
          department: String(data.department || ''),
          employeeCode: data.employeeCode
            ? String(data.employeeCode)
            : undefined,
          active: data.active !== false,
        };
      });
      onData(list);
    },
    (error) => {
      console.error('Staff directory listener error:', error);
    }
  );
}

export async function createOperarioWithPinClient(
  currentUser: User,
  input: {
    employeeCode: string;
    name: string;
    department: string;
    zone: string;
    pin: string;
  }
): Promise<void> {
  const adminUid =
    auth.currentUser?.uid || currentUser.uid || currentUser.id;
  if (!auth.currentUser || currentUser.role !== 'admin') {
    throw new Error(
      'Debes iniciar sesión como Administrador para crear operarios.'
    );
  }

  const cleanCode = input.employeeCode.trim().toUpperCase();
  const cleanPin = input.pin.trim();
  if (!/^[A-Z0-9_-]{2,32}$/.test(cleanCode)) {
    throw new Error(
      'Código de empleado inválido (usa de 2 a 32 letras, números, - o _).'
    );
  }
  if (!/^\d{4,6}$/.test(cleanPin)) {
    throw new Error('El PIN debe tener entre 4 y 6 dígitos numéricos.');
  }

  const opEmail = buildOperarioAuthEmail(cleanCode);
  const opPassword = buildOperarioAuthPassword(cleanPin);
  const secondaryAuth = getSecondaryAuth();

  let operarioUid = '';
  try {
    const cred = await createUserWithEmailAndPassword(
      secondaryAuth,
      opEmail,
      opPassword
    );
    operarioUid = cred.user.uid;
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';
    if (code === 'auth/email-already-in-use') {
      throw new Error(
        `Ya existe una cuenta registrada con el código ${cleanCode}.`
      );
    }
    if (code === 'auth/operation-not-allowed') {
      throw new Error(
        'Falta activar el proveedor "Correo electrónico / contraseña" en Firebase Console para crear operarios con Código y PIN.'
      );
    }
    throw new Error(
      error instanceof Error
        ? error.message
        : 'No se pudo crear la credencial del operario.'
    );
  } finally {
    await signOut(secondaryAuth).catch(() => undefined);
  }

  const rosterRef = doc(db, 'operario_roster', operarioUid);
  const userRef = doc(db, 'users', operarioUid);
  const staffRef = doc(db, 'staff_directory', operarioUid);
  const batch = writeBatch(db);

  batch.set(rosterRef, {
    id: operarioUid,
    employeeCode: cleanCode,
    name: clampStr(input.name, 100),
    department: clampStr(input.department || 'Cuadrilla de Campo', 120),
    zone: clampStr(input.zone || 'Finca Matriz', 160),
    active: true,
    pinConfigured: true,
    createdByUid: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(userRef, {
    uid: operarioUid,
    name: clampStr(input.name, 100),
    role: 'operario',
    hierarchyLevel: 3,
    roleLabel: getRoleLabelForRole('operario'),
    email: opEmail,
    department: clampStr(input.department || 'Cuadrilla de Campo', 120),
    employeeCode: cleanCode,
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(staffRef, {
    uid: operarioUid,
    name: clampStr(input.name, 100),
    role: 'operario',
    hierarchyLevel: 3,
    department: clampStr(input.department || 'Cuadrilla de Campo', 120),
    employeeCode: cleanCode,
    active: true,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `operario_roster/${operarioUid}`
    );
  }
}

export async function toggleOperarioActiveClient(
  entry: OperarioRosterEntry
): Promise<void> {
  await setOperarioActiveClient(entry, !entry.active);
}

/** Activa o desactiva un operario con un valor explícito (no depende de datos viejos). */
export async function setOperarioActiveClient(
  entry: OperarioRosterEntry,
  nextActive: boolean
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'operario_roster', entry.id), {
    active: nextActive,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', entry.id), {
    active: nextActive,
    updatedAt: serverTimestamp(),
  });
  batch.set(
    doc(db, 'staff_directory', entry.id),
    {
      uid: entry.id,
      name: clampStr(entry.name, 100),
      role: 'operario',
      hierarchyLevel: 3,
      department: clampStr(entry.department || 'Cuadrilla de Campo', 120),
      ...(publicEmployeeCode(entry.employeeCode)
        ? { employeeCode: publicEmployeeCode(entry.employeeCode) }
        : {}),
      active: nextActive,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `operario_roster/${entry.id}`
    );
  }
}

const DEFAULT_STAFF_AREA = 'Operario Agrícola';

/**
 * Crea la cuenta de un trabajador con carnet QR + cédula y devuelve lo que se
 * necesita para imprimir el carnet. La clave del QR no se guarda en ningún lado:
 * hay que imprimir el carnet ahora o emitir uno nuevo después.
 */
export async function createOperarioWithCarnetClient(
  currentUser: User,
  input: { cedula: string; name: string; hireDate: string; area?: string },
  startVersion = 1
): Promise<IssuedCarnet> {
  const adminUid = auth.currentUser?.uid || currentUser.uid || currentUser.id;
  if (!auth.currentUser || currentUser.role !== 'admin') {
    throw new Error('Debes iniciar sesión como Administrador para crear carnets.');
  }
  const cedula = normalizeCedula(input.cedula);
  if (!cedula) {
    throw new Error('La cédula debe tener entre 5 y 12 dígitos.');
  }
  const name = input.name.replace(/\s+/g, ' ').trim();
  if (name.length < 2) {
    throw new Error('Escribe el nombre completo del trabajador.');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.hireDate)) {
    throw new Error('La fecha de ingreso no es válida.');
  }
  const area = (input.area || '').trim().length >= 2 ? input.area!.trim() : DEFAULT_STAFF_AREA;

  const token = generateCarnetToken();
  const secondaryAuth = getSecondaryAuth();
  let operarioUid = '';
  let version = Math.max(1, Math.floor(startVersion));
  let opEmail = '';
  try {
    // Si quedó una cuenta a medio crear con esta versión, se usa la siguiente.
    for (let attempt = 0; attempt < 5 && !operarioUid; attempt++, version++) {
      opEmail = await carnetAuthEmail(cedula, version);
      try {
        const cred = await createUserWithEmailAndPassword(
          secondaryAuth,
          opEmail,
          carnetAuthPassword(token)
        );
        operarioUid = cred.user.uid;
      } catch (error) {
        const code =
          typeof error === 'object' && error !== null && 'code' in error
            ? String((error as { code?: unknown }).code)
            : '';
        if (code === 'auth/email-already-in-use') continue;
        if (code === 'auth/operation-not-allowed') {
          throw new Error(
            'Falta activar el proveedor "Correo electrónico / contraseña" en Firebase Console.'
          );
        }
        if (code === 'auth/too-many-requests') {
          throw new Error(
            'Firebase pidió una pausa por muchas cuentas seguidas. Espera unos minutos y continúa.'
          );
        }
        throw new Error(
          error instanceof Error ? error.message : 'No se pudo crear la cuenta del trabajador.'
        );
      }
    }
  } finally {
    await signOut(secondaryAuth).catch(() => undefined);
  }
  if (!operarioUid) {
    throw new Error(
      `No se pudo crear el carnet de ${formatCedula(cedula)}: ya hay varias cuentas con esa cédula.`
    );
  }
  version -= 1; // el ciclo sumó uno después de crear la cuenta

  const batch = writeBatch(db);
  batch.set(doc(db, 'operario_roster', operarioUid), {
    id: operarioUid,
    employeeCode: cedula,
    name: clampStr(name, 100),
    department: clampStr(area, 120),
    zone: 'Finca Matriz',
    active: true,
    pinConfigured: true,
    hireDate: input.hireDate,
    carnetVersion: version,
    createdByUid: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', operarioUid), {
    uid: operarioUid,
    name: clampStr(name, 100),
    role: 'operario',
    hierarchyLevel: 3,
    roleLabel: getRoleLabelForRole('operario'),
    email: opEmail,
    department: clampStr(area, 120),
    employeeCode: cedula,
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  // El directorio lo ven todos: va sin cédula.
  batch.set(doc(db, 'staff_directory', operarioUid), {
    uid: operarioUid,
    name: clampStr(name, 100),
    role: 'operario',
    hierarchyLevel: 3,
    department: clampStr(area, 120),
    active: true,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `operario_roster/${operarioUid}`);
  }

  return {
    uid: operarioUid,
    name: clampStr(name, 100),
    cedula,
    area: clampStr(area, 120),
    hireDate: input.hireDate,
    version,
    qrPayload: buildCarnetQrPayload(version, token),
  };
}

/** Emite un carnet nuevo y deja inactivo el anterior (perdido o dañado). */
export async function reissueCarnetClient(
  currentUser: User,
  entry: OperarioRosterEntry,
  overrides: { area?: string } = {}
): Promise<IssuedCarnet> {
  if (!isCedulaCode(entry.employeeCode)) {
    throw new Error(
      'Este operario se creó con código y PIN. Agrégalo de nuevo con su cédula para darle carnet.'
    );
  }
  const issued = await createOperarioWithCarnetClient(
    currentUser,
    {
      cedula: entry.employeeCode,
      name: entry.name,
      hireDate: entry.hireDate || new Date().toISOString().slice(0, 10),
      area: overrides.area?.trim() || entry.department,
    },
    (entry.carnetVersion || 1) + 1
  );
  await setOperarioActiveClient(entry, false);
  return issued;
}

export async function loginOperarioWithCarnetClient(
  cedulaInput: string,
  qrText: string
): Promise<void> {
  const cedula = normalizeCedula(cedulaInput);
  if (!cedula) {
    throw new Error('Escribe tu número de cédula, solo números.');
  }
  const carnet = parseCarnetQr(qrText);
  if (!carnet) {
    throw new Error('Ese QR no es un carnet de la finca. Escanea tu carnet personal.');
  }
  const opEmail = await carnetAuthEmail(cedula, carnet.version);
  try {
    const cred = await signInWithEmailAndPassword(
      auth,
      opEmail,
      carnetAuthPassword(carnet.token)
    );
    const userSnap = await getDoc(doc(db, 'users', cred.user.uid));
    if (!userSnap.exists() || userSnap.data().active === false) {
      await signOut(auth);
      throw new Error(
        'Este carnet está inactivo o fue reemplazado por uno nuevo. Pide tu carnet vigente en Administración.'
      );
    }
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found' ||
      code === 'auth/invalid-email'
    ) {
      throw new Error('La cédula no corresponde a este carnet. Revisa el número y vuelve a intentar.');
    }
    if (code === 'auth/too-many-requests') {
      throw new Error('Demasiados intentos fallidos. Espera un momento antes de volver a intentar.');
    }
    if (code === 'auth/network-request-failed') {
      throw new Error('Sin conexión. Usa la Cola Offline de Campo y vuelve a intentar con señal.');
    }
    if (error instanceof Error) throw error;
    throw new Error('No se pudo validar el carnet.');
  }
}

export async function loginOperarioWithPinClient(
  employeeCode: string,
  pin: string
): Promise<void> {
  const cleanCode = employeeCode.trim().toUpperCase();
  const cleanPin = pin.trim();
  const opEmail = buildOperarioAuthEmail(cleanCode);
  const opPassword = buildOperarioAuthPassword(cleanPin);

  try {
    const cred = await signInWithEmailAndPassword(auth, opEmail, opPassword);
    const userSnap = await getDoc(doc(db, 'users', cred.user.uid));
    if (!userSnap.exists() || userSnap.data().active === false) {
      await signOut(auth);
      throw new Error(
        'Esta cuenta de operario se encuentra inactiva o no autorizada. Contacta a Administración.'
      );
    }
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found'
    ) {
      throw new Error('Código de empleado o PIN incorrecto.');
    }
    if (code === 'auth/operation-not-allowed') {
      throw new Error(
        'Falta activar el proveedor "Correo electrónico / contraseña" en Firebase Console.'
      );
    }
    if (code === 'auth/too-many-requests') {
      throw new Error(
        'Demasiados intentos fallidos. Espera un momento antes de volver a intentar.'
      );
    }
    if (error instanceof Error) {
      throw error;
    }
    throw new Error('No se pudo validar el código y PIN.');
  }
}

export async function updateUserRoleInCloud(
  targetUser: User,
  newRole: UserRole
): Promise<void> {
  const uid = targetUser.uid || targetUser.id;
  const hierarchyLevel = getHierarchyLevelForRole(newRole);
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid), {
    role: newRole,
    hierarchyLevel,
    roleLabel: getRoleLabelForRole(newRole),
    updatedAt: serverTimestamp(),
  });
  const dirPayload: Record<string, unknown> = {
    uid,
    name: clampStr(targetUser.name, 100),
    role: newRole,
    hierarchyLevel,
    department: clampStr(targetUser.department || 'Finca Matriz', 120),
    active: targetUser.active !== false,
    updatedAt: serverTimestamp(),
  };
  const publicCode = publicEmployeeCode(targetUser.employeeCode);
  if (publicCode) {
    dirPayload.employeeCode = publicCode;
  }
  batch.set(doc(db, 'staff_directory', uid), dirPayload, { merge: true });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function toggleUserActiveInCloud(
  targetUser: User
): Promise<void> {
  const uid = targetUser.uid || targetUser.id;
  if (targetUser.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL) {
    throw new Error('No se puede desactivar la cuenta administradora principal.');
  }
  const nextActive = targetUser.active === false;
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid), {
    active: nextActive,
    updatedAt: serverTimestamp(),
  });
  const dirPayload: Record<string, unknown> = {
    uid,
    name: clampStr(targetUser.name, 100),
    role: targetUser.role,
    hierarchyLevel: getHierarchyLevelForRole(targetUser.role),
    department: clampStr(targetUser.department || 'Finca Matriz', 120),
    active: nextActive,
    updatedAt: serverTimestamp(),
  };
  const publicCode = publicEmployeeCode(targetUser.employeeCode);
  if (publicCode) {
    dirPayload.employeeCode = publicCode;
  }
  batch.set(doc(db, 'staff_directory', uid), dirPayload, { merge: true });

  const rosterSnap = await getDoc(doc(db, 'operario_roster', uid)).catch(
    () => null
  );
  if (rosterSnap && rosterSnap.exists()) {
    batch.update(doc(db, 'operario_roster', uid), {
      active: nextActive,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function updateAccountInviteRoleInCloud(
  invite: AccountInvite,
  newRole: UserRole
): Promise<void> {
  try {
    await updateDoc(doc(db, 'account_invites', sanitizeId(invite.id)), {
      role: newRole,
      hierarchyLevel: getHierarchyLevelForRole(newRole),
      roleLabel: getRoleLabelForRole(newRole),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `account_invites/${invite.id}`
    );
  }
}

export async function deleteAccountInviteInCloud(
  inviteId: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'account_invites', sanitizeId(inviteId)));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `account_invites/${inviteId}`
    );
  }
}

export const DEFAULT_MEDIA_CONFIG: MediaCloudConfig = {
  videosEnabled: false,
  cloudName: '',
  uploadPreset: '',
};

export function subscribeToMediaConfig(
  onData: (config: MediaCloudConfig) => void
): () => void {
  const ref = doc(db, 'app_settings', 'media_config');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_MEDIA_CONFIG);
        return;
      }
      const data = snap.data();
      onData({
        videosEnabled: Boolean(data.videosEnabled),
        cloudName: String(data.cloudName || ''),
        uploadPreset: String(data.uploadPreset || ''),
        updatedByUid: data.updatedByUid ? String(data.updatedByUid) : undefined,
      });
    },
    (error) => {
      console.warn('Error leyendo configuración multimedia:', error);
      onData(DEFAULT_MEDIA_CONFIG);
    }
  );
}

export async function saveMediaConfigInCloud(
  currentUser: User,
  config: MediaCloudConfig
): Promise<void> {
  if (currentUser.role !== 'admin') {
    throw new Error(
      'Solo el Administrador puede modificar la configuración de videos.'
    );
  }

  const cleanCloudName = config.cloudName.trim().toLowerCase();
  const cleanPreset = config.uploadPreset.trim();

  if (config.videosEnabled && (!cleanCloudName || !cleanPreset)) {
    throw new Error(
      'Ingresa tanto el Cloud Name como el Upload Preset (Unsigned) de Cloudinary para activar videos.'
    );
  }

  if (cleanCloudName && !/^[a-z0-9_-]{1,80}$/.test(cleanCloudName)) {
    throw new Error(
      'El Cloud Name solo puede contener letras minúsculas, números, guiones y guion bajo.'
    );
  }

  if (cleanPreset && !/^[a-zA-Z0-9_-]{1,80}$/.test(cleanPreset)) {
    throw new Error(
      'El Upload Preset solo puede contener letras, números, guiones y guion bajo.'
    );
  }

  const uid = currentUser.uid || currentUser.id;
  try {
    await setDoc(doc(db, 'app_settings', 'media_config'), {
      videosEnabled: Boolean(config.videosEnabled),
      cloudName: cleanCloudName,
      uploadPreset: cleanPreset,
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      'app_settings/media_config'
    );
  }
}

