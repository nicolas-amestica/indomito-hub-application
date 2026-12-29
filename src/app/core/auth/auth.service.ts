import { HttpClient, HttpContext } from '@angular/common/http';
import { DOCUMENT } from '@angular/common';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { safeLoginDestination } from './auth-navigation';
import type { PasskeyRequestOptionsJson } from '../../shared/mfa/interfaces/passkey.interface';
import { SILENT_HTTP_ERRORS } from '../http/request-context';
import {
  ApiEnvelope,
  AuthAllowance,
  AuthSession,
  LoginResponse,
  LoginStep,
  MfaCompletion,
  MfaCredential,
} from './auth.models';
@Injectable({ providedIn: 'root' })
export class AuthService {
  private static readonly storageKey = 'indomito.auth.session';

  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly state = signal<AuthSession | null>(this.restoreSession());
  readonly session = this.state.asReadonly();
  readonly authenticated = computed(() => !!this.state()?.token);
  readonly user = computed(() => this.state()?.user ?? null);
  /**
   * Falso solo cuando el servidor informó que la cuenta no tiene TOTP ni llaves de acceso. Si no hay dato
   * (sesión antigua) se asume verdadero para no mostrar un aviso que podría ser falso.
   */
  readonly hasSecondFactor = computed(() => {
    const security = this.state()?.security;
    return security ? security.totp || security.passkeys > 0 : true;
  });
  readonly permissions = computed(() => this.state()?.permissions ?? []);
  readonly modules = computed(() => {
    const permissions = this.permissions();
    const readableParents = new Set(
      permissions
        .filter(
          (permission) => permission.module.level === 'LV1' && permission.allowances.includes('r'),
        )
        .map((permission) => permission.module.code),
    );
    return permissions
      .filter(
        (permission) =>
          permission.module.active &&
          permission.allowances.includes('r') &&
          (permission.module.level !== 'LV2' ||
            readableParents.has(permission.module.parentCode ?? '')),
      )
      .sort((a, b) => a.module.order - b.module.order)
      .map((permission) => permission.module);
  });
  constructor() {
    if (this.state()?.token) queueMicrotask(() => void this.refreshPermissions());
  }
  /**
   * Valida la clave. Con sesión abierta navega al destino y devuelve `null`; si la cuenta necesita un
   * segundo factor devuelve el paso pendiente y no abre sesión. Los errores se resuelven en la página.
   */
  async login(login: string, password: string, returnUrl?: string): Promise<LoginStep | null> {
    const response = await firstValueFrom(
      this.http
        .post<ApiEnvelope<LoginResponse>>(
          `${environment.apiUrl}/auth/login`,
          { login, password },
          { context: new HttpContext().set(SILENT_HTTP_ERRORS, true) },
        )
        .pipe(map((x) => x.data)),
    );
    if ('step' in response) return response;
    await this.completeLogin(response, returnUrl);
    return null;
  }
  /**
   * Valida el segundo factor. No abre la sesión: la página decide cuándo, porque al activar el TOTP
   * debe mostrar antes los códigos de recuperación, que no se vuelven a entregar.
   */
  async verifyMfa(challengeId: string, credential: MfaCredential): Promise<MfaCompletion> {
    const data = await firstValueFrom(
      this.http
        .post<ApiEnvelope<AuthSession & Omit<MfaCompletion, 'session'>>>(
          `${environment.apiUrl}/auth/mfa/verificar`,
          { challengeId, ...credential },
          { context: new HttpContext().set(SILENT_HTTP_ERRORS, true) },
        )
        .pipe(map((x) => x.data)),
    );
    const { recoveryCodes, recoveryCodesRemaining, ...session } = data;
    return { session, recoveryCodes, recoveryCodesRemaining };
  }
  async startPasswordless() {
    return firstValueFrom(
      this.http
        .post<ApiEnvelope<{ challengeId: string; options: PasskeyRequestOptionsJson }>>(
          `${environment.apiUrl}/auth/mfa/passkey/opciones`,
          { passwordless: true },
          { context: new HttpContext().set(SILENT_HTTP_ERRORS, true) },
        )
        .pipe(map((response) => response.data)),
    );
  }

