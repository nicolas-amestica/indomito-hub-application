import { describe, expect, it } from 'vitest';
import { deliveryPresentation } from './receipt-delivery-label';

describe('deliveryPresentation', () => {
  it('traduce estados conocidos y degrada los desconocidos', () => {
    expect(deliveryPresentation('SENT')).toEqual({ label: 'Enviado', severity: 'success' });
    expect(deliveryPresentation('DELIVERY_FAILED').severity).toBe('danger');
    expect(deliveryPresentation('PENDING').label).toBe('Pendiente');
    expect(deliveryPresentation('OTRO').label).toBe('Sin información');
    expect(deliveryPresentation(undefined).label).toBe('Sin información');
  });
});
