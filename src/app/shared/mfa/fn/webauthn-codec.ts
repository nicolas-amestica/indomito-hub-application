import type {
  PasskeyAssertionJson,
  PasskeyAttestationJson,
  PasskeyCreationOptionsJson,
  PasskeyDescriptorJson,
  PasskeyRequestOptionsJson,
} from '../interfaces/passkey.interface';

/** Decodifica base64url (el formato de WebAuthn en JSON) a bytes. */
export function base64UrlToBuffer(value: string): ArrayBuffer {
  const normalized = value.replace(/-/gu, '+').replace(/_/gu, '/');
  const binary = atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '='));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

/** Codifica bytes a base64url sin relleno. */
export function bufferToBase64Url(buffer: ArrayBuffer): string {
  let binary = '';
  for (const byte of new Uint8Array(buffer)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/gu, '-').replace(/\//gu, '_').replace(/=+$/u, '');
}

function descriptor(item: PasskeyDescriptorJson): PublicKeyCredentialDescriptor {
  return {
    type: item.type,
    id: base64UrlToBuffer(item.id),
    ...(item.transports ? { transports: item.transports } : {}),
  };
}

/** Convierte las opciones de registro del servidor a lo que espera `navigator.credentials.create`. */
export function creationOptionsFromJson(
  json: PasskeyCreationOptionsJson,
): PublicKeyCredentialCreationOptions {
  const options = json.publicKey;
  return {
    rp: options.rp,
    user: { ...options.user, id: base64UrlToBuffer(options.user.id) },
    challenge: base64UrlToBuffer(options.challenge),
    pubKeyCredParams: options.pubKeyCredParams,
    ...(options.timeout ? { timeout: options.timeout } : {}),
    ...(options.excludeCredentials
      ? { excludeCredentials: options.excludeCredentials.map(descriptor) }
      : {}),
    ...(options.authenticatorSelection
      ? { authenticatorSelection: options.authenticatorSelection }
      : {}),
    ...(options.attestation ? { attestation: options.attestation } : {}),
  };
}

/** Convierte las opciones de inicio de sesión del servidor a lo que espera `navigator.credentials.get`. */
export function requestOptionsFromJson(
  json: PasskeyRequestOptionsJson,
): PublicKeyCredentialRequestOptions {
  const options = json.publicKey;
  return {
    challenge: base64UrlToBuffer(options.challenge),
    ...(options.timeout ? { timeout: options.timeout } : {}),
    ...(options.rpId ? { rpId: options.rpId } : {}),
    ...(options.allowCredentials
      ? { allowCredentials: options.allowCredentials.map(descriptor) }
      : {}),
    ...(options.userVerification ? { userVerification: options.userVerification } : {}),
  };
}

/** Serializa la respuesta de registro del navegador para enviarla al servidor. */
export function attestationToJson(credential: PublicKeyCredential): PasskeyAttestationJson {
  const response = credential.response as AuthenticatorAttestationResponse;
  const transports = typeof response.getTransports === 'function' ? response.getTransports() : [];
  return {
    id: credential.id,
    rawId: bufferToBase64Url(credential.rawId),
    type: 'public-key',
    ...(credential.authenticatorAttachment
      ? { authenticatorAttachment: credential.authenticatorAttachment }
      : {}),
    clientExtensionResults: {},
    response: {
      clientDataJSON: bufferToBase64Url(response.clientDataJSON),
      attestationObject: bufferToBase64Url(response.attestationObject),
      ...(transports.length ? { transports } : {}),
    },
  };
}

/** Serializa la respuesta de inicio de sesión del navegador para enviarla al servidor. */
export function assertionToJson(credential: PublicKeyCredential): PasskeyAssertionJson {
  const response = credential.response as AuthenticatorAssertionResponse;
  return {
    id: credential.id,
    rawId: bufferToBase64Url(credential.rawId),
    type: 'public-key',
    ...(credential.authenticatorAttachment
      ? { authenticatorAttachment: credential.authenticatorAttachment }
      : {}),
    clientExtensionResults: {},
    response: {
      clientDataJSON: bufferToBase64Url(response.clientDataJSON),
      authenticatorData: bufferToBase64Url(response.authenticatorData),
      signature: bufferToBase64Url(response.signature),
      ...(response.userHandle ? { userHandle: bufferToBase64Url(response.userHandle) } : {}),
    },
  };
}
