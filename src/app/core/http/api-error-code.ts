/**
 * Lee el `code` de una respuesta de error del backend.
 *
 * Los servicios de identidad responden `{ error: { code, message } }` y el resto del catálogo
 * `{ code, message }`; acepta ambas formas. Devuelve `undefined` si el error no es una respuesta HTTP
 * o no trae un código, para que el llamador use su mensaje de respaldo.
 */
export function apiErrorCode(error: unknown): string | undefined {
  const body = (error as { error?: unknown } | null)?.error;
  if (body === null || typeof body !== 'object') return undefined;
  const flat = (body as { code?: unknown }).code;
  if (typeof flat === 'string') return flat;
  const nested = (body as { error?: { code?: unknown } | null }).error?.code;
  return typeof nested === 'string' ? nested : undefined;
}
