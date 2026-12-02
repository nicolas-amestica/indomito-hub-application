import type { TaxDocumentRequest } from '../interfaces/tax-document.interface';

const chileDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Santiago',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function taxExportToday(): string {
  return chileDate.format(new Date());
}

export function taxDocumentIssueDate(document: TaxDocumentRequest): string {
  if (document.manualIssuance) return document.manualIssuance.issueDate;
  return document.siiIssuance?.submittedAt ? document.effectiveDate : '';
}

export function taxDocumentExportPeriod(
  documents: TaxDocumentRequest[],
  period: 'month' | 'year' | 30 | 60 | 180,
  today = taxExportToday(),
): TaxDocumentRequest[] {
  if (typeof period !== 'number') {
    const prefix = today.slice(0, period === 'month' ? 7 : 4) + '-';
    return documents.filter((document) => taxDocumentIssueDate(document).startsWith(prefix));
  }

  const start = new Date(today + 'T00:00:00Z');
  start.setUTCDate(start.getUTCDate() - period + 1);
  const firstDay = start.toISOString().slice(0, 10);
  return documents.filter((document) => {
    const requestedAt = new Date(document.requestedAt);
    if (Number.isNaN(requestedAt.getTime())) return false;
    const day = chileDate.format(requestedAt);
    return day >= firstDay && day <= today;
  });
}
