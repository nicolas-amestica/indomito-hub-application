import type { ContractPaymentMode } from '../interfaces/contract.interface';

/** Interpreta contratos históricos sin modalidad como pago individual. */
export function effectiveContractPaymentMode(
  paymentMode: ContractPaymentMode | null | undefined,
): ContractPaymentMode {
  return paymentMode ?? 'INDIVIDUAL';
}
