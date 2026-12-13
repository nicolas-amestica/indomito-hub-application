import type { ContractPaymentMode } from './contract.interface';

export type ContractTemplateStatus = 'DRAFT' | 'APPROVED';

export interface ContractTemplateClause {
  id: string;
  order: number;
  title: string;
  content: string;
}

export interface ContractTemplateRevision {
  id: string;
  templateId: string;
  type: 'SERVICE_CONTRACT';
  paymentMode: ContractPaymentMode;
  status: ContractTemplateStatus;
  version: number;
  /** Comparecencia previa a las cláusulas. Vacía usa el texto generado por el sistema. */
  preamble?: string;
  clauses: ContractTemplateClause[];
  createdBy: string;
  createdAt: string;
  approvedBy?: string;
  approvedAt?: string;
}

export interface ContractTemplateVariable {
  key: string;
  description: string;
  type: string;
  group: string;
}

export interface ContractTemplateVariableCatalog {
  version: number;
  variables: ContractTemplateVariable[];
}

export interface ContractTemplateRevisionRequest {
  templateId: string;
  paymentMode: ContractPaymentMode;
  preamble?: string;
  clauses: ContractTemplateClause[];
  headVersion: number;
}

export interface ContractTemplatePreviewRequest {
  contractId: string;
}
