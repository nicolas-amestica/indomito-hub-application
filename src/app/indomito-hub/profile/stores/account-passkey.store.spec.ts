import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/auth/auth.service';
import type {
  Passkey,
  PasskeyAttestationJson,
} from '../../../shared/mfa/interfaces/passkey.interface';
import {
  PasskeyCancelledError,
  PasskeyCeremonyService,
} from '../../../shared/mfa/services/passkey-ceremony.service';
import { AccountPasskeyStore } from './account-passkey.store';

const base = `${environment.apiUrl}/auth/cuenta/passkeys`;
const phone: Passkey = { id: 'abc', name: 'Teléfono', createdAt: '2026-02-03T10:00:00Z' };
const laptop: Passkey = { id: 'def', name: 'Notebook', createdAt: '2026-02-04T10:00:00Z' };
const attestation = { id: 'abc', rawId: 'abc', type: 'public-key' } as PasskeyAttestationJson;
const creationOptions = {
  publicKey: {
    rp: { name: 'Hub' },
    user: { id: 'AQID', name: 'a', displayName: 'a' },
    challenge: 'BAUG',
    pubKeyCredParams: [],
  },
};

describe('AccountPasskeyStore', () => {
  let store: AccountPasskeyStore;
  let http: HttpTestingController;
  const ceremony = { supported: vi.fn(), create: vi.fn() };
  const auth = { refreshPermissions: vi.fn() };

  beforeEach(() => {
    ceremony.supported.mockReset().mockReturnValue(true);
    ceremony.create.mockReset().mockResolvedValue(attestation);
    auth.refreshPermissions.mockReset().mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        AccountPasskeyStore,
        { provide: PasskeyCeremonyService, useValue: ceremony },
        { provide: AuthService, useValue: auth },
      ],
    });
    store = TestBed.inject(AccountPasskeyStore);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function respondRegistration(promise: Promise<void>, passkeys: Passkey[]) {
    http
      .expectOne(`${base}/registro/inicio`)
      .flush({ data: { registrationId: 'r1', options: creationOptions } });
    await vi.waitFor(() => http.expectOne(`${base}/registro/fin`).flush({ data: { passkeys } }));
    await promise;
  }

  it('carga las llaves de la cuenta', async () => {
    const load = store.load();
    const request = http.expectOne(base);
    expect(request.request.method).toBe('GET');
    request.flush({ data: { passkeys: [phone, laptop] } });
    await load;
    expect(store.passkeys()).toEqual([phone, laptop]);
    expect(store.loading()).toBe(false);
  });

  it('un error de carga muestra un mensaje propio, no el del servidor', async () => {
    const load = store.load();
    http
      .expectOne(base)
      .flush({ error: { code: 'X', message: 'interno' } }, { status: 500, statusText: 'x' });
    await load;
    expect(store.loadError()).toBe('No pudimos cargar tus llaves de acceso.');
    expect(store.loadError()).not.toContain('interno');
  });

  it('refleja si el navegador soporta llaves', () => {
    expect(store.supported()).toBe(true);
    ceremony.supported.mockReturnValue(false);
    const other = TestBed.runInInjectionContext(() => new AccountPasskeyStore());
    expect(other.supported()).toBe(false);
  });

  it('registra una llave: confirma la clave, usa el dispositivo y guarda el resultado', async () => {
    const register = store.register('Teléfono', 'mi-clave-123');
    const start = http.expectOne(`${base}/registro/inicio`);
    expect(start.request.body).toEqual({ password: 'mi-clave-123' });
    start.flush({ data: { registrationId: 'r1', options: creationOptions } });
    const finish = await vi.waitFor(() => http.expectOne(`${base}/registro/fin`));
    expect(finish.request.body).toEqual({
      registrationId: 'r1',
      name: 'Teléfono',
      credential: attestation,
    });
    finish.flush({ data: { passkeys: [phone] } });
    await register;
    expect(ceremony.create).toHaveBeenCalledWith(creationOptions);
    expect(store.passkeys()).toEqual([phone]);
    expect(store.view()).toBe('list');
    expect(auth.refreshPermissions).toHaveBeenCalledTimes(1);
  });

  it('si el usuario cancela el aviso del dispositivo no se guarda nada ni se renueva la sesión', async () => {
    ceremony.create.mockRejectedValue(new PasskeyCancelledError());
    store.openAdd();
    const register = store.register('x', 'mi-clave-123');
    http
      .expectOne(`${base}/registro/inicio`)
      .flush({ data: { registrationId: 'r1', options: creationOptions } });
    await register;
    http.expectNone(`${base}/registro/fin`);
    expect(store.error()).toContain('Se canceló o expiró');
    expect(store.view()).toBe('add');
    expect(auth.refreshPermissions).not.toHaveBeenCalled();
  });

  it('una clave incorrecta se informa y no llega a pedir la llave al dispositivo', async () => {
    store.openAdd();
    const register = store.register('x', 'incorrecta');
    http
      .expectOne(`${base}/registro/inicio`)
      .flush(
        { error: { code: 'INVALID_PASSWORD', message: 'x' } },
        { status: 400, statusText: 'x' },
      );
    await register;
    expect(ceremony.create).not.toHaveBeenCalled();
    expect(store.error()).toBe('La clave no es correcta.');
  });

  it('elimina la llave elegida con la clave y vuelve a la lista', async () => {
    store.passkeys.set([phone, laptop]);
    store.openRemove(phone);
    expect(store.view()).toBe('remove');
    expect(store.target()).toEqual(phone);

    const remove = store.remove('mi-clave-123');
    const request = http.expectOne(`${base}/eliminacion`);
    expect(request.request.body).toEqual({ id: 'abc', password: 'mi-clave-123' });
    request.flush({ data: { passkeys: [laptop] } });
    await remove;
    expect(store.passkeys()).toEqual([laptop]);
    expect(store.target()).toBeNull();
    expect(store.view()).toBe('list');
    expect(auth.refreshPermissions).toHaveBeenCalledTimes(1);
  });

  it('eliminar sin una llave elegida no hace nada', async () => {
    await store.remove('mi-clave-123');
    http.expectNone(`${base}/eliminacion`);
  });

  it('una clave incorrecta al eliminar conserva la llave y muestra el error', async () => {
    store.passkeys.set([phone]);
    store.openRemove(phone);
    const remove = store.remove('incorrecta');
    http
      .expectOne(`${base}/eliminacion`)
      .flush(
        { error: { code: 'INVALID_PASSWORD', message: 'x' } },
        { status: 400, statusText: 'x' },
      );
    await remove;
    expect(store.passkeys()).toEqual([phone]);
    expect(store.error()).toBe('La clave no es correcta.');
    expect(store.view()).toBe('remove');
  });

  it('ignora un segundo envío mientras hay uno en curso', async () => {
    const first = store.register('a', 'mi-clave-123');
    void store.register('b', 'mi-clave-123');
    await respondRegistration(first, [phone]);
  });

  it('volver a la lista descarta la llave elegida y el error', () => {
    store.openRemove(phone);
    store.error.set('algo');
    store.backToList();
    expect(store.target()).toBeNull();
    expect(store.error()).toBe('');
    expect(store.view()).toBe('list');
  });
});
