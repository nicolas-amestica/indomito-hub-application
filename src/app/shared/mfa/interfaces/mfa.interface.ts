/** Estado del TOTP de la cuenta, tal como lo informa `GET /auth/cuenta/mfa`. */
export interface MfaStatus {
  enabled: boolean;
  /** `required`: la verificación es obligatoria y no se puede desactivar. */
  policy: 'optional' | 'required';
  canDisable: boolean;
  /** Fecha ISO de activación del dispositivo vigente. */
  enrolledAt?: string;
  recoveryCodesRemaining: number;
}

/** Secreto pendiente de una activación o cambio de dispositivo. */
export interface MfaSetupStart {
  otpauthUri: string;
  /** Clave en base32 para ingresarla manualmente. */
  secret: string;
  /** Segundos de vigencia del secreto pendiente. */
  expiresIn: number;
}

/** Resultado de activar o cambiar el dispositivo: el estado nuevo y los códigos de recuperación, que se muestran una sola vez. */
export interface MfaActivation {
  status: MfaStatus;
  recoveryCodes: string[];
}

/** Códigos que el usuario ingresó al confirmar la activación. */
export interface MfaSetupConfirmation {
  code: string;
  /** Código del dispositivo anterior; solo al cambiar de dispositivo. */
  currentCode?: string;
}
