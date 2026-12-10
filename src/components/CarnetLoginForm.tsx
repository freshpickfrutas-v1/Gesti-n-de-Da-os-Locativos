import React, { useState } from 'react';
import { CheckCircle2, HardHat, QrCode, RefreshCw } from 'lucide-react';
import { QrScannerModal } from './QrScannerModal';
import { parseCarnetQr } from '../services/carnet';
import { loginOperarioWithCarnetClient } from '../services/cloudDb';

interface CarnetLoginFormProps {
  isOnline: boolean;
  onSuccess: () => void;
  onError: (message: string | null) => void;
}

/** Ingreso de operarios: escanear el carnet personal y escribir la cédula. */
export const CarnetLoginForm: React.FC<CarnetLoginFormProps> = ({
  isOnline,
  onSuccess,
  onError,
}) => {
  const [qrText, setQrText] = useState<string | null>(null);
  const [cedula, setCedula] = useState('');
  const [showScanner, setShowScanner] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleDetected = (text: string): string | null => {
    if (!parseCarnetQr(text)) {
      return 'Ese QR no es un carnet de la finca. Escanea tu carnet personal.';
    }
    setQrText(text);
    setShowScanner(false);
    onError(null);
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) {
      onError(
        'Sin conexión a internet no es posible validar el carnet. Usa la Cola Offline de Campo y vuelve a ingresar con señal.'
      );
      return;
    }
    if (!qrText) {
      onError('Primero escanea tu carnet.');
      return;
    }
    onError(null);
    setIsLoading(true);
    try {
      await loginOperarioWithCarnetClient(cedula, qrText);
      onSuccess();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'No se pudo validar el carnet.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {qrText ? (
        <div className="flex items-center justify-between gap-2 p-3 rounded-xl border-2 border-[#46922B]/40 bg-[#EDF7E8]">
          <span className="flex items-center gap-2 text-sm font-extrabold text-[#1F4A11]">
            <CheckCircle2 className="w-5 h-5 text-[#46922B]" />
            Carnet leído
          </span>
          <button
            type="button"
            onClick={() => setShowScanner(true)}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#213182] hover:underline cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Escanear otro
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowScanner(true)}
          className="w-full min-h-[52px] flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#46922B]/60 bg-white hover:bg-[#EDF7E8] text-[#1F4A11] text-sm font-extrabold cursor-pointer transition-colors"
        >
          <QrCode className="w-5 h-5" />
          1. Escanear mi carnet
        </button>
      )}

      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1">
          2. Número de cédula
        </label>
        <input
          required
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={cedula}
          onChange={(e) => setCedula(e.target.value.replace(/\D/g, '').slice(0, 12))}
          placeholder="Solo números"
          className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-slate-900 tracking-wide focus:outline-hidden focus:ring-2 focus:ring-[#46922B]"
        />
      </div>

      <button
        type="submit"
        disabled={isLoading || !qrText || cedula.length < 5}
        className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#46922B] hover:bg-[#33701D] disabled:opacity-60 text-white text-sm font-bold shadow-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
      >
        <HardHat className="w-4 h-4" />
        <span>{isLoading ? 'Validando carnet...' : 'Ingresar'}</span>
      </button>

      {showScanner && (
        <QrScannerModal
          title="Escanear mi carnet"
          hint="Apunta la cámara al QR de tu carnet personal. Se lee solo."
          onDetected={handleDetected}
          onClose={() => setShowScanner(false)}
        />
      )}
    </form>
  );
};
