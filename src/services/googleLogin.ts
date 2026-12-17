// Mensajes claros para los fallos del ingreso con Google.
// Antes la app mostraba siempre el mismo texto genérico y no se podía saber
// la causa real. Ahora se explica qué pasó y se muestra el código de Firebase
// para poder diagnosticarlo.

import type { Auth } from 'firebase/auth';

export const OFFICIAL_APP_HOST = 'gestion-danos-locativos.vercel.app';

type PopupResolverWarmUp = {
  _popupRedirectResolver?: {
    _initialize?: (auth: Auth) => Promise<unknown>;
  } | null;
};

let warmUpStarted = false;

/**
 * En Chrome de escritorio, Firebase carga lo que necesita para la ventana de
 * Google recién cuando se pulsa el botón. Con internet lento eso tarda varios
 * segundos y Chrome bloquea la ventana porque ya no la ve como respuesta al
 * clic. Cargarlo apenas aparece la pantalla de ingreso hace que la ventana se
 * abra de inmediato al pulsar.
 */
export const warmUpGoogleLogin = (auth: Auth): void => {
  if (warmUpStarted) return;
  const resolver = (auth as unknown as PopupResolverWarmUp)._popupRedirectResolver;
  if (!resolver || typeof resolver._initialize !== 'function') return;
  warmUpStarted = true;
  resolver._initialize(auth).catch((err) => {
    warmUpStarted = false;
    console.warn('[AFC] No se pudo preparar el ingreso con Google:', err);
  });
};

const firebaseCode = (err: unknown): string | null => {
  if (err && typeof err === 'object' && 'code' in err) {
    const code = (err as { code?: unknown }).code;
    if (typeof code === 'string' && code) return code;
  }
  if (err instanceof Error) {
    const m = err.message.match(/\((auth\/[a-z0-9-]+)\)/i);
    if (m) return m[1];
  }
  return null;
};

/** Devuelve null cuando no hay que mostrar nada (por ejemplo, un doble clic). */
export const describeGoogleLoginError = (err: unknown): string | null => {
  const code = firebaseCode(err);
  const rawMessage = err instanceof Error ? err.message : '';

  if (rawMessage.includes('Tu cuenta de Google aún no está autorizada')) {
    return rawMessage;
  }

  switch (code) {
    case 'auth/cancelled-popup-request':
      return null;
    case 'auth/popup-closed-by-user':
    case 'auth/user-cancelled':
      return 'Se cerró la ventana de Google antes de elegir la cuenta. Vuelve a intentarlo y elige tu cuenta autorizada.';
    case 'auth/popup-blocked':
      return 'El navegador bloqueó la ventana de Google. Vuelve a pulsar «Ingresar con Google». Si sigue sin abrir, permite las ventanas emergentes para este sitio (ícono a la derecha de la barra de direcciones).';
    case 'auth/unauthorized-domain': {
      const host =
        typeof window !== 'undefined' ? window.location.host : 'esta dirección';
      return `Esta dirección (${host}) no está autorizada para entrar con Google. Abre la app desde https://${OFFICIAL_APP_HOST}`;
    }
    case 'auth/network-request-failed':
    case 'auth/timeout':
      return 'No hubo conexión con Google a tiempo. Revisa el internet y vuelve a intentarlo.';
    case 'auth/web-storage-unsupported':
    case 'auth/internal-error':
      return 'El navegador está bloqueando lo que Google necesita para el ingreso (cookies o almacenamiento de sitios). Prueba en una ventana normal, no de incógnito, o permite las cookies para este sitio.';
    case 'auth/too-many-requests':
      return 'Hubo demasiados intentos seguidos. Espera unos minutos y vuelve a intentarlo.';
    case 'auth/user-disabled':
      return 'Esta cuenta de Google está deshabilitada en la plataforma. Habla con Administración.';
    default:
      break;
  }

  return `No se pudo iniciar sesión con Google${code ? ` (${code})` : ''}. Verifica que eliges el correo autorizado por Administración y vuelve a intentarlo.`;
};
