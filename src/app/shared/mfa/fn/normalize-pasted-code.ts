/**
 * Extrae el código numérico de un texto pegado: ignora espacios (incluido el espacio duro), guiones y
 * cualquier otro separador. Devuelve `null` si no quedan exactamente `length` dígitos, porque un código
 * parcial o con dígitos de más es ambiguo y es mejor no completar el campo a completarlo mal.
 */
export function normalizePastedCode(
  text: string | null | undefined,
  length: number,
): string | null {
  const digits = (text ?? '').replace(/[^0-9]/gu, '');
  return digits.length === length ? digits : null;
}
