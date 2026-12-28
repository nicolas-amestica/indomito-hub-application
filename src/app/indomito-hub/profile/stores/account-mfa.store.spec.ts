import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/auth/auth.service';
import type { MfaStatus } from '../../../shared/mfa/interfaces/mfa.interface';
import { AccountMfaStore } from './account-mfa.store';

const base = `${environment.apiUrl}/auth/cuenta/mfa`;
const inactive: MfaStatus = {
  enabled: false,
  policy: 'optional',
  canDisable: false,
  recoveryCodesRemaining: 0,
};
const active: MfaStatus = {
  enabled: true,
  policy: 'optional',
  canDisable: true,
  enrolledAt: '2026-02-03T10:00:00Z',
  recoveryCodesRemaining: 8,
};

describe('AccountMfaStore', () => {
  const auth = { refreshPermissions: vi.fn().mockResolvedValue(undefined) };
  let store: AccountMfaStore;
  let http: HttpTestingController;

  beforeEach(() => {
    auth.refreshPermissions.mockClear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        AccountMfaStore,
        { provide: AuthService, useValue: auth },
      ],
    });
    store = TestBed.inject(AccountMfaStore);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function flushed<T>(promise: Promise<T>, url: string, data: unknown, status = 200) {
    const call = http.expectOne(url);
    if (status === 200) call.flush({ data });
    else call.flush({ error: data }, { status, statusText: 'error' });
    await promise.catch(() => undefined);
    return call.request;
  }

  it('carga el estado de la cuenta', async () => {
    const load = store.load();
    const request = http.expectOne(base);
    expect(request.request.method).toBe('GET');
    request.flush({ data: inactive });
    await load;
    expect(store.status()).toEqual(inactive);
    expect(store.loading()).toBe(false);
    expect(store.loadError()).toBe('');
  });

  it('informa un error de carga sin mostrar el mensaje del backend', async () => {
    const load = store.load();
    http
      .expectOne(base)
      .flush(
        { error: { code: 'X', message: 'detalle interno' } },
        { status: 500, statusText: 'x' },
      );
    await load;
    expect(store.status()).toBeNull();
    expect(store.loadError()).toBe('No pudimos cargar tu configuración de seguridad.');
    expect(store.loadError()).not.toContain('detalle interno');
  });

  it('activa el TOTP: inicia, confirma y muestra los códigos de recuperación una vez', async () => {
    store.status.set(inactive);
    const start = store.beginSetup();
    http
      .expectOne(`${base}/inicio`)
      .flush({ data: { otpauthUri: 'otpauth://totp/x', secret: 'ABCD', expiresIn: 600 } });
    await start;
    expect(store.view()).toBe('setup');
    expect(store.setup()?.secret).toBe('ABCD');
    expect(store.replacing()).toBe(false);

    const confirm = store.confirmSetup({ code: '123456' });
    const call = http.expectOne(`${base}/confirmacion`);
    expect(call.request.body).toEqual({ code: '123456' });
    call.flush({ data: { status: active, recoveryCodes: ['AAAA-BBBB-CCCC'] } });
    await confirm;
    expect(store.status()).toEqual(active);
    expect(store.setup()).toBeNull();
    expect(store.recoveryCodes()).toEqual(['AAAA-BBBB-CCCC']);
    expect(store.view()).toBe('recovery-codes');

    store.backToOverview();
    expect(store.view()).toBe('overview');
    expect(store.recoveryCodes()).toEqual([]);
  });

  it('al cambiar de dispositivo marca el reemplazo y envía también el código actual', async () => {
    store.status.set(active);
    expect(store.replacing()).toBe(true);
    const confirm = store.confirmSetup({ code: '111111', currentCode: '222222' });
    const call = http.expectOne(`${base}/confirmacion`);
    expect(call.request.body).toEqual({ code: '111111', currentCode: '222222' });
    call.flush({ data: { status: active, recoveryCodes: ['X'] } });
    await confirm;
  });

  it('un código inválido deja el error en pantalla y conserva el secreto pendiente', async () => {
    store.status.set(inactive);
    const start = store.beginSetup();
    http
      .expectOne(`${base}/inicio`)
      .flush({ data: { otpauthUri: 'u', secret: 'S', expiresIn: 600 } });
    await start;
    const confirm = store.confirmSetup({ code: '000000' });
    await flushed(confirm, `${base}/confirmacion`, { code: 'INVALID_MFA_CODE', message: 'x' }, 400);
    expect(store.error()).toContain('El código no es válido');
    expect(store.view()).toBe('setup');
    expect(store.setup()).not.toBeNull();
    expect(store.submitting()).toBe(false);
  });

  it('regenera los códigos con un código vigente y actualiza el contador', async () => {
    store.status.set({ ...active, recoveryCodesRemaining: 1 });
    const regenerate = store.regenerate('123456');
    const call = http.expectOne(`${base}/codigos-recuperacion`);
    expect(call.request.body).toEqual({ code: '123456' });
    call.flush({ data: { recoveryCodes: ['A', 'B', 'C'] } });
    await regenerate;
    expect(store.recoveryCodes()).toEqual(['A', 'B', 'C']);
    expect(store.status()?.recoveryCodesRemaining).toBe(3);
    expect(store.view()).toBe('recovery-codes');
  });

  it('desactiva con clave y código y vuelve al resumen', async () => {
    store.status.set(active);
    store.open('disable');
    const disable = store.disable('mi-clave-123', '123456');
    const call = http.expectOne(`${base}/desactivacion`);
    expect(call.request.body).toEqual({ password: 'mi-clave-123', code: '123456' });
    call.flush({ data: inactive });
    await disable;
    expect(store.status()).toEqual(inactive);
    expect(store.view()).toBe('overview');
  });

  it('con política obligatoria el servidor rechaza desactivar y se muestra el motivo', async () => {
    store.status.set({ ...active, policy: 'required', canDisable: false });
    const disable = store.disable('mi-clave-123', '123456');
    await flushed(disable, `${base}/desactivacion`, { code: 'MFA_REQUIRED', message: 'x' }, 403);
    expect(store.error()).toBe(
      'La verificación en dos pasos es obligatoria y no se puede desactivar.',
    );
    expect(store.status()?.enabled).toBe(true);
  });

  it('ignora un segundo envío mientras hay uno en curso', async () => {
    store.status.set(inactive);
    const first = store.beginSetup();
    void store.beginSetup();
    http
      .expectOne(`${base}/inicio`)
      .flush({ data: { otpauthUri: 'u', secret: 'S', expiresIn: 600 } });
    await first;
  });

  it('volver al resumen descarta el secreto pendiente y el error', async () => {
    store.status.set(inactive);
    const start = store.beginSetup();
    http
      .expectOne(`${base}/inicio`)
      .flush({ data: { otpauthUri: 'u', secret: 'S', expiresIn: 600 } });
    await start;
    store.error.set('algo');
    store.backToOverview();
    expect(store.setup()).toBeNull();
    expect(store.error()).toBe('');
    expect(store.view()).toBe('overview');
  });

  it('al activar o desactivar el TOTP renueva la sesión para que el aviso de seguridad se actualice', async () => {
    store.status.set(inactive);
    const confirm = store.confirmSetup({ code: '123456' });
    http
      .expectOne(`${base}/confirmacion`)
      .flush({ data: { status: active, recoveryCodes: ['X'] } });
    await confirm;
    expect(auth.refreshPermissions).toHaveBeenCalledTimes(1);

    const disable = store.disable('mi-clave-123', '123456');
    http.expectOne(`${base}/desactivacion`).flush({ data: inactive });
    await disable;
    expect(auth.refreshPermissions).toHaveBeenCalledTimes(2);
  });

  it('un error al confirmar no renueva la sesión', async () => {
    const confirm = store.confirmSetup({ code: '000000' });
    http
      .expectOne(`${base}/confirmacion`)
      .flush(
        { error: { code: 'INVALID_MFA_CODE', message: 'x' } },
        { status: 400, statusText: 'x' },
      );
    await confirm;
    expect(auth.refreshPermissions).not.toHaveBeenCalled();
  });
});
