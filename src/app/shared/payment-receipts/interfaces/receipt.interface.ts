export interface ReceiptRecipient {
  deliveryId: string;
  email: string;
  status: string;
}
export interface ReceiptSummary {
  id: string;
  amount: number;
  effectiveDate: string;
  review: boolean;
  /** Verdadero cuando el pago en efectivo fue anulado. */
  voided?: boolean;
  voidedAt?: string;
  /** Solo presente en pagos en efectivo. */
  paymentMethod?: 'CASH';
  /** Entrega del comprobante por destinatario. Solo pagos en efectivo. */
  recipients?: ReceiptRecipient[];
}
export interface ReceiptPage {
  items: ReceiptSummary[];
  nextCursor?: string;
}
export interface ReceiptScope {
  accountId?: string;
  tripId?: string;
}
export interface ReceiptView {
  items: ReceiptSummary[];
  cursor: string;
  loaded: boolean;
  busy: boolean;
  error: string;
  url: string;
}
export interface ReceiptDeliveryRequest {
  commandId: string;
  email: string;
}
/** Reenvío a varios destinatarios (1..5). */
export interface ReceiptMultiDeliveryRequest {
  commandId: string;
  emails: string[];
}
/** Respuesta 202 del reenvío. */
export interface ReceiptDeliveryResult {
  status: string;
  deliveryId?: string;
  deliveryIds?: string[];
}
export interface ReceiptDeliveryView {
  receiptId: string;
  request: ReceiptDeliveryRequest | null;
  busy: boolean;
  queued: boolean;
  error: string;
}
/** Solicitud de anulación de un pago en efectivo. */
export interface ReceiptVoidRequest {
  commandId: string;
  version: number;
  operation: 'VOID_CASH_PAYMENT';
  reason: string;
  receiptId: string;
}
