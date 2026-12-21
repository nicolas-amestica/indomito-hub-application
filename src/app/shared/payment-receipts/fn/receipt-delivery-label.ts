/** Presentación de un estado de entrega del comprobante. */
export interface DeliveryPresentation {
  label: string;
  severity: 'secondary' | 'info' | 'warn' | 'success' | 'danger';
}

const DELIVERY_STATES: Readonly<Record<string, DeliveryPresentation>> = {
  PENDING: { label: 'Pendiente', severity: 'info' },
  QUEUED: { label: 'En cola', severity: 'info' },
  SENT: { label: 'Enviado', severity: 'success' },
  DELIVERY_FAILED: { label: 'Entrega fallida', severity: 'danger' },
};

/** Traduce el estado técnico de entrega a una etiqueta y severidad legibles. */
export function deliveryPresentation(status: string | null | undefined): DeliveryPresentation {
  return (status && DELIVERY_STATES[status]) || { label: 'Sin información', severity: 'secondary' };
}
