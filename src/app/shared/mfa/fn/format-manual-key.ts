/** Agrupa la clave base32 de a cuatro caracteres para leerla y escribirla sin errores. */
export function formatManualKey(secret: string): string {
  return secret.replace(/\s+/gu, '').replace(/(.{4})(?=.)/gu, '$1 ');
}
