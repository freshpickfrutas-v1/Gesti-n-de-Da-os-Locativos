import { ZONE_GROUPS } from '../data/seedData';
import { GeoFix } from '../types';

/**
 * Si es true, no se puede enviar un reporte sin escanear el QR de la válvula
 * (prueba de que el operario estuvo físicamente en el punto).
 * Déjalo en false mientras los QR no estén instalados en campo.
 */
export const REQUIRE_QR_SCAN = false;

/** Precisión con la que dejamos de esperar al GPS (metros). */
const TARGET_ACCURACY_M = 15;
/** Tiempo máximo que esperamos a que el GPS mejore su precisión. */
const MAX_GPS_WAIT_MS = 25000;

/**
 * Texto que va dentro de cada QR impreso. No incluye el dominio de la app,
 * así los QR siguen sirviendo aunque la app cambie de dirección web.
 */
export function buildValveQrPayload(valve: string, bed?: number): string {
  const base = `AFC:VALVULA:${valve.trim().toUpperCase()}`;
  return bed ? `${base}:CAMA:${bed}` : base;
}

/** Número máximo de cama que acepta la app (y las reglas de Firestore). */
export const MAX_BED_NUMBER = 999;

export interface ParsedQr {
  valve: string;
  /** Solo viene en los QR por cama, p. ej. "AFC:VALVULA:22E:CAMA:12". */
  bed?: number;
}

/**
 * Extrae válvula y cama (si la hay) de lo que lea la cámara. Acepta:
 *  - "AFC:VALVULA:22E:CAMA:12" (QR por cama)
 *  - "AFC:VALVULA:22E" (QR de válvula)
 *  - un enlace con "?valvula=22E&cama=12"
 *  - el código solo, "22E"
 */
export function parseQr(raw: string): ParsedQr | null {
  const text = (raw || '').trim();
  let valve: string | null = null;
  const tagged = text.match(/V[AÁ]LVULA[^0-9A-Z]{0,3}(\d{1,2}[A-Z])(?![A-Z0-9])/i);
  if (tagged) valve = tagged[1].toUpperCase();
  if (!valve) {
    const bare = text.match(/^(\d{1,2}[A-Z])$/i);
    if (bare) valve = bare[1].toUpperCase();
  }
  if (!valve) return null;
  const bedMatch = text.match(/CAMA[^0-9A-Z]{0,3}(\d{1,3})(?!\d)/i);
  const bed = bedMatch ? Number(bedMatch[1]) : undefined;
  return bed && bed >= 1 && bed <= MAX_BED_NUMBER ? { valve, bed } : { valve };
}

export function parseValveFromQr(raw: string): string | null {
  return parseQr(raw)?.valve ?? null;
}

/** Texto legible: "Válvula 22E · Cama 12" o "Válvula 22E". */
export function describeQrSpot(spot: { valve: string; bed?: number }): string {
  return spot.bed ? `Válvula ${spot.valve} · Cama ${spot.bed}` : `Válvula ${spot.valve}`;
}

/** Busca la opción de zona del formulario que corresponde a la válvula. */
export function findZoneForValve(valve: string): string | null {
  const wanted = valve.trim().toUpperCase();
  for (const group of ZONE_GROUPS) {
    const item = group.items.find((i) => i.valve.toUpperCase() === wanted);
    if (item) return item.value;
  }
  return null;
}

export function buildMapsUrl(fix: Pick<GeoFix, 'lat' | 'lng'>): string {
  return `https://www.google.com/maps/search/?api=1&query=${fix.lat},${fix.lng}`;
}

export function formatCoords(fix: Pick<GeoFix, 'lat' | 'lng'>): string {
  return `${fix.lat.toFixed(6)}, ${fix.lng.toFixed(6)}`;
}

function gpsErrorMessage(error: GeolocationPositionError): string {
  switch (error.code) {
    case error.PERMISSION_DENIED:
      return 'Permiso de ubicación denegado. Actívalo en el navegador para registrar el GPS.';
    case error.POSITION_UNAVAILABLE:
      return 'No hay señal GPS en este punto. Intenta en un lugar más despejado.';
    case error.TIMEOUT:
      return 'El GPS tardó demasiado en responder. Intenta de nuevo.';
    default:
      return 'No se pudo obtener la ubicación.';
  }
}

export interface GpsWatchCallbacks {
  /** Se llama cada vez que llega una lectura más precisa que la anterior. */
  onFix: (fix: GeoFix, done: boolean) => void;
  onError: (message: string) => void;
}

/**
 * Escucha el GPS y se queda con la lectura más precisa. Se detiene sola al
 * llegar a ~15 m o a los 25 s. Devuelve una función para detenerla antes.
 * El GPS funciona sin datos móviles, así que sirve también en modo offline.
 */
export function watchBestPosition({ onFix, onError }: GpsWatchCallbacks): () => void {
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    onError('Este dispositivo no permite obtener la ubicación.');
    return () => {};
  }
  if (typeof window !== 'undefined' && !window.isSecureContext) {
    onError('La ubicación solo funciona cuando la app se abre con https.');
    return () => {};
  }

  let best: GeoFix | null = null;
  let stopped = false;
  let watchId: number | null = null;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (watchId !== null) navigator.geolocation.clearWatch(watchId);
    window.clearTimeout(timer);
  };

  const timer = window.setTimeout(() => {
    if (stopped) return;
    stop();
    if (best) {
      onFix(best, true);
    } else {
      onError('El GPS tardó demasiado en responder. Intenta de nuevo.');
    }
  }, MAX_GPS_WAIT_MS);

  watchId = navigator.geolocation.watchPosition(
    (pos) => {
      if (stopped) return;
      const fix: GeoFix = {
        lat: Number(pos.coords.latitude.toFixed(6)),
        lng: Number(pos.coords.longitude.toFixed(6)),
        accuracyM: Math.max(0, Math.round(pos.coords.accuracy)),
        capturedAt: new Date(pos.timestamp || Date.now()).toISOString(),
      };
      if (!best || fix.accuracyM <= best.accuracyM) {
        best = fix;
        const done = fix.accuracyM <= TARGET_ACCURACY_M;
        onFix(fix, done);
        if (done) stop();
      }
    },
    (error) => {
      if (stopped) return;
      // Si ya tenemos una lectura, un error posterior no la invalida.
      if (best) {
        stop();
        onFix(best, true);
        return;
      }
      stop();
      onError(gpsErrorMessage(error));
    },
    { enableHighAccuracy: true, maximumAge: 10000, timeout: MAX_GPS_WAIT_MS }
  );

  return stop;
}
