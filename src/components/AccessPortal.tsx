import React, { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Cloud,
  HardHat,
  KeyRound,
  Lock,
  PlusCircle,
  ShieldCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { COMPANY_LOGO_URL, COMPANY_NAME } from '../data/seedData';
import { auth, googleProvider } from '../firebase';
import { CarnetLoginForm } from './CarnetLoginForm';
import { OfflineQueuedReport } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface AccessPortalProps {
  isOnline: boolean;
  offlineQueue: OfflineQueuedReport[];
  requiresReauth: boolean;
  onOpenOfflineReportModal: () => void;
  onAuthSuccess: () => void;
}

export const AccessPortal: React.FC<AccessPortalProps> = ({
  isOnline,
  offlineQueue,
  requiresReauth,
  onOpenOfflineReportModal,
  onAuthSuccess,
}) => {
  const [isLoadingGoogle, setIsLoadingGoogle] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    if (!isOnline) {
      setErrorMsg(
        'No hay conexión a internet. Puedes capturar reportes en la Cola Offline de Campo y sincronizarlos al recuperar señal.'
      );
      return;
    }
    setErrorMsg(null);
    setIsLoadingGoogle(true);
    try {
      await signInWithPopup(auth, googleProvider);
      onAuthSuccess();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'No se pudo iniciar sesión.';
      setErrorMsg(
        msg.includes('popup-closed-by-user')
          ? 'Se cerró la ventana de Google antes de completar el ingreso.'
          : msg.includes('Tu cuenta de Google aún no está autorizada')
          ? msg
          : 'No se pudo iniciar sesión con Google. Verifica que tu correo esté autorizado por Administración.'
      );
    } finally {
      setIsLoadingGoogle(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FB] flex flex-col justify-between">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={COMPANY_LOGO_URL}
              alt={COMPANY_NAME}
              className="h-10 w-12 object-contain rounded-lg border border-slate-200 bg-white p-0.5 shrink-0"
            />
            <div className="min-w-0">
              <span className="block text-xs sm:text-sm font-extrabold text-[#213182] font-['Outfit'] truncate">
                {COMPANY_NAME}
              </span>
              <span className="block text-[11px] text-slate-500 font-medium truncate">
                Mantenimiento y Gestión de Daños Locativos
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border ${
                isOnline
                  ? 'bg-[#EDF7E8] border-[#46922B]/30 text-[#33701D]'
                  : 'bg-amber-50 border-amber-300 text-amber-800'
              }`}
            >
              {isOnline ? (
                <>
                  <Wifi className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">En línea</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sin señal</span>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 flex flex-col justify-center">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          {/* Brand Top Strip */}
          <div className="bg-[#213182] text-white px-6 py-7 sm:px-8 sm:py-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white p-1.5 flex items-center justify-center shrink-0 shadow-md">
                <img
                  src={COMPANY_LOGO_URL}
                  alt={COMPANY_NAME}
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="space-y-1">
                <span className="text-xs font-bold text-[#9BE07E] uppercase tracking-wider">
                  Portal Oficial de Acceso
                </span>
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold font-['Outfit'] tracking-tight text-white">
                  ANDEAN FRUIT COMPANY SAS - MANTENIMIENTO
                </h1>
                <p className="text-xs sm:text-sm text-indigo-100 max-w-2xl">
                  Control centralizado de reportes en campo, asignación de cuadrillas, costos de reparación y auditoría técnica por zonas y válvulas.
                </p>
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-8 space-y-6">
            {requiresReauth && isOnline && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 flex items-start gap-3">
                <Lock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
                  <p className="font-extrabold text-sm">
                    Re-autenticación obligatoria al volver a estar en línea
                  </p>
                  <p>
                    Tienes {offlineQueue.length} reporte(s) capturado(s) sin conexión. Por seguridad de la finca y trazabilidad, inicia sesión nuevamente con tu cuenta autorizada o con tu carnet y cédula para verificar duplicados y subirlos en orden.
                  </p>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Two structured access columns */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Option 1: Admin / Gerencia / Supervisión with Google */}
              <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-5 sm:p-6 flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-[#EEF1FA] text-[#213182] flex items-center justify-center shrink-0 border border-[#213182]/15">
                      <ShieldCheck className="w-6 h-6" />
                    </div>
                    <div>
                      <span className="text-[11px] font-bold text-[#213182] uppercase tracking-wide">
                        Nivel 1 y Nivel 2
                      </span>
                      <h2 className="text-base sm:text-lg font-extrabold text-slate-900 font-['Outfit']">
                        Administración, Gerencia y Supervisión
                      </h2>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    Ingreso seguro mediante cuenta de Google previamente autorizada por Administración. Permite asignar operarios, aprobar reparaciones, auditar evidencias y revisar métricas de costos.
                  </p>

                  <ul className="space-y-1.5 text-xs text-slate-700">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#46922B] shrink-0" />
                      <span>Acceso completo a reportes por Zona A–E y costos</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#46922B] shrink-0" />
                      <span>Autorización de cuentas nuevas desde el panel Admin</span>
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={isLoadingGoogle}
                  onClick={handleGoogleLogin}
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#213182] hover:bg-[#192563] disabled:opacity-60 text-white text-sm font-bold shadow-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>
                    {isLoadingGoogle
                      ? 'Conectando con Google...'
                      : 'Ingresar con Google Autorizado'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {/* Option 2: Operarios de Campo (Carnet QR + cédula) */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-[#EDF7E8] text-[#33701D] flex items-center justify-center shrink-0 border border-[#46922B]/25">
                      <HardHat className="w-6 h-6" />
                    </div>
                    <div>
                      <span className="text-[11px] font-bold text-[#33701D] uppercase tracking-wide">
                        Nivel 3 · Personal de Campo
                      </span>
                      <h2 className="text-base sm:text-lg font-extrabold text-slate-900 font-['Outfit']">
                        Operarios (Carnet y cédula)
                      </h2>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Escanea tu carnet personal y escribe tu número de cédula. El carnet es personal e intransferible.
                  </p>
                </div>

                <CarnetLoginForm
                  isOnline={isOnline}
                  onSuccess={onAuthSuccess}
                  onError={setErrorMsg}
                />
              </div>
            </div>

            {/* Option 3: Structured Offline Queue Banner */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 shrink-0">
                  {isOnline ? (
                    <Cloud className="w-5 h-5 text-[#213182]" />
                  ) : (
                    <WifiOff className="w-5 h-5 text-amber-600" />
                  )}
                </div>
                <div className="space-y-1 text-xs">
                  <h3 className="font-extrabold text-slate-900 text-sm">
                    Cola Offline de Campo{' '}
                    {offlineQueue.length > 0 && (
                      <span className="ml-1 text-[#213182] tabular-nums">
                        ({offlineQueue.length} pendiente(s))
                      </span>
                    )}
                  </h3>
                  <p className="text-slate-600 leading-relaxed">
                    {isOnline
                      ? 'Con señal activa todos los reportes deben enviarse directamente iniciando sesión arriba. Si te encuentras en una zona sin cobertura, usa el registro offline para encolar el daño localmente y sincronizarlo al reconectar.'
                      : 'Sin conexión detectada: puedes capturar daños en orden cronológico en la cola local del teléfono. Al recuperar internet, la app pedirá iniciar sesión antes de subirlos.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenOfflineReportModal}
                className={`min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer transition-colors ${
                  isOnline
                    ? 'bg-white hover:bg-slate-100 text-slate-800 border border-slate-300'
                    : 'bg-amber-700 hover:bg-amber-800 text-white shadow-sm'
                }`}
              >
                <PlusCircle className="w-4 h-4" />
                <span>Capturar en Cola Offline</span>
              </button>
            </div>
          </div>
        </div>
      </main>

      <footer className="py-4 px-4 text-center text-[11px] text-slate-500">
        {COMPANY_NAME} · Plataforma de Mantenimiento Agrícola y Verificación
      </footer>
    </div>
  );
};
