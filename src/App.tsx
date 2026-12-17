import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { CheckCircle2, Database } from 'lucide-react';
import { AccessPortal } from './components/AccessPortal';
import { AppShell } from './components/AppShell';
import { AssignRepairModal } from './components/AssignRepairModal';
import { DamagesView } from './components/DamagesView';
import { DetailModal } from './components/DetailModal';
import { FieldReportPage } from './components/FieldReportPage';
import { HierarchyModal } from './components/HierarchyModal';
import { LoginModal } from './components/LoginModal';
import { MetricsView } from './components/MetricsView';
import { NewReportModal } from './components/NewReportModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OfflineSyncModal } from './components/OfflineSyncModal';
import { SupervisionPanel } from './components/SupervisionPanel';
import { TeamRolesView } from './components/TeamRolesView';
import type { ReportsPreset } from './components/SupervisionPanel';
import { RepairModal } from './components/RepairModal';
import { VerificationModal } from './components/VerificationModal';
import { VerificationView } from './components/VerificationView';
import { MOCK_USERS } from './data/seedData';
import { auth } from './firebase';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  DEFAULT_MEDIA_CONFIG,
  assignRepairInCloud,
  createDamageReportInCloud,
  markAllNotificationsAsReadInCloud,
  markNotificationAsReadInCloud,
  resolveOrBootstrapUserProfile,
  saveMediaConfigInCloud,
  saveRepairInCloud,
  saveVerificationInCloud,
  seedSampleReportsToCloud,
  subscribeToAdminDirectories,
  subscribeToDamageReports,
  subscribeToMediaConfig,
  subscribeToNotifications,
  subscribeToStaffDirectory,
} from './services/cloudDb';
import {
  ExchangeRatesState,
  clearManualRatesOverride,
  fetchDailyExchangeRates,
  getInitialRatesState,
  getSavedCurrency,
  saveManualRates,
  saveSelectedCurrency,
} from './services/currency';
import {
  clearOfflineSessionDirty,
  enqueueOfflineReport,
  getOfflineQueue,
  isOfflineSessionDirty,
  removeFromOfflineQueue,
} from './services/offlineQueue';
import { saveReport } from './services/storage';
import {
  AccountInvite,
  ActiveTab,
  AppNotification,
  CurrencyCode,
  DamageReport,
  MediaAttachment,
  MediaCloudConfig,
  OfflineQueuedReport,
  OperarioRosterEntry,
  StaffDirectoryEntry,
  User,
  UserRole,
  VerificationRating,
} from './types';

