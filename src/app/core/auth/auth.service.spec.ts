import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { environment } from '../../../environments/environment';
import type { AuthSession } from './auth.models';
import { AuthService } from './auth.service';

const STORAGE_KEY = 'indomito.auth.session';

describe('AuthService', () => {
  const router = { navigateByUrl: vi.fn().mockResolvedValue(true) };

  // La sesión de prueba no debe sobrevivir al archivo: otros specs del mismo entorno la restaurarían.
  afterAll(() => sessionStorage.clear());

  beforeEach(() => {
    sessionStorage.clear();
    router.navigateByUrl.mockClear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Router, useValue: router },
      ],
    });
  });

  it('conserva la sesión autenticada para restaurarla después de una recarga', async () => {
    const service = TestBed.inject(AuthService);
    const http = TestBed.inject(HttpTestingController);
    const session = authSession(jwtExpiringIn(3_600));

    const login = service.login('17137440-5', 'secret');
    http.expectOne(`${environment.apiUrl}/auth/login`).flush({ data: session });
    await login;

    expect(JSON.parse(sessionStorage.getItem(STORAGE_KEY)!)).toEqual(session);
    expect(service.authenticated()).toBe(true);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/inicio');
  });

  it('navega al dashboard por defecto después de autenticar', async () => {
    const service = TestBed.inject(AuthService);
    const http = TestBed.inject(HttpTestingController);
    const session = authSession(jwtExpiringIn(3_600));
    session.permissions.unshift({
      module: {
        code: 'PRG',
        title: 'Programas',
        category: 'Programas',
        path: '/programas',
        icon: 'icon-[tabler--route]',
        order: 0,
        active: true,
        endpoints: [],
        level: 'LV1',
      },
      allowances: ['r'],
    });
    session.permissions[1].module.level = 'LV2';
    session.permissions[1].module.parentCode = 'PRG';
    session.permissions[1].module.path = '/cotizaciones';

    const login = service.login('17137440-5', 'secret');
    http.expectOne(`${environment.apiUrl}/auth/login`).flush({ data: session });
    await login;

    expect(router.navigateByUrl).toHaveBeenCalledWith('/inicio');
  });

  it('abre la conversación de destino después de autenticar', async () => {
    const service = TestBed.inject(AuthService);
    const http = TestBed.inject(HttpTestingController);
    const destination = '/comunicaciones/conversaciones?telefono=56911112222';
    const login = service.login('17137440-5', 'secret', destination);
    http
      .expectOne(`${environment.apiUrl}/auth/login`)
      .flush({ data: authSession(jwtExpiringIn(3_600)) });
    await login;
    expect(router.navigateByUrl).toHaveBeenCalledWith(destination);
  });

  it('restaura una sesión almacenada cuyo JWT sigue vigente', () => {
    const session = authSession(jwtExpiringIn(3_600));
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));

    const service = TestBed.inject(AuthService);

    expect(service.session()).toEqual(session);
    expect(service.canAccess('PROGRAMS')).toBe(true);
  });

  it('transfiere la sesión a una pestaña nueva del mismo origen antes de navegar', () => {
    const session = authSession(jwtExpiringIn(3_600));
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    const targetStorage = { setItem: vi.fn() };
    const replace = vi.fn();
    const target = {
      sessionStorage: targetStorage,
      opener: window,
      location: { replace },
      close: vi.fn(),
    } as unknown as Window;
    const open = vi.spyOn(window, 'open').mockReturnValue(target);
    const service = TestBed.inject(AuthService);

    expect(
      service.openAuthenticatedTab('/comunicaciones/conversaciones?telefono=56911111111'),
    ).toBe(true);
    expect(open).toHaveBeenCalledWith('about:blank', '_blank');
    expect(targetStorage.setItem).toHaveBeenCalledWith(STORAGE_KEY, JSON.stringify(session));
    expect(target.opener).toBeNull();
    expect(replace).toHaveBeenCalledWith(
      `${window.location.origin}/comunicaciones/conversaciones?telefono=56911111111`,
    );
    open.mockRestore();
  });

  it('rechaza abrir una URL externa con la sesión autenticada', () => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(authSession(jwtExpiringIn(3_600))));
    const open = vi.spyOn(window, 'open');
    const service = TestBed.inject(AuthService);

    expect(service.openAuthenticatedTab('https://example.com/conversaciones')).toBe(false);
    expect(open).not.toHaveBeenCalled();
    open.mockRestore();
  });

  it('descarta una sesión alterada o expirada', () => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(authSession(jwtExpiringIn(-1))));

    const service = TestBed.inject(AuthService);

    expect(service.authenticated()).toBe(false);
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('oculta un LV2 aunque tenga lectura cuando su LV1 no tiene lectura', () => {
    const session = authSession(jwtExpiringIn(3_600));
    session.permissions.unshift({
      module: {
        code: 'PRG',
        title: 'Programas',
        category: 'Programas',
        path: '/programas',
        icon: 'icon-[tabler--route]',
        order: 1,
        active: true,
        endpoints: [],
        level: 'LV1',
      },
      allowances: [],
    });
    session.permissions[1].module.level = 'LV2';
    session.permissions[1].module.parentCode = 'PRG';
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));

    const service = TestBed.inject(AuthService);

    expect(service.canAccess('PROGRAMS')).toBe(false);
    expect(service.modules().map((module) => module.code)).not.toContain('PROGRAMS');
  });

  it('autoriza una acción solo cuando el módulo activo contiene el allowance', () => {
    const session = authSession(jwtExpiringIn(3_600));
    session.permissions[0].allowances = ['r', 'u'];
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));

    const service = TestBed.inject(AuthService);

    expect(service.canPerform('PROGRAMS', 'r')).toBe(true);
    expect(service.canPerform('PROGRAMS', 'u')).toBe(true);
    expect(service.canPerform('PROGRAMS', 'c')).toBe(false);
    expect(service.canPerform('UNKNOWN', 'r')).toBe(false);
  });

  it('exige lectura del padre activo para cualquier acción de un LV2', () => {
    const session = authSession(jwtExpiringIn(3_600));
    session.permissions.unshift({
      module: {
        code: 'COM',
        title: 'Comunicaciones',
        category: 'Comunicaciones',
        path: '/comunicaciones',
        icon: 'icon-[tabler--messages]',
        order: 50,
        active: true,
        endpoints: [],
        level: 'LV1',
      },
      allowances: [],
    });
    session.permissions[1].module.level = 'LV2';
    session.permissions[1].module.parentCode = 'COM';
    session.permissions[1].allowances = ['c', 'r', 'u', 'd'];
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));

    const service = TestBed.inject(AuthService);

    expect(service.canPerform('PROGRAMS', 'c')).toBe(false);
  });

  it('elimina la sesión almacenada al cerrar sesión', () => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(authSession(jwtExpiringIn(3_600))));
    const service = TestBed.inject(AuthService);

    service.logout();

    expect(service.authenticated()).toBe(false);
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/login');
  });

  it('solicita recuperación sin depender de la existencia del correo', async () => {
    const service = TestBed.inject(AuthService);
    const http = TestBed.inject(HttpTestingController);

    const request = service.requestPasswordReset('usuario@example.com');
    http.expectOne(`${environment.apiUrl}/auth/recuperar-clave`).flush({
      data: { message: 'Solicitud procesada' },
    });

    await expect(request).resolves.toBeUndefined();
  });

  it('envía el token y la nueva clave al restablecer', async () => {
    const service = TestBed.inject(AuthService);
    const http = TestBed.inject(HttpTestingController);

    const request = service.resetPassword('token-seguro', 'nueva-clave-segura');
    const call = http.expectOne(`${environment.apiUrl}/auth/restablecer-clave`);
    expect(call.request.body).toEqual({
      token: 'token-seguro',
      newPassword: 'nueva-clave-segura',
    });
    call.flush({ data: { passwordReset: true } });

    await expect(request).resolves.toBeUndefined();
  });

  describe('segundo factor de la cuenta', () => {
    const withSecurity = (security: AuthSession['security']): AuthSession => ({
      ...authSession(jwtExpiringIn(3_600)),
      ...(security ? { security } : {}),
    });

    it.each([
      [{ totp: false, passkeys: 0 }, false],
      [{ totp: true, passkeys: 0 }, true],
      [{ totp: false, passkeys: 2 }, true],
      [{ totp: true, passkeys: 1 }, true],
    ])('con %j hasSecondFactor es %s', (security, expected) => {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(withSecurity(security)));
      expect(TestBed.inject(AuthService).hasSecondFactor()).toBe(expected);
    });

    it('sin el dato de seguridad no asume que falte un segundo factor', () => {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(withSecurity(undefined)));
      expect(TestBed.inject(AuthService).hasSecondFactor()).toBe(true);
    });

    it('sin sesión tampoco muestra el aviso', () => {
      expect(TestBed.inject(AuthService).hasSecondFactor()).toBe(true);
    });

    it('se actualiza al renovar la sesión después de activar un factor', async () => {
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(withSecurity({ totp: false, passkeys: 0 })),
      );
      const service = TestBed.inject(AuthService);
      const http = TestBed.inject(HttpTestingController);
      expect(service.hasSecondFactor()).toBe(false);
      const refresh = service.refreshPermissions();
      http
        .expectOne(`${environment.apiUrl}/auth/permisos`)
        .flush({ data: withSecurity({ totp: false, passkeys: 1 }) });
      await refresh;
      expect(service.hasSecondFactor()).toBe(true);
    });
  });

  describe('llaves de acceso en el inicio de sesión', () => {
    it('pide las opciones del desafío al servidor sin disparar el toast global', async () => {
      const service = TestBed.inject(AuthService);
      const http = TestBed.inject(HttpTestingController);
      const options = { publicKey: { challenge: 'BAUG' } };
      const request = service.passkeyOptions('c'.repeat(43));
      const call = http.expectOne(`${environment.apiUrl}/auth/mfa/passkey/opciones`);
      expect(call.request.method).toBe('POST');
      expect(call.request.body).toEqual({ challengeId: 'c'.repeat(43) });
      call.flush({ data: options });
      await expect(request).resolves.toEqual(options);
    });

    it('envía la aserción como credencial al verificar', async () => {
      const service = TestBed.inject(AuthService);
      const http = TestBed.inject(HttpTestingController);
      const passkey = {
        id: 'a',
        rawId: 'a',
        type: 'public-key' as const,
        clientExtensionResults: {},
        response: { clientDataJSON: 'x', authenticatorData: 'y', signature: 'z' },
      };
      const request = service.verifyMfa('c'.repeat(43), { passkey });
      const call = http.expectOne(`${environment.apiUrl}/auth/mfa/verificar`);
      expect(call.request.body).toEqual({ challengeId: 'c'.repeat(43), passkey });
      call.flush({ data: authSession(jwtExpiringIn(3_600)) });
      await request;
    });

    it('devuelve los métodos que la cuenta puede usar', async () => {
      const service = TestBed.inject(AuthService);
      const http = TestBed.inject(HttpTestingController);
      const login = service.login('17137440-5', 'secret');
      http.expectOne(`${environment.apiUrl}/auth/login`).flush({
        data: { step: 'mfa', challengeId: 'c'.repeat(43), methods: ['passkey', 'totp'] },
      });
      await expect(login).resolves.toMatchObject({ methods: ['passkey', 'totp'] });
    });
  });

  describe('verificación en dos pasos', () => {
    it('no abre sesión cuando la cuenta pide un segundo factor y devuelve el paso pendiente', async () => {
      const service = TestBed.inject(AuthService);
      const http = TestBed.inject(HttpTestingController);
      const login = service.login('17137440-5', 'secret');
      http
        .expectOne(`${environment.apiUrl}/auth/login`)
        .flush({ data: { step: 'mfa', challengeId: 'c'.repeat(43) } });
      await expect(login).resolves.toEqual({ step: 'mfa', challengeId: 'c'.repeat(43) });
      expect(service.authenticated()).toBe(false);
      expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
      expect(router.navigateByUrl).not.toHaveBeenCalled();
    });

    it('devuelve el paso de activación obligatoria con la clave para el QR', async () => {
      const service = TestBed.inject(AuthService);
      const http = TestBed.inject(HttpTestingController);
      const step = {
        step: 'mfa-setup',
        challengeId: 'c'.repeat(43),
        otpauthUri: 'otpauth://totp/x',
        secret: 'ABCD',
      };
      const login = service.login('17137440-5', 'secret');
      http.expectOne(`${environment.apiUrl}/auth/login`).flush({ data: step });
      await expect(login).resolves.toEqual(step);
      expect(service.authenticated()).toBe(false);
    });

    it('verifica el código y entrega la sesión sin abrirla todavía', async () => {
      const service = TestBed.inject(AuthService);
      const http = TestBed.inject(HttpTestingController);
      const session = authSession(jwtExpiringIn(3_600));
      const request = service.verifyMfa('c'.repeat(43), { code: '123456' });
      const call = http.expectOne(`${environment.apiUrl}/auth/mfa/verificar`);
      expect(call.request.body).toEqual({ challengeId: 'c'.repeat(43), code: '123456' });
      call.flush({
        data: { ...session, recoveryCodes: ['AAAA-BBBB-CCCC'], recoveryCodesRemaining: 3 },
      });
      const result = await request;
      expect(result.session).toEqual(session);
      expect(result.recoveryCodes).toEqual(['AAAA-BBBB-CCCC']);
      expect(result.recoveryCodesRemaining).toBe(3);
      expect(service.authenticated()).toBe(false);
    });

    it('acepta un código de recuperación como credencial', async () => {
      const service = TestBed.inject(AuthService);
      const http = TestBed.inject(HttpTestingController);
      const request = service.verifyMfa('c'.repeat(43), { recoveryCode: 'AAAA-BBBB-CCCC' });
      const call = http.expectOne(`${environment.apiUrl}/auth/mfa/verificar`);
      expect(call.request.body).toEqual({
        challengeId: 'c'.repeat(43),
        recoveryCode: 'AAAA-BBBB-CCCC',
      });
      call.flush({ data: authSession(jwtExpiringIn(3_600)) });
      await expect(request).resolves.toMatchObject({ recoveryCodes: undefined });
    });

    it('abre la sesión y navega al destino seguro al completar el ingreso', async () => {
      const service = TestBed.inject(AuthService);
      const session = authSession(jwtExpiringIn(3_600));
      await service.completeLogin(session, 'https://externo.example.com');
      expect(service.authenticated()).toBe(true);
      expect(JSON.parse(sessionStorage.getItem(STORAGE_KEY)!)).toEqual(session);
      expect(router.navigateByUrl).toHaveBeenCalledWith('/inicio');
    });
  });
});

function authSession(token: string): AuthSession {
  return {
    token,
    expiresIn: 3_600,
    user: {
      id: 'user-1',
      name: 'Usuario DEV',
      email: 'usuario@example.com',
      rut: '17137440-5',
      profileCode: 'ADM',
      active: true,
    },
    permissions: [
      {
        module: {
          code: 'PROGRAMS',
          title: 'Programas',
          category: 'Programas',
          path: '/cotizaciones',
          icon: 'icon-[tabler--file]',
          order: 1,
          active: true,
          endpoints: ['/cotizaciones'],
        },
        allowances: ['r', 'w'],
      },
    ],
  };
}

function jwtExpiringIn(seconds: number): string {
  const encode = (value: object) =>
    btoa(JSON.stringify(value)).replace(/=/gu, '').replace(/\+/gu, '-').replace(/\//gu, '_');

  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({
    exp: Math.floor(Date.now() / 1000) + seconds,
  })}.signature`;
}
