import React, { useEffect, useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { AlertCircle, HardHat, Lock, Users, Wifi, WifiOff } from 'lucide-react';
import { COMPANY_NAME } from '../data/seedData';
import { BrandMark } from './ui/BrandMark';
import { auth, googleProvider } from '../firebase';
import { describeGoogleLoginError, warmUpGoogleLogin } from '../services/googleLogin';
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

  useEffect(() => {
    warmUpGoogleLogin(auth);
  }, []);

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
      console.error('[AFC] Ingreso con Google falló:', err);
      setErrorMsg(describeGoogleLoginError(err));
    } finally {
      setIsLoadingGoogle(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#EEF1FA] flex items-stretch md:items-center justify-center md:p-6 font-['Plus_Jakarta_Sans',sans-serif] text-[#192563]">
      <div className="w-full max-w-5xl md:rounded-3xl overflow-hidden bg-[#F5F7FB] md:shadow-xl md:border md:border-[#E2E8F0] grid grid-cols-1 md:grid-cols-[1fr_1.05fr]">
        {/* Foto de la finca */}
        <div className="relative h-44 sm:h-56 md:h-auto md:min-h-[640px]">
          <img
            src="/assets/finca-ingreso.jpg"
            alt="Racimo de arándanos de la finca"
            className="absolute inset-0 w-full h-full object-cover object-[50%_42%]"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/5 to-transparent" />
          <div className="absolute top-4 left-4 md:top-7 md:left-7">
            <BrandMark light />
          </div>
        </div>

        {/* Ingreso */}
        <div className="p-4 sm:p-7 md:p-8 flex flex-col gap-4">
          <div className="flex items-center justify-end gap-2">
            <PWAInstallButton compact />
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold ${
                isOnline ? 'bg-[#EDF7E8] text-[#33701D]' : 'bg-[#FDF1E8] text-[#B4471A]'
              }`}
            >
              {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              {isOnline ? 'En línea' : 'Sin señal'}
            </span>
          </div>

          {requiresReauth && isOnline && (
            <div className="p-3.5 rounded-2xl bg-[#FDF1E8] border border-[#F3C9AE] text-[#7A2E0E] flex items-start gap-3">
              <Lock className="w-5 h-5 shrink-0 mt-0.5" />
              <p className="text-xs">
                <strong className="block text-sm">Vuelve a ingresar para subir la cola offline</strong>
                Tienes {offlineQueue.length} reporte(s) guardado(s) sin señal. Ingresa con tu cuenta o con tu
                carnet para revisarlos y subirlos en orden.
              </p>
            </div>
          )}

          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Niveles 1 y 2 */}
          <section className="bg-white rounded-2xl border border-[#E2E8F0] p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex px-3 py-1 rounded-full bg-[#E0E6F8] text-[#192563] text-xs font-bold">
                  Niveles 1-2
                </span>
                <h2 className="mt-2 text-xl sm:text-2xl font-extrabold leading-tight tracking-tight">
                  Administración, Gerencia y Supervisión
                </h2>
              </div>
              <Users className="w-10 h-10 shrink-0 text-[#192563]" strokeWidth={1.4} />
            </div>
            <button
              type="button"
              disabled={isLoadingGoogle}
              onClick={handleGoogleLogin}
              className="mt-4 w-full min-h-[50px] px-5 rounded-xl bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] disabled:opacity-60 flex items-center justify-center gap-3 text-sm font-bold text-[#1F2937] transition-colors cursor-pointer"
            >
              <svg viewBox="0 0 48 48" className="w-5 h-5 shrink-0" aria-hidden>
                <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.7 17.7 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 7l7.2 5.6c4.2-3.9 7.1-9.6 7.1-17z" />
                <path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.9-6.1z" />
                <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.2-5.6c-2 1.4-4.7 2.3-8.7 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
              </svg>
              <span className="w-px h-6 bg-[#CBD5E1]" aria-hidden />
              <span>{isLoadingGoogle ? 'Conectando con Google...' : 'Ingresar con Google'}</span>
            </button>
            <p className="mt-2.5 text-[11px] text-slate-500">
              Solo cuentas autorizadas por Administración.
            </p>
          </section>

          {/* Nivel 3 */}
          <section className="bg-white rounded-2xl border border-[#E2E8F0] p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex px-3 py-1 rounded-full bg-[#E0E6F8] text-[#192563] text-xs font-bold">
                  Nivel 3
                </span>
                <h2 className="mt-2 text-xl sm:text-2xl font-extrabold leading-tight tracking-tight">
                  Operarios de campo
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  Escanea tu carnet y escribe tu cédula. El carnet es personal e intransferible.
                </p>
              </div>
              <HardHat className="w-10 h-10 shrink-0 text-[#192563]" strokeWidth={1.4} />
            </div>
            <div className="mt-4">
              <CarnetLoginForm isOnline={isOnline} onSuccess={onAuthSuccess} onError={setErrorMsg} />
            </div>
          </section>

          <button
            type="button"
            onClick={onOpenOfflineReportModal}
            className="self-center inline-flex items-center gap-2.5 px-3 py-2 text-sm text-[#213182] cursor-pointer"
          >
            <WifiOff className="w-5 h-5" />
            <span className="w-px h-5 bg-[#213182]/40" aria-hidden />
            <span className="font-semibold underline underline-offset-2">
              Reportar sin señal (cola offline)
              {offlineQueue.length > 0 ? ` · ${offlineQueue.length} pendiente(s)` : ''}
            </span>
          </button>

          <p className="mt-auto text-center text-[10px] text-slate-400">{COMPANY_NAME} · Asistente Finca</p>
        </div>
      </div>
    </div>
  );
};
