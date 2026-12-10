import React, { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import {
  AlertCircle,
  Cloud,
  HardHat,
  KeyRound,
  ShieldCheck,
  X,
} from 'lucide-react';
import { COMPANY_LOGO_URL, COMPANY_NAME } from '../data/seedData';
import { auth, googleProvider } from '../firebase';
import { CarnetLoginForm } from './CarnetLoginForm';

interface LoginModalProps {
  onClose: () => void;
  onSuccess?: () => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  onClose,
  onSuccess,
}) => {
  const [mode, setMode] = useState<'google' | 'pin'>('google');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setIsLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'No se pudo iniciar sesión.';
      setErrorMsg(
        message.includes('popup-closed-by-user')
          ? 'Se cerró la ventana de Google antes de completar el ingreso.'
          : 'No se pudo completar el inicio de sesión con Google. Intenta nuevamente.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-t-3xl sm:rounded-2xl max-w-md w-full shadow-2xl overflow-hidden border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 mb-1" />

        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={COMPANY_LOGO_URL}
              alt={COMPANY_NAME}
              className="h-10 w-12 object-contain rounded-lg border border-slate-200 bg-white p-0.5 shrink-0"
            />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-[#213182] font-['Outfit']">
                Acceso a la Nube
              </h2>
              <p className="text-[11px] text-slate-500 truncate">
                {COMPANY_NAME}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => {
                setMode('google');
                setErrorMsg(null);
              }}
              className={`min-h-[40px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                mode === 'google'
                  ? 'bg-white text-[#213182] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Admin / Supervisión</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('pin');
                setErrorMsg(null);
              }}
              className={`min-h-[40px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                mode === 'pin'
                  ? 'bg-white text-[#33701D] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <HardHat className="w-4 h-4" />
              <span>Operario (Carnet)</span>
            </button>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {mode === 'google' ? (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-[#EEF1FA] border border-[#213182]/20 space-y-1.5 text-xs text-[#192563]">
                <div className="font-bold flex items-center gap-1.5">
                  <Cloud className="w-4 h-4 text-[#213182]" />
                  <span>Sincronización en tiempo real</span>
                </div>
                <p className="text-slate-700 leading-relaxed">
                  Ingresa con tu cuenta de Google autorizada (Administración,
                  Gerencia o Supervisión). La cuenta{' '}
                  <strong>andeanasistente@gmail.com</strong> accede
                  automáticamente como <strong>Administrador General</strong>.
                </p>
              </div>

              <button
                type="button"
                disabled={isLoading}
                onClick={handleGoogleLogin}
                className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#213182] hover:bg-[#192563] disabled:opacity-60 text-white text-sm font-bold shadow-md flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                <span>
                  {isLoading
                    ? 'Conectando con Google...'
                    : 'Ingresar con Google'}
                </span>
              </button>
            </div>
          ) : (
            <div className="space-y-3.5">
              <p className="text-xs text-slate-600 leading-relaxed">
                Escanea tu carnet personal y escribe tu número de cédula.
              </p>
              <CarnetLoginForm
                isOnline={typeof navigator === 'undefined' ? true : navigator.onLine}
                onSuccess={() => {
                  if (onSuccess) onSuccess();
                  onClose();
                }}
                onError={setErrorMsg}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
