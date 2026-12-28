import type { PasskeyAssertionJson } from '../../shared/mfa/interfaces/passkey.interface';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  rut: string;
  profileCode: string;
  active: boolean;
  profilePhoto?: string;
}
export interface AuthModule {
  code: string;
  title: string;
  category: string;
  path: string;
  icon: string;
  order: number;
  active: boolean;
  endpoints: string[];
  level?: 'LV1' | 'LV2';
  parentCode?: string;
}
export interface AuthPermission {
  module: AuthModule;
  allowances: string[];
}
export type AuthAllowance = 'c' | 'r' | 'u' | 'd';
/** Segundos factores activos de la cuenta, tal como los informa el servidor al abrir o renovar la sesión. */
export interface AuthSecurity {
  totp: boolean;
  /** Cantidad de llaves de acceso registradas. */
  passkeys: number;
}

export interface AuthSession {
  token: string;
  expiresIn: number;
  user: AuthUser;
  permissions: AuthPermission[];
  /** Ausente en sesiones antiguas: en ese caso no se asume que falte un segundo factor. */
  security?: AuthSecurity;
}
export interface ApiEnvelope<T> {
  data: T;
}

/** Segundo factor pendiente: la clave fue correcta y falta el código de la app autenticadora. */
export type MfaMethod = 'passkey' | 'totp';

export interface MfaChallenge {
  step: 'mfa';
  challengeId: string;
  /** Métodos que la cuenta puede usar. Ausente en servidores anteriores: se asume solo TOTP. */
  methods?: MfaMethod[];
}

/** Activación obligatoria: la cuenta aún no tiene TOTP y la política lo exige. */
export interface MfaSetupChallenge {
  step: 'mfa-setup';
  challengeId: string;
  otpauthUri: string;
  /** Clave en base32 para ingresarla a mano si no se puede escanear el QR. */
  secret: string;
}

export type LoginStep = MfaChallenge | MfaSetupChallenge;

/** Respuesta de `POST /auth/login`: una sesión abierta o el siguiente paso de verificación. */
export type LoginResponse = AuthSession | LoginStep;

/** Respuesta de `POST /auth/mfa/verificar`: la sesión, más los datos que el usuario debe ver antes de entrar. */
export interface MfaCompletion {
  session: AuthSession;
  /** Solo al activar el TOTP durante el inicio de sesión. Se muestran una única vez. */
  recoveryCodes?: string[];
  /** Solo cuando el ingreso se hizo con un código de recuperación. */
  recoveryCodesRemaining?: number;
}

/** Credencial del segundo factor: un código TOTP o un código de recuperación. */
export type MfaCredential =
  { code: string } | { recoveryCode: string } | { passkey: PasskeyAssertionJson };
