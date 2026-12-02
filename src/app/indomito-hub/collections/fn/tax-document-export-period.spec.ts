import type { TaxDocumentRequest } from '../interfaces/tax-document.interface';
import { taxDocumentExportPeriod } from './tax-document-export-period';

describe('Períodos de exportación de boletas', () => {
  const issued = {
    effectiveDate: '2026-12-01',
    requestedAt: '2026-11-03T03:00:00Z',
    siiIssuance: { folio: 20, submittedAt: '2026-12-01T12:00:00Z' },
  } as TaxDocumentRequest;
  const pending = {
    effectiveDate: '2026-12-01',
    requestedAt: '2026-11-03T02:59:59Z',
  } as TaxDocumentRequest;

  it('usa la fecha fiscal del SII o la de emisión manual para mes y año', () => {
    const manual = {
      ...issued,
      siiIssuance: undefined,
      manualIssuance: { issueDate: '2025-12-31' },
    } as TaxDocumentRequest;
    const documents = [issued, pending, manual];
    expect(taxDocumentExportPeriod(documents, 'month', '2026-12-02')).toEqual([issued]);
    expect(taxDocumentExportPeriod(documents, 'year', '2025-12-31')).toEqual([manual]);
  });

  it('incluye hoy dentro de los 30 días calendario en Chile', () => {
    const today = { ...pending, requestedAt: '2026-12-03T02:59:59Z' };
    const tomorrow = { ...pending, requestedAt: '2026-12-03T03:00:00Z' };
    expect(taxDocumentExportPeriod([issued, pending, today, tomorrow], 30, '2026-12-02')).toEqual([
      issued,
      today,
    ]);
    expect(taxDocumentExportPeriod([issued, pending, today], 60, '2026-12-02')).toEqual([
      issued,
      pending,
      today,
    ]);
  });
});
