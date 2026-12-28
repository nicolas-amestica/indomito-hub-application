/** Contenido del archivo de texto con los códigos de recuperación. */
export function recoveryCodesText(codes: readonly string[], issuedAt: Date): string {
  return [
    'Indómito Hub - Códigos de recuperación',
    `Generados: ${issuedAt.toISOString().slice(0, 10)}`,
    '',
    'Cada código sirve una sola vez para iniciar sesión si no tienes tu app autenticadora.',
    'Guárdalos en un lugar seguro y no los compartas.',
    '',
    ...codes,
    '',
  ].join('\n');
}
