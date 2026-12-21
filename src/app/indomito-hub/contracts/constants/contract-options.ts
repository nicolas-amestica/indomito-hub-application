import type {
  ContractPassengerSex,
  ContractPaymentMode,
} from '../interfaces/contract.interface';

export const CONTRACT_MONTHS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
].map((label, index) => ({ label, value: String(index + 1).padStart(2, '0') }));

export const CONTRACT_SEX_OPTIONS: Array<{ label: string; value: ContractPassengerSex }> = [
  { label: 'Femenino', value: 'FEMALE' },
  { label: 'Masculino', value: 'MALE' },
];

export const CONTRACT_PAYMENT_MODE_OPTIONS: Array<{
  label: string;
  value: ContractPaymentMode;
}> = [
  { label: 'Pago individual por pasajero', value: 'INDIVIDUAL' },
  { label: 'Pago grupal del contrato', value: 'GROUP' },
  { label: 'Pago manual (efectivo)', value: 'MANUAL' },
];
