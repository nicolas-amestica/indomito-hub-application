import { apiErrorCode } from '../../../core/http/api-error-code';
import { MFA_ERROR_MESSAGES, MFA_FALLBACK_ERROR } from '../constants/mfa.constants';
import {
  PasskeyAlreadyRegisteredError,
  PasskeyCancelledError,
  PasskeyUnsupportedError,
} from '../services/passkey-ceremony.service';

/** Traduce un error HTTP al mensaje de usuario. Un código desconocido usa el mensaje de respaldo. */
export function mfaErrorMessage(error: unknown, fallback: string = MFA_FALLBACK_ERROR): string {
  if (error instanceof PasskeyCancelledError) {
    return 'Se canceló o expiró la solicitud en tu dispositivo. Inténtalo nuevamente.';
  }
  if (error instanceof PasskeyAlreadyRegisteredError) {
    return 'Esa llave ya está registrada en tu cuenta.';
  }
  if (error instanceof PasskeyUnsupportedError) {
    return 'Este navegador o dispositivo no permite usar llaves de acceso en este sitio.';
  }
  const code = apiErrorCode(error);
  return (code && MFA_ERROR_MESSAGES[code]) || fallback;
}
