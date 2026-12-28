import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import type {
  PasskeyCreationOptionsJson,
  PasskeyRequestOptionsJson,
} from '../interfaces/passkey.interface';
import {
  PasskeyAlreadyRegisteredError,
  PasskeyCancelledError,
  PasskeyCeremonyService,
  PasskeyUnsupportedError,
} from './passkey-ceremony.service';

const creationOptions: PasskeyCreationOptionsJson = {
  publicKey: {
    rp: { name: 'Hub' },
    user: { id: 'AQID', name: 'a', displayName: 'a' },
    challenge: 'BAUG',
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
  },
};
const requestOptions: PasskeyRequestOptionsJson = { publicKey: { challenge: 'BAUG' } };

const buffer = (...values: number[]) => new Uint8Array(values).buffer;
const publicKeyCredential = (response: object) =>
  ({
    id: 'AQID',
    rawId: buffer(1, 2, 3),
    type: 'public-key',
    response,
  }) as unknown as PublicKeyCredential;

describe('PasskeyCeremonyService', () => {
  const credentials = { create: vi.fn(), get: vi.fn() };
  let view: {
    isSecureContext: boolean;
    PublicKeyCredential?: unknown;
    navigator: { credentials?: unknown };
  };

  function setup(overrides: Partial<typeof view> = {}) {
    view = {
      isSecureContext: true,
      PublicKeyCredential: function PublicKeyCredential() {},
      navigator: { credentials },
      ...overrides,
    };
    TestBed.configureTestingModule({
      providers: [{ provide: DOCUMENT, useValue: { defaultView: view } }],
    });
    return TestBed.inject(PasskeyCeremonyService);
  }

  beforeEach(() => {
    credentials.create.mockReset();
    credentials.get.mockReset();
  });

  it('informa soporte solo en contexto seguro con WebAuthn disponible', () => {
    expect(setup().supported()).toBe(true);
    TestBed.resetTestingModule();
    expect(setup({ isSecureContext: false }).supported()).toBe(false);
    TestBed.resetTestingModule();
    expect(setup({ PublicKeyCredential: undefined }).supported()).toBe(false);
    TestBed.resetTestingModule();
    expect(setup({ navigator: {} }).supported()).toBe(false);
  });

  it('crea una llave con las opciones convertidas y devuelve la respuesta serializada', async () => {
    const service = setup();
    credentials.create.mockResolvedValue(
      publicKeyCredential({ clientDataJSON: buffer(9), attestationObject: buffer(8) }),
    );
    const json = await service.create(creationOptions);
    const sent = credentials.create.mock.calls[0][0].publicKey;
    expect(new Uint8Array(sent.challenge)).toEqual(new Uint8Array([4, 5, 6]));
    expect(json.response.attestationObject).toBe('CA');
  });

  it('firma con una llave existente', async () => {
    const service = setup();
    credentials.get.mockResolvedValue(
      publicKeyCredential({
        clientDataJSON: buffer(9),
        authenticatorData: buffer(7),
        signature: buffer(6),
      }),
    );
    const json = await service.get(requestOptions);
    expect(json.response.signature).toBe('Bg');
  });

  it.each(['NotAllowedError', 'AbortError'])(
    'traduce %s a cancelación del usuario',
    async (name) => {
      const service = setup();
      credentials.get.mockRejectedValue(Object.assign(new Error('x'), { name }));
      await expect(service.get(requestOptions)).rejects.toBeInstanceOf(PasskeyCancelledError);
    },
  );

  it('traduce una credencial nula a cancelación', async () => {
    const service = setup();
    credentials.get.mockResolvedValue(null);
    await expect(service.get(requestOptions)).rejects.toBeInstanceOf(PasskeyCancelledError);
  });

  it('traduce InvalidStateError a llave ya registrada', async () => {
    const service = setup();
    credentials.create.mockRejectedValue(
      Object.assign(new Error('x'), { name: 'InvalidStateError' }),
    );
    await expect(service.create(creationOptions)).rejects.toBeInstanceOf(
      PasskeyAlreadyRegisteredError,
    );
  });

  it.each(['SecurityError', 'NotSupportedError'])('traduce %s a no soportado', async (name) => {
    const service = setup();
    credentials.create.mockRejectedValue(Object.assign(new Error('x'), { name }));
    await expect(service.create(creationOptions)).rejects.toBeInstanceOf(PasskeyUnsupportedError);
  });

  it('sin soporte ni siquiera intenta llamar al navegador', async () => {
    const service = setup({ isSecureContext: false });
    await expect(service.get(requestOptions)).rejects.toBeInstanceOf(PasskeyUnsupportedError);
    expect(credentials.get).not.toHaveBeenCalled();
  });

  it('deja pasar los errores desconocidos sin disfrazarlos', async () => {
    const service = setup();
    const failure = new Error('fallo inesperado');
    credentials.get.mockRejectedValue(failure);
    await expect(service.get(requestOptions)).rejects.toBe(failure);
  });
});
