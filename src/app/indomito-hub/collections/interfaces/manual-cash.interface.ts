/** Datos comunes de un registro de efectivo emitidos por el panel de cobranza manual. */
export interface ManualCashPaymentDraft {
  /** Fecha efectiva (YYYY-MM-DD), no futura. */
  effectiveDate: string;
  /** N.º de recibo físico; vacío si no se informa. */
  reference: string;
  reason: string;
  /** Correos normalizados (1..5). */
  emails: string[];
}
/** Abono inicial en efectivo. */
export interface ManualCashDepositDraft extends ManualCashPaymentDraft {
  amount: number;
}
