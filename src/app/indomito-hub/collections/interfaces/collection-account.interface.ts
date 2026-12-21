export interface CollectionAccount {
  id: string;
  tripId: string;
  participantId: string;
  version: number;
  /** Modalidad contractual de la cuenta. `MANUAL` es pago exclusivamente en efectivo. */
  paymentMode?: 'INDIVIDUAL' | 'GROUP' | 'MANUAL';
  active: boolean;
  free: boolean;
  depositAgreed: number;
  depositReceived: number;
  openAttemptId?: string;
  reviewAttemptId?: string;
  reviewedUnapplied?: number;
  unappliedReceived: number;
  withdrawalRefundApproved: number;
  unappliedRefundApproved: number;
  refunded: number;
  installments: {
    id: string;
    dueDate: string;
    original: number;
    discount: number;
    cancelled: number;
    paid: number;
  }[];
}
export type AccountOperation =
  | 'MANUAL_INSTALLMENT'
  | 'RECORD_DEPOSIT'
  | 'DISCOUNT'
  | 'ALLOCATE_UNAPPLIED'
  | 'APPROVE_WITHDRAWAL_REFUND'
  | 'APPROVE_UNAPPLIED_REFUND'
  | 'CONFIRM_REFUND'
  | 'RESOLVE_REFUNDED_REVIEW'
  | 'RECORD_CASH_INSTALLMENT'
  | 'RECORD_CASH_DEPOSIT'
  | 'VOID_CASH_PAYMENT';
export interface AccountOperationRequest {
  commandId: string;
  version: number;
  operation: AccountOperation;
  reason: string;
  amount?: number;
  basisPoints?: number;
  installmentIds?: string[];
  reference?: string;
  effectiveDate?: string;
  email?: string;
  /** Correos del comprobante (1..5). Obligatorio en operaciones de efectivo. */
  emails?: string[];
  /** Comprobante del pago a anular (VOID_CASH_PAYMENT). */
  receiptId?: string;
}

/** Operaciones de registro de efectivo. */
export type CashRecordOperation = 'RECORD_CASH_INSTALLMENT' | 'RECORD_CASH_DEPOSIT';
/** Solicitud tipada para registrar un pago o abono en efectivo. */
export interface CashRecordRequest extends AccountOperationRequest {
  operation: CashRecordOperation;
  effectiveDate: string;
  emails: string[];
  amount: number;
}