  /** Pide al servidor las opciones para firmar con una llave de acceso durante el inicio de sesión. */
  async passkeyOptions(challengeId: string): Promise<PasskeyRequestOptionsJson> {
    return firstValueFrom(
      this.http
        .post<ApiEnvelope<PasskeyRequestOptionsJson>>(
          `${environment.apiUrl}/auth/mfa/passkey/opciones`,
          { challengeId },
          { context: new HttpContext().set(SILENT_HTTP_ERRORS, true) },
        )
        .pipe(map((x) => x.data)),
    );
  }
  /** Abre la sesión y navega al destino seguro. */
  async completeLogin(session: AuthSession, returnUrl?: string): Promise<void> {
    this.setSession(session);
    await this.router.navigateByUrl(safeLoginDestination(returnUrl));
  }
  async requestPasswordReset(email: string): Promise<void> {
    await firstValueFrom(
      this.http.post<ApiEnvelope<{ message: string }>>(
        `${environment.apiUrl}/auth/recuperar-clave`,
        { email },
      ),
    );
  }
  async resetPassword(token: string, newPassword: string): Promise<void> {
    await firstValueFrom(
      this.http.post<ApiEnvelope<{ passwordReset: boolean }>>(
        `${environment.apiUrl}/auth/restablecer-clave`,
        { token, newPassword },
      ),
    );
  }
  token(): string | null {
    return this.state()?.token ?? null;
  }
  openAuthenticatedTab(url: string): boolean {
    const view = this.document.defaultView;
    const session = this.state();
    if (!view || !session) return false;

    const targetUrl = new URL(url, view.location.origin);
    if (targetUrl.origin !== view.location.origin) return false;

    const target = view.open('about:blank', '_blank');
    if (!target) return false;

    try {
      target.sessionStorage.setItem(AuthService.storageKey, JSON.stringify(session));
      target.opener = null;
      target.location.replace(targetUrl.href);
      return true;
    } catch {
      target.close();
      return false;
    }
  }
  canAccess(code: string): boolean {
    return this.canPerform(code, 'r');
  }
  canPerform(code: string, allowance: AuthAllowance): boolean {
    const permission = this.permissions().find(
      (candidate) => candidate.module.code === code && candidate.module.active,
    );
    if (!permission?.allowances.includes(allowance)) return false;
    if (permission.module.level !== 'LV2') return true;

    const parentCode = permission.module.parentCode;
    return (
      !!parentCode &&
      this.permissions().some(
        (candidate) =>
          candidate.module.code === parentCode &&
          candidate.module.active &&
          candidate.module.level === 'LV1' &&
          candidate.allowances.includes('r'),
      )
    );
  }
  async refreshPermissions(): Promise<void> {
    const current = this.state();
    if (!current?.token) return;
    try {
      const refreshed = await firstValueFrom(
        this.http
          .get<ApiEnvelope<AuthSession>>(`${environment.apiUrl}/auth/permisos`)
          .pipe(map((response) => response.data)),
      );
      this.setSession(refreshed);
    } catch {
      // Un fallo transitorio no destruye una sesión todavía válida.
    }
  }
  logout(): void {
    this.state.set(null);
    this.removeStoredSession();
    void this.router.navigateByUrl('/login');
  }

  private setSession(session: AuthSession): void {
    this.state.set(session);

    try {
      this.document.defaultView?.sessionStorage.setItem(
        AuthService.storageKey,
        JSON.stringify(session),
      );
    } catch {
      // La sesión sigue funcionando en memoria si el navegador bloquea el storage.
    }
  }

  private restoreSession(): AuthSession | null {
    try {
      const serialized = this.document.defaultView?.sessionStorage.getItem(AuthService.storageKey);
      if (!serialized) return null;

      const session = JSON.parse(serialized) as unknown;
      if (!isValidStoredSession(session) || isExpiredJwt(session.token)) {
        this.removeStoredSession();
        return null;
      }

      return session;
    } catch {
      this.removeStoredSession();
      return null;
    }
  }

  private removeStoredSession(): void {
    try {
      this.document.defaultView?.sessionStorage.removeItem(AuthService.storageKey);
    } catch {
      // Un storage inaccesible tampoco conserva una sesión que debamos limpiar.
    }
  }
}

function isValidStoredSession(value: unknown): value is AuthSession {
  if (value === null || typeof value !== 'object') return false;

  const session = value as Partial<AuthSession>;
  return (
    typeof session.token === 'string' &&
    session.token.length > 0 &&
    session.user !== null &&
    typeof session.user === 'object' &&
    Array.isArray(session.permissions)
  );
}

function isExpiredJwt(token: string): boolean {
  try {
    const payloadPart = token.split('.')[1];
    if (!payloadPart) return true;

    const normalized = payloadPart.replace(/-/gu, '+').replace(/_/gu, '/');
    const payload = JSON.parse(
      atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=')),
    ) as {
      exp?: unknown;
    };

    return typeof payload.exp !== 'number' || payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}
