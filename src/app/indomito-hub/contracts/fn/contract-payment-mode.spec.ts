import { effectiveContractPaymentMode } from './contract-payment-mode';

describe('effectiveContractPaymentMode', () => {
  it('interpreta la ausencia de modalidad como pago individual', () => {
    expect(effectiveContractPaymentMode(undefined)).toBe('INDIVIDUAL');
    expect(effectiveContractPaymentMode(null)).toBe('INDIVIDUAL');
  });

  it('conserva las modalidades explícitas del backend', () => {
    expect(effectiveContractPaymentMode('INDIVIDUAL')).toBe('INDIVIDUAL');
    expect(effectiveContractPaymentMode('GROUP')).toBe('GROUP');
  });
});
