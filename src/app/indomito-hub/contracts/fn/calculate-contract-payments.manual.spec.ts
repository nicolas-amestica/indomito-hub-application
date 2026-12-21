import { calculateContractPayments } from './calculate-contract-payments';
import { effectiveContractPaymentMode } from './contract-payment-mode';
import { CONTRACT_PAYMENT_MODE_OPTIONS } from '../constants/contract-options';

describe('pago manual (MANUAL)', () => {
  const input = {
    passengerCount: 11,
    freePassengers: 1,
    pricePerPerson: 500000,
    downPayment: 1000000,
    installmentQuantity: 4,
  };

  it('calcula como pago grupal exacto y entrega la cuota individual informativa', () => {
    const result = calculateContractPayments(input);
    expect(result.payingPassengers).toBe(10);
    expect(result.totalGroup).toBe(5000000);
    expect(result.groupBalance).toBe(4000000);
    expect(result.groupInstallmentValue).toBe(1000000);
    expect(result.individualInstallmentValue).toBe(100000);
  });

  it('redondea hacia arriba la cuota individual equivalente', () => {
    const result = calculateContractPayments({ ...input, downPayment: 0, installmentQuantity: 3 });
    expect(result.groupInstallmentValue).toBe(1666667);
    expect(result.individualInstallmentValue).toBe(166667);
  });

  it('no calcula cuota individual sin cuotas ni pagantes', () => {
    expect(
      calculateContractPayments({ ...input, installmentQuantity: 0 }).individualInstallmentValue,
    ).toBe(0);
  });

  it('ofrece la modalidad "Pago manual (efectivo)" sin alterar las existentes', () => {
    expect(CONTRACT_PAYMENT_MODE_OPTIONS).toEqual([
      { label: 'Pago individual por pasajero', value: 'INDIVIDUAL' },
      { label: 'Pago grupal del contrato', value: 'GROUP' },
      { label: 'Pago manual (efectivo)', value: 'MANUAL' },
    ]);
  });

  it('conserva la modalidad MANUAL del backend y mantiene el valor por defecto histórico', () => {
    expect(effectiveContractPaymentMode('MANUAL')).toBe('MANUAL');
    expect(effectiveContractPaymentMode(undefined)).toBe('INDIVIDUAL');
  });
});
