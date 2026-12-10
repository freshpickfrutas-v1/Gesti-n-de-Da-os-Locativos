import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, QrCode, X } from 'lucide-react';

interface QrScannerModalProps {
  /**
   * Recibe el texto leído. Devuelve null si se acepta (el escáner se cierra)
   * o un mensaje de error para seguir escaneando.
   */
  onDetected: (text: string) => string | null;
  onClose: () => void;
  /** Título de la ventana (por defecto, QR de cama o válvula). */
  title?: string;
  /** Instrucción bajo la cámara. */
  hint?: string;
}

const SCAN_INTERVAL_MS = 150;
const MAX_SCAN_WIDTH = 640;

function cameraErrorMessage(err: unknown): string {
  const name = err instanceof DOMException ? err.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Permiso de cámara denegado. Actívalo en el navegador o usa «Tomar foto del QR».';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return 'No se encontró una cámara disponible en este dispositivo.';
  }
  if (name === 'NotReadableError') {
    return 'La cámara está siendo usada por otra aplicación. Ciérrala e intenta de nuevo.';
  }
  return 'No se pudo abrir la cámara. Usa «Tomar foto del QR».';
}

function decodeFromCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): string | null {
  const image = ctx.getImageData(0, 0, width, height);
  const result = jsQR(image.data, width, height, {
    inversionAttempts: 'attemptBoth',
  });
  return result?.data ? result.data : null;
}

export const QrScannerModal: React.FC<QrScannerModalProps> = ({
  onDetected,
  onClose,
  title = 'Escanear QR de la cama o válvula',
  hint = 'Apunta la cámara al QR de la cama o de la válvula. Se lee solo.',
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const onDetectedRef = useRef(onDetected);
  const lastRejectedRef = useRef<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanMessage, setScanMessage] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);

  onDetectedRef.current = onDetected;

  const getCanvas = () => {
    if (!canvasRef.current) canvasRef.current = document.createElement('canvas');
    return canvasRef.current;
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  /** Devuelve true si el texto fue aceptado. */
  const handleText = (text: string): boolean => {
    const error = onDetectedRef.current(text);
    if (error === null) {
      stopCamera();
      if ('vibrate' in navigator) navigator.vibrate?.(80);
      return true;
    }
    if (lastRejectedRef.current !== text) {
      lastRejectedRef.current = text;
      setScanMessage(error);
    }
    return false;
  };

  useEffect(() => {
    let cancelled = false;
    let timer: number | null = null;

    const start = async () => {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          'La cámara en vivo solo funciona con https. Usa «Tomar foto del QR».'
        );
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play().catch(() => undefined);
        setCameraReady(true);

        const tick = () => {
          if (cancelled || !streamRef.current) return;
          const v = videoRef.current;
          if (v && v.readyState >= 2 && v.videoWidth > 0) {
            const scale = Math.min(1, MAX_SCAN_WIDTH / v.videoWidth);
            const w = Math.round(v.videoWidth * scale);
            const h = Math.round(v.videoHeight * scale);
            const canvas = getCanvas();
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(v, 0, 0, w, h);
              const text = decodeFromCanvas(ctx, w, h);
              if (text && handleText(text)) return;
            }
          }
          timer = window.setTimeout(tick, SCAN_INTERVAL_MS);
        };
        tick();
      } catch (err) {
        if (!cancelled) setCameraError(cameraErrorMessage(err));
      }
    };

    void start();

    return () => {
      cancelled = true;
      if (timer !== null) window.clearTimeout(timer);
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setScanMessage(null);
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('img'));
        img.src = url;
      });
      // Probamos varios tamaños: los QR pequeños en fotos grandes se leen
      // mejor reduciendo menos la imagen.
      for (const maxW of [1024, 1600, 640]) {
        const scale = Math.min(1, maxW / img.naturalWidth);
        const w = Math.round(img.naturalWidth * scale);
        const h = Math.round(img.naturalHeight * scale);
        const canvas = getCanvas();
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) break;
        ctx.drawImage(img, 0, 0, w, h);
        const text = decodeFromCanvas(ctx, w, h);
        if (text) {
          lastRejectedRef.current = null;
          handleText(text);
          return;
        }
      }
      setScanMessage(
        'No se encontró un QR en la foto. Acércate más y que el QR salga completo y enfocado.'
      );
    } catch {
      setScanMessage('No se pudo leer la foto. Intenta de nuevo.');
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] bg-black flex flex-col">
      <div className="flex items-center justify-between px-4 py-3 text-white shrink-0">
        <div className="flex items-center gap-2">
          <QrCode className="w-5 h-5 text-[#9fd88a]" />
          <span className="text-sm font-extrabold">{title}</span>
        </div>
        <button
          type="button"
          onClick={() => {
            stopCamera();
            onClose();
          }}
          aria-label="Cerrar escáner"
          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-white/10 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 relative flex items-center justify-center overflow-hidden">
        {!cameraError && (
          <>
            <video
              ref={videoRef}
              playsInline
              muted
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="relative w-[68vmin] h-[68vmin] max-w-[340px] max-h-[340px] rounded-3xl border-4 border-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
            {!cameraReady && (
              <p className="absolute bottom-6 inset-x-0 text-center text-xs text-white/80">
                Abriendo cámara...
              </p>
            )}
          </>
        )}
        {cameraError && (
          <div className="mx-6 p-4 rounded-2xl bg-white text-center space-y-2">
            <Camera className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-xs font-semibold text-slate-800">{cameraError}</p>
          </div>
        )}
      </div>

      <div className="px-4 py-4 space-y-3 shrink-0">
        <p className="text-center text-xs text-white/85">
          {hint}
        </p>
        {scanMessage && (
          <div className="p-2.5 rounded-xl bg-amber-100 text-amber-950 text-xs font-semibold text-center">
            {scanMessage}
          </div>
        )}
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => void handlePhoto(e)}
        />
        <button
          type="button"
          onClick={() => photoInputRef.current?.click()}
          className="w-full min-h-[46px] rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
        >
          <Camera className="w-4 h-4" />
          Tomar foto del QR (si la cámara en vivo no funciona)
        </button>
      </div>
    </div>
  );
};