export default function App() {
  const isOnline = useOnlineStatus();
  const [reports, setReports] = useState<DamageReport[]>([]);
  const [currentUser, setCurrentUser] = useState<User>(MOCK_USERS[0]);
  const [authReady, setAuthReady] = useState(false);
  const [isCloudAuthenticated, setIsCloudAuthenticated] = useState(false);
  const [cloudUsers, setCloudUsers] = useState<User[]>([]);
  const [cloudInvites, setCloudInvites] = useState<AccountInvite[]>([]);
  const [operarioRoster, setOperarioRoster] = useState<OperarioRosterEntry[]>(
    []
  );
  const [staffDirectory, setStaffDirectory] = useState<StaffDirectoryEntry[]>(
    []
  );
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [mediaConfig, setMediaConfig] =
    useState<MediaCloudConfig>(DEFAULT_MEDIA_CONFIG);
  const [activeTab, setActiveTab] = useState<ActiveTab>('panel');
  const [reportsPreset, setReportsPreset] = useState<ReportsPreset | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSeedingCloud, setIsSeedingCloud] = useState(false);
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [isOfflineModalOpen, setIsOfflineModalOpen] = useState(false);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [isHierarchyOpen, setIsHierarchyOpen] = useState(false);
  const [assigningReport, setAssigningReport] = useState<DamageReport | null>(
    null
  );
  const [repairingReport, setRepairingReport] = useState<DamageReport | null>(
    null
  );
  const [verifyingReport, setVerifyingReport] = useState<DamageReport | null>(
    null
  );
  const [detailReport, setDetailReport] = useState<DamageReport | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueuedReport[]>(() =>
    getOfflineQueue()
  );
  const [requiresReauth, setRequiresReauth] = useState<boolean>(() =>
    isOfflineSessionDirty()
  );
  const [currency, setCurrency] = useState<CurrencyCode>(() =>
    getSavedCurrency()
  );
  const [ratesState, setRatesState] = useState<ExchangeRatesState>(() =>
    getInitialRatesState()
  );
  const toastTimerRef = useRef<number | null>(null);
  const autoPromptedSyncRef = useRef(false);

  const showToast = (msg: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToastMessage(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 4500);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    void fetchDailyExchangeRates().then((next) => setRatesState(next));
  }, []);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setIsCloudAuthenticated(false);
        setCloudUsers([]);
        setCloudInvites([]);
        setOperarioRoster([]);
        setStaffDirectory([]);
        setNotifications([]);
        setMediaConfig(DEFAULT_MEDIA_CONFIG);
        setCurrentUser(MOCK_USERS[0]);
        setAuthReady(true);
        setIsLoading(false);
        return;
      }

      try {
        const profile = await resolveOrBootstrapUserProfile(fbUser);
        setCurrentUser(profile);
        setIsCloudAuthenticated(true);
        clearOfflineSessionDirty();
        setRequiresReauth(false);
        if (profile.role === 'operario') {
          setActiveTab('danos');
        }
      } catch (err) {
        console.error('Error resolving cloud profile:', err);
        if (err instanceof Error && err.message) {
          showToast(err.message);
        }
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!authReady || !isCloudAuthenticated) return;

    setIsLoading(true);
    const unsubReports = subscribeToDamageReports(
      currentUser,
      (cloudList) => {
        setReports(cloudList);
        setIsLoading(false);
      },
      (err) => {
        console.error('Cloud listener error:', err);
        setIsLoading(false);
      }
    );

    const unsubAdmin = subscribeToAdminDirectories(currentUser, {
      onUsers: setCloudUsers,
      onInvites: setCloudInvites,
      onOperarios: setOperarioRoster,
    });

    const unsubStaff = subscribeToStaffDirectory(setStaffDirectory);
    const unsubNotifications = subscribeToNotifications(
      currentUser,
      setNotifications
    );
    const unsubMediaConfig = subscribeToMediaConfig(setMediaConfig);

    return () => {
      unsubReports();
      unsubAdmin();
      unsubStaff();
      unsubNotifications();
      unsubMediaConfig();
    };
  }, [authReady, isCloudAuthenticated, currentUser]);

  // Prompt to sync queued offline items cleanly right after authenticating online
  useEffect(() => {
    if (
      isCloudAuthenticated &&
      isOnline &&
      offlineQueue.length > 0 &&
      !isLoading &&
      !autoPromptedSyncRef.current
    ) {
      autoPromptedSyncRef.current = true;
      setIsSyncModalOpen(true);
    }
    if (!isCloudAuthenticated || offlineQueue.length === 0) {
      autoPromptedSyncRef.current = false;
    }
  }, [isCloudAuthenticated, isOnline, offlineQueue.length, isLoading]);

  const reviewerUids = useMemo(() => {
    const fromDirectory = staffDirectory
      .filter((s) => s.hierarchyLevel <= 2 && s.active !== false)
      .map((s) => s.uid);
    const fromUsers = cloudUsers
      .filter((u) => u.hierarchyLevel <= 2 && u.active !== false)
      .map((u) => u.uid || u.id);
    const list = [...fromDirectory, ...fromUsers];
    if (currentUser.hierarchyLevel <= 2) {
      list.push(currentUser.uid || currentUser.id);
    }
    return Array.from(new Set(list)).filter(Boolean);
  }, [staffDirectory, cloudUsers, currentUser]);

  const handleSelectUser = (user: User) => {
    if (isCloudAuthenticated) return;
    setCurrentUser(user);
    if (
      user.role === 'operario' &&
      (activeTab === 'metricas' || activeTab === 'verificacion')
    ) {
      setActiveTab('danos');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    showToast('Sesión en la nube cerrada.');
  };

  const handleEnqueueOfflineReport = async (
    newReport: DamageReport,
    capturedByHint?: string
  ) => {
    enqueueOfflineReport(newReport, capturedByHint || newReport.reportedBy.name);
    setOfflineQueue(getOfflineQueue());
    setRequiresReauth(true);
    await saveReport(newReport).catch(() => undefined);
    showToast(
      `Reporte ${newReport.code} guardado en la Cola Offline en orden cronológico.`
    );
  };

  const handleSaveNewReport = async (
    newReport: DamageReport,
    capturedByHint?: string
  ) => {
    if (!isOnline) {
      await handleEnqueueOfflineReport(newReport, capturedByHint);
      return;
    }

    if (isCloudAuthenticated) {
      await createDamageReportInCloud(newReport, currentUser, reviewerUids);
      showToast(
        `Daño ${newReport.code} sincronizado en la nube con éxito.`
      );
      return;
    }

    await handleEnqueueOfflineReport(newReport, capturedByHint);
  };

  const handleUploadQueuedItem = async (item: OfflineQueuedReport) => {
    if (!isCloudAuthenticated || !isOnline) {
      throw new Error(
        'Debes estar conectado a internet y con sesión iniciada para subir la cola.'
      );
    }
    const uid = currentUser.uid || currentUser.id;
    const cloudReadyReport: DamageReport = {
      ...item.report,
      reportedByUid: uid,
      reportedBy: {
        id: uid,
        name: currentUser.name,
        role: currentUser.role,
      },
      history: [
        {
          id: `hist_${Date.now()}`,
          action: 'Daño sincronizado desde Cola Offline',
          userName: currentUser.name,
          userRole: currentUser.role,
          timestamp: new Date().toISOString(),
          note: `Capturado offline el ${new Date(
            item.queuedAt
          ).toLocaleString()} (${item.capturedByHint}). Zona: ${
            item.report.zone
          }`,
        },
      ],
    };

    await createDamageReportInCloud(
      cloudReadyReport,
      currentUser,
      reviewerUids
    );
    const remaining = removeFromOfflineQueue(item.queueId);
    setOfflineQueue(remaining);
    showToast(
      `Reporte ${item.report.code} sincronizado en orden desde la Cola Offline.`
    );
  };

  const handleDiscardQueuedItem = (queueId: string) => {
    const remaining = removeFromOfflineQueue(queueId);
    setOfflineQueue(remaining);
    showToast('Elemento retirado de la Cola Offline.');
  };

  const handleAssignRepair = async (
    reportId: string,
    assignee: {
      uid: string;
      name: string;
      role: UserRole;
      note?: string;
    }
  ) => {
    const target = reports.find((r) => r.id === reportId);
    if (!target) return;

    await assignRepairInCloud(target, assignee, currentUser);
    showToast(
      `Daño ${target.code} asignado a ${assignee.name} (En Reparación).`
    );
  };

  const handleSaveRepair = async (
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
  ) => {
    const target = reports.find((r) => r.id === reportId);
    if (!target) return;

    await saveRepairInCloud(target, payload, currentUser);
    showToast(
      `Daño ${target.code} actualizado en la nube y enviado a Verificación.`
    );
  };

  const handleConfirmVerification = async (
    reportId: string,
    rating: VerificationRating,
    notes: string,
    approved: boolean
  ) => {
    const target = reports.find((r) => r.id === reportId);
    if (!target) return;

    await saveVerificationInCloud(
      target,
      rating,
      notes,
      approved,
      currentUser
    );
    showToast(
      approved
        ? `Zona ${target.code} certificada en la nube por ${currentUser.name}.`
        : `Zona ${target.code} devuelta a Mantenimiento con observaciones.`
    );
  };

  const handleSeedCloud = async () => {
    setIsSeedingCloud(true);
    try {
      await seedSampleReportsToCloud(currentUser, reviewerUids);
      showToast('5 reportes agrícolas de muestra cargados en Firestore.');
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar los reportes de muestra.'
      );
    } finally {
      setIsSeedingCloud(false);
    }
  };

  const handleChangeCurrency = (code: CurrencyCode) => {
    saveSelectedCurrency(code);
    setCurrency(code);
  };

  const handleRefreshRates = async () => {
    const next = await fetchDailyExchangeRates(true);
    setRatesState(next);
    showToast('Tasas de cambio actualizadas.');
  };

  const handleSaveManualRates = (rates: Record<CurrencyCode, number>) => {
    const next = saveManualRates(rates);
    setRatesState(next);
    showToast('Tasas de cambio manuales aplicadas.');
  };

  const handleClearManualRates = async () => {
    clearManualRatesOverride();
    const next = await fetchDailyExchangeRates(true);
    setRatesState(next);
    showToast('Tasas diarias automáticas restauradas.');
  };

  const handleSelectNotificationReport = (reportId: string) => {
    const found = reports.find((r) => r.id === reportId);
    if (found) {
      setDetailReport(found);
    } else {
      setActiveTab('danos');
    }
  };

  const syncedDetailReport = useMemo(() => {
    if (!detailReport) return null;
    return reports.find((r) => r.id === detailReport.id) || detailReport;
  }, [detailReport, reports]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F4F1EA] flex flex-col items-center justify-center p-6 space-y-4">
        <div className="w-10 h-10 border-4 border-[#2E6A35] border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-bold text-slate-600">
          Iniciando plataforma ANDEAN FRUIT COMPANY SAS...
        </p>
      </div>
    );
  }

  if (!isCloudAuthenticated) {
    return (
      <>
        {toastMessage && (
          <div className="fixed top-4 right-4 left-4 sm:left-auto z-50 bg-slate-900 text-white text-xs font-bold px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2 border border-slate-700">
            <CheckCircle2 className="w-4 h-4 text-[#3A8A3A] shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        <AccessPortal
          isOnline={isOnline}
          offlineQueue={offlineQueue}
          requiresReauth={requiresReauth}
          onOpenOfflineReportModal={() => setIsOfflineModalOpen(true)}
          onAuthSuccess={() =>
            showToast('Sesión verificada en la nube correctamente.')
          }
        />

        <OfflineIndicator queuedCount={offlineQueue.length} />

        {isOfflineModalOpen && (
          <NewReportModal
            offlineMode
            currentUser={MOCK_USERS[3]}
            onClose={() => setIsOfflineModalOpen(false)}
            onSaveReport={handleEnqueueOfflineReport}
            nextReportNumber={offlineQueue.length + 1}
          />
        )}
      </>
    );
  }

  const currentUid = currentUser.uid || currentUser.id;
  const visibleReportsForUser =
    currentUser.role === 'operario'
      ? reports.filter(
          (r) =>
            r.reportedByUid === currentUid ||
            r.reportedBy.id === currentUser.id ||
            r.assignedToUid === currentUid ||
            r.assignedTo?.id === currentUser.id
        )
      : reports;

  const pendingRepairsCount = reports.filter(
    (r) => r.status === 'reportado' || r.status === 'en_proceso'
  ).length;
  const pendingVerificationsCount = reports.filter(
    (r) => r.status === 'reparado'
  ).length;
  const completedVerificationsCount = reports.filter(
    (r) => r.status === 'verificado'
  ).length;

  const openReports = (preset?: ReportsPreset) => {
    setReportsPreset(preset ? { ...preset } : { });
    setActiveTab('danos');
  };

  const isLevel12 = currentUser.role !== 'operario';
  const safeTab: ActiveTab =
    (!isLevel12 && (activeTab === 'panel' || activeTab === 'verificacion' || activeTab === 'metricas')) ||
    (activeTab === 'equipo' && currentUser.role !== 'admin')
      ? 'danos'
      : activeTab;

  return (
    <AppShell
      currentUser={currentUser}
      activeTab={safeTab}
      onSelectTab={(tab) => {
        if (tab === 'danos') setReportsPreset(null);
        setActiveTab(tab);
        window.scrollTo({ top: 0 });
      }}
      isOnline={isOnline}
      offlineQueueCount={offlineQueue.length}
      pendingVerificationsCount={pendingVerificationsCount}
      notifications={notifications}
      onMarkNotificationAsRead={(id) => void markNotificationAsReadInCloud(id)}
      onMarkAllNotificationsAsRead={() =>
        void markAllNotificationsAsReadInCloud(notifications)
      }
      onSelectNotificationReport={handleSelectNotificationReport}
      onOpenAccounts={() => setIsHierarchyOpen(true)}
      onOpenSync={() => setIsSyncModalOpen(true)}
      onSignOut={() => void handleSignOut()}
    >
      {toastMessage && (
        <div className="no-print fixed top-16 sm:top-5 right-3 sm:right-5 left-3 sm:left-auto z-50 bg-[#1F3A24] text-white text-xs font-bold px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#9BD08A] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {isCloudAuthenticated &&
        !isLoading &&
        reports.length === 0 &&
        currentUser.role === 'admin' &&
        safeTab !== 'campo' && (
          <div className="no-print mb-4 p-4 rounded-2xl bg-white border border-[#E6E1D6] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h3 className="text-sm font-extrabold text-[#1F3A24] flex items-center gap-1.5">
                <Database className="w-4 h-4 text-[#2E6A35]" />
                Base de datos en la nube lista
              </h3>
              <p className="text-xs text-slate-600">
                Aún no hay reportes guardados. Puedes crear un reporte nuevo o
                cargar los 5 casos de ejemplo.
              </p>
            </div>
            <button
              type="button"
              disabled={isSeedingCloud}
              onClick={handleSeedCloud}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#2E6A35] hover:bg-[#23542A] disabled:opacity-60 text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              {isSeedingCloud ? 'Cargando...' : 'Cargar 5 reportes de muestra'}
            </button>
          </div>
        )}

      {isLoading && safeTab !== 'campo' ? (
        <div className="py-20 text-center space-y-3">
          <div className="w-8 h-8 border-4 border-[#2E6A35] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-semibold text-slate-500">
            Sincronizando reportes desde la nube...
          </p>
        </div>
      ) : (
        <>
          {safeTab === 'panel' && (
            <SupervisionPanel
              reports={reports}
              currency={currency}
              rates={ratesState.rates}
              onViewDetail={(report) => setDetailReport(report)}
              onOpenReports={openReports}
            />
          )}

          {safeTab === 'danos' && (
            <DamagesView
              reports={reports}
              currentUser={currentUser}
              currency={currency}
              rates={ratesState.rates}
              preset={reportsPreset}
              onOpenNewReport={() => setActiveTab('campo')}
              onViewDetail={(report) => setDetailReport(report)}
              onAssign={(report) => setAssigningReport(report)}
              onRepair={(report) => setRepairingReport(report)}
              onVerify={(report) => setVerifyingReport(report)}
            />
          )}

          {safeTab === 'campo' && (
            <FieldReportPage
              currentUser={currentUser}
              isOnline={isOnline}
              mediaConfig={mediaConfig}
              offlineQueue={offlineQueue}
              nextReportNumber={reports.length + 1}
              onSaveReport={handleSaveNewReport}
              onDone={() => {
                setReportsPreset(null);
                setActiveTab('danos');
              }}
              onOpenSync={() => setIsSyncModalOpen(true)}
            />
          )}

          {safeTab === 'verificacion' && (
            <VerificationView
              reports={reports}
              currentUser={currentUser}
              currency={currency}
              exchangeRates={ratesState.rates}
              onOpenVerificationModal={(report) => setVerifyingReport(report)}
              onOpenRepairModal={(report) => setRepairingReport(report)}
              onOpenDetailModal={(report) => setDetailReport(report)}
            />
          )}

          {safeTab === 'equipo' && (
            <TeamRolesView
              currentUser={currentUser}
              cloudUsers={cloudUsers}
              cloudInvites={cloudInvites}
              operarioRoster={operarioRoster}
              onNotify={showToast}
            />
          )}

          {safeTab === 'metricas' && (
            <MetricsView
              reports={reports}
              currency={currency}
              ratesState={ratesState}
              onChangeCurrency={handleChangeCurrency}
              onRefreshRates={handleRefreshRates}
              onSaveManualRates={handleSaveManualRates}
              onClearManualRates={handleClearManualRates}
              onNavigateToVerifications={() => setActiveTab('verificacion')}
            />
          )}
        </>
      )}


      {isLoginOpen && (
        <LoginModal
          onClose={() => setIsLoginOpen(false)}
          onSuccess={() =>
            showToast('Sesión iniciada correctamente en la nube.')
          }
        />
      )}

      {isSyncModalOpen && (
        <OfflineSyncModal
          queue={offlineQueue}
          existingReports={reports}
          onUploadOne={handleUploadQueuedItem}
          onDiscardOne={handleDiscardQueuedItem}
          onClose={() => setIsSyncModalOpen(false)}
        />
      )}

      {isHierarchyOpen && (
        <HierarchyModal
          currentUser={currentUser}
          isCloudAuthenticated={isCloudAuthenticated}
          cloudUsers={cloudUsers}
          cloudInvites={cloudInvites}
          operarioRoster={operarioRoster}
          mediaConfig={mediaConfig}
          onSaveMediaConfig={(cfg) => saveMediaConfigInCloud(currentUser, cfg)}
          onSelectUser={handleSelectUser}
          onOpenLoginModal={() => setIsLoginOpen(true)}
          onSignOut={handleSignOut}
          onNotify={showToast}
          onClose={() => setIsHierarchyOpen(false)}
        />
      )}

      {assigningReport && (
        <AssignRepairModal
          report={assigningReport}
          currentUser={currentUser}
          staffDirectory={staffDirectory}
          isCloudAuthenticated={isCloudAuthenticated}
          onClose={() => setAssigningReport(null)}
          onConfirmAssign={handleAssignRepair}
        />
      )}

      {repairingReport && (
        <RepairModal
          report={repairingReport}
          currentUser={currentUser}
          currency={currency}
          exchangeRates={ratesState.rates}
          mediaConfig={mediaConfig}
          onClose={() => setRepairingReport(null)}
          onSaveRepair={handleSaveRepair}
        />
      )}

      {verifyingReport && (
        <VerificationModal
          report={verifyingReport}
          currentUser={currentUser}
          currency={currency}
          exchangeRates={ratesState.rates}
          onClose={() => setVerifyingReport(null)}
          onConfirmVerification={handleConfirmVerification}
        />
      )}

      {syncedDetailReport && (
        <DetailModal
          report={syncedDetailReport}
          currentUser={currentUser}
          currency={currency}
          exchangeRates={ratesState.rates}
          isCloudAuthenticated={isCloudAuthenticated}
          onClose={() => setDetailReport(null)}
          onOpenAssignModal={(report) => setAssigningReport(report)}
          onOpenRepairModal={(report) => setRepairingReport(report)}
          onOpenVerificationModal={(report) => setVerifyingReport(report)}
        />
      )}
    </AppShell>
  );
}
