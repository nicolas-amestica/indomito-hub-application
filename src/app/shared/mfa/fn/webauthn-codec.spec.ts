import {
  assertionToJson,
  attestationToJson,
  base64UrlToBuffer,
  bufferToBase64Url,
  creationOptionsFromJson,
  requestOptionsFromJson,
} from './webauthn-codec';

const bytes = (...values: number[]) => new Uint8Array(values).buffer;
const toArray = (buffer: ArrayBuffer | ArrayBufferView) =>
  Array.from(
    new Uint8Array(buffer instanceof ArrayBuffer ? buffer : (buffer.buffer as ArrayBuffer)),
  );

describe('base64url', () => {
  it('recorre bytes arbitrarios sin pérdida, incluidos los que producen + y /', () => {
    const original = new Uint8Array(256).map((_, i) => i);
    const encoded = bufferToBase64Url(original.buffer);
    expect(encoded).not.toMatch(/[+/=]/u);
    expect(toArray(base64UrlToBuffer(encoded))).toEqual(Array.from(original));
  });

  it.each([
    [[], ''],
    [[0xfb, 0xff], '-_8'],
    [[1, 2, 3], 'AQID'],
  ])('codifica %j como «%s»', (values, expected) => {
    expect(bufferToBase64Url(bytes(...values))).toBe(expected);
    expect(toArray(base64UrlToBuffer(expected))).toEqual(values);
  });
});

describe('opciones del servidor', () => {
  it('convierte el registro a bytes, conserva el resto y omite lo ausente', () => {
    const options = creationOptionsFromJson({
      publicKey: {
        rp: { name: 'Indómito Hub', id: 'hub.example' },
        user: { id: 'AQID', name: 'ana@example.com', displayName: 'Ana' },
        challenge: 'BAUG',
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
        timeout: 300000,
        excludeCredentials: [{ type: 'public-key', id: 'BwgJ', transports: ['internal'] }],
        authenticatorSelection: { userVerification: 'required', residentKey: 'preferred' },
        attestation: 'none',
      },
    });
    expect(toArray(options.user.id as ArrayBuffer)).toEqual([1, 2, 3]);
    expect(toArray(options.challenge as ArrayBuffer)).toEqual([4, 5, 6]);
    expect(toArray(options.excludeCredentials![0].id as ArrayBuffer)).toEqual([7, 8, 9]);
    expect(options.excludeCredentials![0].transports).toEqual(['internal']);
    expect(options.authenticatorSelection?.userVerification).toBe('required');
    expect(options.timeout).toBe(300000);

    const minimal = creationOptionsFromJson({
      publicKey: {
        rp: { name: 'x' },
        user: { id: 'AQID', name: 'a', displayName: 'a' },
        challenge: 'BAUG',
        pubKeyCredParams: [],
      },
    });
    expect('excludeCredentials' in minimal).toBe(false);
    expect('timeout' in minimal).toBe(false);
  });

  it('convierte el inicio de sesión a bytes', () => {
    const options = requestOptionsFromJson({
      publicKey: {
        challenge: 'BAUG',
        rpId: 'hub.example',
        userVerification: 'required',
        allowCredentials: [{ type: 'public-key', id: 'BwgJ' }],
      },
    });
    expect(toArray(options.challenge as ArrayBuffer)).toEqual([4, 5, 6]);
    expect(options.rpId).toBe('hub.example');
    expect(toArray(options.allowCredentials![0].id as ArrayBuffer)).toEqual([7, 8, 9]);
    expect(options.userVerification).toBe('required');
  });
});

describe('respuestas del navegador', () => {
  it('serializa el registro con identificadores en base64url', () => {
    const credential = {
      id: 'AQID',
      rawId: bytes(1, 2, 3),
      type: 'public-key',
      authenticatorAttachment: 'platform',
      response: {
        clientDataJSON: bytes(9),
        attestationObject: bytes(8),
        getTransports: () => ['internal', 'hybrid'],
      },
    } as unknown as PublicKeyCredential;
    expect(attestationToJson(credential)).toEqual({
      id: 'AQID',
      rawId: 'AQID',
      type: 'public-key',
      authenticatorAttachment: 'platform',
      clientExtensionResults: {},
      response: {
        clientDataJSON: 'CQ',
        attestationObject: 'CA',
        transports: ['internal', 'hybrid'],
      },
    });
  });

  it('serializa el registro aunque el navegador no informe transportes', () => {
    const credential = {
      id: 'AQID',
      rawId: bytes(1, 2, 3),
      type: 'public-key',
      response: { clientDataJSON: bytes(9), attestationObject: bytes(8) },
    } as unknown as PublicKeyCredential;
    const json = attestationToJson(credential);
    expect(json.response.transports).toBeUndefined();
    expect(json.authenticatorAttachment).toBeUndefined();
  });

  it('serializa el inicio de sesión, con y sin identificador de usuario', () => {
    const base = {
      id: 'AQID',
      rawId: bytes(1, 2, 3),
      type: 'public-key',
      response: { clientDataJSON: bytes(9), authenticatorData: bytes(7), signature: bytes(6) },
    };
    const withoutHandle = assertionToJson(base as unknown as PublicKeyCredential);
    expect(withoutHandle.response).toEqual({
      clientDataJSON: 'CQ',
      authenticatorData: 'Bw',
      signature: 'Bg',
    });

    const withHandle = assertionToJson({
      ...base,
      response: { ...base.response, userHandle: bytes(5) },
    } as unknown as PublicKeyCredential);
    expect(withHandle.response.userHandle).toBe('BQ');
  });
});
