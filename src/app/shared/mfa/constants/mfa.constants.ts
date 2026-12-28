/** Largo del código TOTP que muestran las apps autenticadoras. */
export const MFA_CODE_LENGTH = 6;

export const RECOVERY_CODES_FILE_NAME = 'codigos-recuperacion-indomito-hub.txt';

export const MFA_FALLBACK_ERROR = 'No fue posible completar la operación. Intenta nuevamente.';

/** Mensaje de usuario por código de error del backend. El `message` del backend nunca se muestra. */
export const MFA_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  INVALID_MFA_CODE:
    'El código no es válido o ya fue usado. Espera a que la app muestre uno nuevo e inténtalo otra vez.',
  INVALID_PASSWORD: 'La clave no es correcta.',
  INVALID_CREDENTIALS: 'No pudimos iniciar sesión. Revisa tu RUT o correo y clave.',
  TOO_MANY_ATTEMPTS:
    'Demasiados intentos fallidos. Por seguridad, espera unos minutos antes de volver a intentarlo.',
  CHALLENGE_INVALID: 'La verificación expiró. Vuelve a iniciar sesión.',
  SETUP_EXPIRED: 'La configuración expiró. Genera un nuevo código QR.',
  MFA_REQUIRED: 'La verificación en dos pasos es obligatoria y no se puede desactivar.',
  VALIDATION_ERROR: 'Revisa los datos ingresados.',
  UNAUTHORIZED: 'Tu sesión no es válida. Vuelve a iniciar sesión.',
  INVALID_PASSKEY: 'No pudimos validar la llave de acceso. Inténtalo nuevamente.',
  PASSKEY_LIMIT: 'Alcanzaste el máximo de llaves de acceso. Elimina una para agregar otra.',
  NO_PASSKEY: 'Esta cuenta no tiene llaves de acceso registradas.',
  NOT_FOUND: 'La llave de acceso ya no existe.',
};
