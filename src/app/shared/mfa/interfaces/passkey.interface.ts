/** Opciones de registro tal como las entrega el servidor: identificadores en base64url. */
export interface PasskeyCreationOptionsJson {
  publicKey: {
    rp: PublicKeyCredentialRpEntity;
    user: { id: string; name: string; displayName: string };
    challenge: string;
    pubKeyCredParams: PublicKeyCredentialParameters[];
    timeout?: number;
    excludeCredentials?: PasskeyDescriptorJson[];
    authenticatorSelection?: AuthenticatorSelectionCriteria;
    attestation?: AttestationConveyancePreference;
  };
}

/** Opciones de inicio de sesión tal como las entrega el servidor. */
export interface PasskeyRequestOptionsJson {
  publicKey: {
    challenge: string;
    timeout?: number;
    rpId?: string;
    allowCredentials?: PasskeyDescriptorJson[];
    userVerification?: UserVerificationRequirement;
  };
}

export interface PasskeyDescriptorJson {
  type: PublicKeyCredentialType;
  id: string;
  transports?: AuthenticatorTransport[];
}

/** Respuesta de registro lista para enviar al servidor. */
export interface PasskeyAttestationJson {
  id: string;
  rawId: string;
  type: 'public-key';
  authenticatorAttachment?: string;
  clientExtensionResults: Record<string, unknown>;
  response: { clientDataJSON: string; attestationObject: string; transports?: string[] };
}

/** Respuesta de inicio de sesión lista para enviar al servidor. */
export interface PasskeyAssertionJson {
  id: string;
  rawId: string;
  type: 'public-key';
  authenticatorAttachment?: string;
  clientExtensionResults: Record<string, unknown>;
  response: {
    clientDataJSON: string;
    authenticatorData: string;
    signature: string;
    userHandle?: string;
  };
}

/** Una llave de acceso registrada en la cuenta. */
export interface Passkey {
  id: string;
  name: string;
  createdAt: string;
  lastUsedAt?: string;
}
