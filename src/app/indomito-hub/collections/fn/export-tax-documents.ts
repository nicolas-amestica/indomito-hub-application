import type { SheetData } from 'write-excel-file/browser';
import type { TaxDocumentRequest } from '../interfaces/tax-document.interface';
import { taxDocumentIssueDate } from './tax-document-export-period';

type ExportValue = string | number | boolean;
type ExportRow = Record<string, ExportValue>;

const labels: Record<string, string> = {
  requestId: 'ID de solicitud',
  issueDate: 'Fecha de emisión',
  status: 'Estado',
  grossAmount: 'Monto bruto',
  currency: 'Moneda',
  requestedAt: 'Fecha de solicitud',
  effectiveDate: 'Fecha efectiva',
  customerRut: 'RUT receptor',
  deliveryEmail: 'Correo de entrega',
  'siiIssuance.folio': 'Folio SII',
  'siiIssuance.trackId': 'Track ID',
  'manualIssuance.folio': 'Folio manual',
  line: 'N.º de ítem',
  description: 'Descripción',
  quantity: 'Cantidad',
  unitPrice: 'Precio unitario',
  exempt: 'Exento',
  unit: 'Unidad',
};

// Las columnas adicionales de la API se conservan, incluidas las de auditoría.
function flatten(value: object, prefix = ''): ExportRow {
  const row: ExportRow = {};
  for (const [key, field] of Object.entries(value)) {
    const path = prefix + key;
    if (field == null) continue;
    if (Array.isArray(field)) row[path] = JSON.stringify(field);
    else if (typeof field === 'object') Object.assign(row, flatten(field, path + '.'));
    else row[path] = field;
  }
  return row;
}

function createSheet(sheet: string, rows: ExportRow[], firstColumns: string[]) {
  const keys = [...new Set([...firstColumns, ...rows.flatMap(Object.keys)])];
  const data: SheetData = [
    keys.map((key) => ({
      value: labels[key] ?? key,
      fontWeight: 'bold',
      color: '#000000',
      backgroundColor: '#FFFFFF',
    })),
    ...rows.map((row) => keys.map((key) => row[key] ?? null)),
  ];
  return {
    sheet,
    data,
    columns: keys.map((key) => ({ width: Math.max(24, (labels[key] ?? key).length + 4) })),
    stickyRowsCount: 1,
  };
}

export async function exportTaxDocuments(
  documents: TaxDocumentRequest[],
  fileSuffix: string,
): Promise<void> {
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  const documentsSheet = createSheet(
    'Boletas',
    documents.map(({ items: _items, ...document }) => ({
      issueDate: taxDocumentIssueDate(document),
      ...flatten(document),
    })),
    [
      'requestId',
      'siiIssuance.folio',
      'manualIssuance.folio',
      'issueDate',
      'status',
      'grossAmount',
      'currency',
    ],
  );
  const itemsSheet = createSheet(
    'Ítems',
    documents.flatMap((document) =>
      (document.items ?? []).map((item, index) => ({
        requestId: document.requestId,
        line: index + 1,
        ...flatten(item),
      })),
    ),
    ['requestId', 'line', 'description', 'quantity', 'unitPrice', 'exempt', 'unit'],
  );
  await writeXlsxFile([documentsSheet, itemsSheet]).toFile(`boletas-${fileSuffix}.xlsx`);
}
