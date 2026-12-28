import { MFA_CODE_LENGTH } from '../constants/mfa.constants';

/** Indica si el texto es un código TOTP completo de seis dígitos. */
export function isCompleteCode(value: string | null | undefined): value is string {
  return typeof value === 'string' && new RegExp(`^\\d{${MFA_CODE_LENGTH}}$`, 'u').test(value);
}
