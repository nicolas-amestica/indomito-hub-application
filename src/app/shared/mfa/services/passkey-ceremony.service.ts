import { DOCUMENT } from '@angular/common';
import { inject, Injectable } from '@angular/core';
import {
  assertionToJson,
  attestationToJson,
  creationOptionsFromJson,
  requestOptionsFromJson,
} from '../fn/webauthn-codec';
import type {
  PasskeyAssertionJson,
  PasskeyAttestationJson,
  PasskeyCreationOptionsJson,
  PasskeyRequestOptionsJson,
} from '../interfaces/passkey.interface';

/** El usuario canceló o dejó expirar el aviso del dispositivo. No es un fallo del sistema. */
export class PasskeyCancelledError extends Error {
  constructor() {
    super('Passkey ceremony cancelled');
    this.name = 'PasskeyCancelledError';
  }
}

/** El navegador no permite usar llaves de acceso en este sitio o dispositivo. */
export class PasskeyUnsupportedError extends Error {
  constructor() {
    super('Passkeys are not supported');
    this.name = 'PasskeyUnsupportedError';
  }
}

/** La llave que se intentó registrar ya está registrada en el dispositivo. */
export class PasskeyAlreadyRegisteredError extends Error {
  constructor() {
    super('Passkey already registered');
    this.name = 'PasskeyAlreadyRegisteredError';
  }
}

/**
 * Envoltura de `navigator.credentials` para llaves de acceso. Vive en un servicio para que las pruebas
 * puedan sustituirlo: jsdom no implementa WebAuthn.
 */
@Injectable({ providedIn: 'root' })
export class PasskeyCeremonyService {
  private readonly document = inject(DOCUMENT);

  /** Verdadero si el navegador expone WebAuthn en un contexto seguro. */
  supported(): boolean {
    const view = this.document.defaultView;
    return (
      !!view &&
      view.isSecureContext &&
      typeof view.PublicKeyCredential === 'function' &&
      !!view.navigator.credentials
    );
  }

  async create(options: PasskeyCreationOptionsJson): Promise<PasskeyAttestationJson> {
    const credential = await this.run(() =>
      this.credentials().create({ publicKey: creationOptionsFromJson(options) }),
    );
    return attestationToJson(credential);
  }

  async get(options: PasskeyRequestOptionsJson): Promise<PasskeyAssertionJson> {
    const credential = await this.run(() =>
      this.credentials().get({ publicKey: requestOptionsFromJson(options) }),
    );
    return assertionToJson(credential);
  }

  private credentials(): CredentialsContainer {
    if (!this.supported()) throw new PasskeyUnsupportedError();
    return this.document.defaultView!.navigator.credentials;
  }

  private async run(action: () => Promise<Credential | null>): Promise<PublicKeyCredential> {
    try {
      const credential = await action();
      if (!credential || credential.type !== 'public-key') throw new PasskeyCancelledError();
      return credential as PublicKeyCredential;
    } catch (error) {
      if (error instanceof PasskeyCancelledError) throw error;
      const name = (error as { name?: string } | null)?.name;
      if (name === 'NotAllowedError' || name === 'AbortError') throw new PasskeyCancelledError();
      if (name === 'InvalidStateError') throw new PasskeyAlreadyRegisteredError();
      if (name === 'SecurityError' || name === 'NotSupportedError')
        throw new PasskeyUnsupportedError();
      throw error;
    }
  }
}
