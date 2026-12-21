import { describe, expect, it } from 'vitest';
import { TAX_DOCUMENT_STATUS_PRESENTATION } from '../constants/tax-document-status.constant';
import type { TaxDocumentRequest } from '../interfaces/tax-document.interface';
import { filterTaxDocuments, taxDocumentOrigin } from './filter-tax-documents';

function doc(overrides: Partial<TaxDocumentRequest>): TaxDocumentRequest {
  return {
    schemaVersion: 1,
    requestId: 'request',
    sourceEventId: 'event',
    receiptId: '',
    accountId: 'account',
    tripId: 'trip',
    currency: 'CLP',
    grossAmount: 10000,
    effectiveDate: '2026-11-01',
    requestedAt: '2026-11-01T10:00:00Z',
    documentKind: 'BOLETA',
    documentSubtype: 'BOLETA_VENTA_ELECTRONICA',
    issuanceMode: 'MANUAL_SII',
    status: 'PENDING_MANUAL_ISSUE',
    ...overrides,
  };
}

const filters = { search: '', status: 'ALL' as const, from: null, to: null };

describe('origen Efectivo', () => {
  const cash = doc({ requestId: 'cash', receiptId: 'receipt-cash', paymentMethod: 'CASH' });
  const khipu = doc({ requestId: 'khipu', receiptId: 'receipt-khipu' });
  const manual = doc({ requestId: 'manual' });

  it('clasifica el efectivo antes que Khipu aunque tenga comprobante', () => {
    expect(taxDocumentOrigin(cash)).toBe('CASH');
    expect(taxDocumentOrigin(khipu)).toBe('KHIPU');
    expect(taxDocumentOrigin(manual)).toBe('MANUAL');
  });

  it('filtra por origen Efectivo sin afectar los otros orígenes', () => {
    const all = [cash, khipu, manual];
    expect(filterTaxDocuments(all, { ...filters, origin: 'CASH' })).toEqual([cash]);
    expect(filterTaxDocuments(all, { ...filters, origin: 'KHIPU' })).toEqual([khipu]);
    expect(filterTaxDocuments(all, { ...filters, origin: 'MANUAL' })).toEqual([manual]);
    expect(filterTaxDocuments(all, { ...filters, origin: 'ALL' })).toHaveLength(3);
  });

  it('presenta el estado CANCELLED como "Anulada"', () => {
    expect(TAX_DOCUMENT_STATUS_PRESENTATION['CANCELLED']).toEqual({
      label: 'Anulada',
      severity: 'secondary',
    });
    const cancelled = doc({ status: 'CANCELLED', paymentMethod: 'CASH' });
    expect(
      filterTaxDocuments([cancelled], { ...filters, origin: 'ALL', status: 'CANCELLED' }),
    ).toEqual([cancelled]);
  });
});
