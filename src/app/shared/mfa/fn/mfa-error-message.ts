import { apiErrorCode } from '../../../core/http/api-error-code';
import { MFA_ERROR_MESSAGES, MFA_FALLBACK_ERROR } from '../constants/mfa.constants';

/** Traduce un error HTTP al mensaje de usuario. Un código desconocido usa el mensaje de respaldo. */
export function mfaErrorMessage(error: unknown, fallback: string = MFA_FALLBACK_ERROR): string {
  const code = apiErrorCode(error);
  return (code && MFA_ERROR_MESSAGES[code]) || fallback;
}
