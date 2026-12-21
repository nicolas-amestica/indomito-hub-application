import { HttpErrorResponse } from '@angular/common/http';

/** Tipo de operación de efectivo para elegir el mensaje de error. */
export type CashOperationKind = 'record' | 'void';

/**
 * Traduce un error HTTP de una operación de efectivo a un mensaje comprensible.
 * El texto del backend solo se usa para distinguir el motivo del conflicto; nunca se muestra.
 */
export function cashOperationErrorMessage(error: unknown, kind: CashOperationKind): string {
  if (!(error instanceof HttpErrorResponse)) {
    return 'No se confirmó el resultado. Reintenta la misma operación: se conserva su referencia y no se duplicará el pago.';
  }
  const body = error.error as { message?: unknown } | null;
  const detail = typeof body?.message === 'string' ? body.message.toLowerCase() : '';
  if (error.status === 409) {
    if (kind === 'void' && detail.includes('boleta')) {
      return 'No se puede anular: la boleta de este pago ya fue emitida o registrada.';
    }
    if (kind === 'void' && detail.includes('anulado')) return 'Este pago ya fue anulado.';
    return 'La cuenta fue modificada desde que la abriste. Recarga la página para ver los datos vigentes y vuelve a intentar.';
  }
  if (error.status === 400) {
    return 'El servidor rechazó los datos. Revisa fecha, monto, correos y motivo, e inténtalo nuevamente.';
  }
  return 'No se confirmó el resultado. Reintenta la misma operación: se conserva su referencia y no se duplicará el pago.';
}
