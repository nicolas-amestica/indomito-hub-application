import fc from 'fast-check';
import { readProgramSheet } from './excel-importer';

import { arbCalculationInput } from '../calculation/__arbitraries__';
import { calculateProgram } from '../calculation/calculation-engine';
import type { CalculationInput } from '../types/calculation.types';
import type { Program, SummaryRow } from '../interfaces/program.interface';
import {
  EXCEL_DETAIL_HEADERS,
  buildExcelFileName,
  buildExcelLayout,
  type ExcelCell,
  type ExcelRow,
} from './excel-layout';

const NUM_RUNS = 100;
const EXPORTED_AT = new Date('2027-04-12T15:30:00.000Z');

describe('buildExcelLayout', () => {
  it('genera un libro XLSX válido con el escritor real', async () => {
    const sample = fc.sample(arbCalculationInput(), 1)[0];
    const input = { ...sample, pricing: { ...sample.pricing, khipuRate: 0.69 } };
    const calculation = calculateProgram(input);
    const program = programFrom(input, calculation.rows, calculation.totals);
    const layout = buildExcelLayout(program, calculation.rows, EXPORTED_AT);
    const { default: writeXlsxFile } = await import('write-excel-file/node');
    const workbook = writeXlsxFile(layout.rows, {
      columns: layout.columns,
      sheet: layout.sheetName,
      showGridLines: false,
      stickyRowsCount: layout.stickyRowsCount,
    });

    const buffer = await workbook.toBuffer();

    expect(buffer.subarray(0, 2).toString()).toBe('PK');
    const { default: excel } = await import('exceljs');
    const reader = new excel.Workbook();
    await reader.xlsx.load(Uint8Array.from(buffer).buffer);
    const { plan, season, destination } = program.generals;
    const restored = readProgramSheet(reader.getWorksheet('Programa')!, {
      plans: [{ ...plan, order: 0 }],
      seasons: [{ ...season, order: 0 }],
      destinations: [{ ...destination, order: 0, budgetTemplateId: 'test' }],
    });
    expect(restored.generals).toMatchObject(program.generals);
    expect(restored.schedule).toEqual({
      totalDays: input.schedule.totalDays,
      totalNights: input.schedule.totalNights,
      totalPassengers: input.schedule.totalPassengers,
      freePassengers: input.schedule.freePassengers,
    });
    expect(restored.pricing.utilityRate).toBe(input.pricing.utilityRate);
    expect(restored.pricing.khipuRate).toBe(0.69);
    expect(restored.crews.map((row) => row.documentId)).toEqual(
      program.crews.map((row) => row.documentId),
    );
    expect(restored.services.map((row) => row.chargeType)).toEqual(
      program.services.map((row) => row.chargeType),
    );
  });

  it('Feature: program-form, Property 31: El Excel exporta el programa completo', () => {
    fc.assert(
      fc.property(arbCalculationInput(), (input) => {
        const calculation = calculateProgram(input);
        const program = programFrom(input, calculation.rows, calculation.totals);
        const layout = buildExcelLayout(program, calculation.rows, EXPORTED_AT);
        expectValidMergedCells(layout.rows);
        const detailHeaderIndex = layout.rows.findIndex(
          (row) => JSON.stringify(cellValues(row)) === JSON.stringify(EXCEL_DETAIL_HEADERS),
        );

        expect(detailHeaderIndex).toBeGreaterThanOrEqual(0);
        const exportedDetail = layout.rows.slice(
          detailHeaderIndex + 1,
          detailHeaderIndex + 1 + calculation.rows.length,
        );
        expect(exportedDetail.map(cellValues)).toEqual(
          calculation.rows.map((row) => [
            row.name,
            row.typeLabel,
            row.currency,
            row.effectiveRate,
            row.unitPrice,
            row.baseAmount,
            row.amountCLP,
          ]),
        );

        expect(metadataValue(layout.rows, 'Fecha de exportación')).toEqual(EXPORTED_AT);
        expect(metadataValue(layout.rows, 'Pasajeros')).toBe(input.schedule.totalPassengers);
        expect(metadataValue(layout.rows, 'Pasajeros liberados')).toBe(
          input.schedule.freePassengers,
        );
        expect(metadataValue(layout.rows, 'Tasa del día USD')).toBe(
          program.pricing.exchange.usdToClp,
        );
        expect(metadataValue(layout.rows, 'Tasa efectiva USD')).toBe(input.rates.USD);
        expect(metadataValue(layout.rows, 'Tasa del día BRL')).toBe(
          program.pricing.exchange.brlToClp,
        );
        expect(metadataValue(layout.rows, 'Tasa efectiva BRL')).toBe(input.rates.BRL);
        expect(metadataValue(layout.rows, 'Origen de las tasas')).toBe('Banco Central de Chile');

        expect(metadataValue(layout.rows, 'Subtotal CLP')).toBe(calculation.totals.subtotalCLP);
        expect(metadataValue(layout.rows, 'Subtotal USD')).toBe(calculation.totals.subtotalUSD);
        expect(metadataValue(layout.rows, 'Subtotal BRL')).toBe(calculation.totals.subtotalBRL);
        expect(metadataValue(layout.rows, 'Neto')).toBe(calculation.totals.netCLP);
        expect(metadataValue(layout.rows, 'IVA (19%)')).toBe(calculation.totals.vatCLP);
        expect(metadataValue(layout.rows, 'Retención tripulación (15.25%)')).toBe(
          calculation.totals.crewWithholdingCLP,
        );
        expect(metadataValue(layout.rows, 'Utilidad')).toBe(calculation.totals.utilityCLP);
        expect(metadataValue(layout.rows, 'Recargo')).toBe(calculation.totals.rechargeCLP);
        expect(metadataValue(layout.rows, 'Total programa')).toBe(calculation.totals.totalCLP);
        expect(metadataValue(layout.rows, 'Total por persona')).toBe(
          calculation.totals.totalPerPassengerCLP,
        );
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it('Feature: program-form, Property 32: El nombre del archivo es derivable y válido', () => {
    const safeName = fc
      .array(fc.constantFrom(...' ABCDEFGHIJKLMNÑOPQRSTUVWXYZabcdefghijklmnñopqrstuvwxyzáéíóú'), {
        minLength: 1,
        maxLength: 80,
      })
      .map((characters) => characters.join(''))
      .filter((name) => name.trim().length > 0);

    fc.assert(
      fc.property(safeName, (name) => {
        expect(buildExcelFileName(name)).toBe(
          `${name.trim().toLocaleLowerCase('es-CL').replace(/\s+/gu, '_')}.xlsx`,
        );
      }),
      { numRuns: NUM_RUNS },
    );

    fc.assert(
      fc.property(fc.string({ maxLength: 180 }), (name) => {
        const fileName = buildExcelFileName(name);

        expect(fileName).toBe(buildExcelFileName(name));
        expect(fileName).toBe(fileName.toLocaleLowerCase('es-CL'));
        expect(fileName).toMatch(/\.xlsx$/u);
        expect(fileName).not.toMatch(/[<>:"/\\|?*\u0000-\u001f\s]/u);
        expect(fileName.length).toBeLessThanOrEqual(105);
      }),
      { numRuns: NUM_RUNS },
    );
  });
});

function programFrom(
  input: CalculationInput,
  rows: readonly SummaryRow[],
  totals: Program['totals'],
): Program {
  return {
    generals: {
      name: 'Gira Brasil 2027',
      description: 'Programa generado para el test de propiedad',
      plan: { id: 'plan-1', display: 'Gira de estudio' },
      season: { id: '2027', display: '2027' },
      destination: { id: 'brx', display: 'Brasil' },
      departureCity: 'Santiago',
    },
    schedule: {
      ...input.schedule,
      payingPassengers: Math.max(1, input.schedule.totalPassengers - input.schedule.freePassengers),
    },
    pricing: {
      ...input.pricing,
      exchange: {
        date: '2027-04-12',
        usdToClp: input.rates.USD - input.pricing.usdIncreaseCLP,
        brlToClp: input.rates.BRL - input.pricing.brlIncreaseCLP,
        isFallback: false,
        source: 'banco-central',
      },
    },
    crews: input.crews.map((crew, index) => ({
      ...crew,
      baseAmount: rows[index].baseAmount,
      amountCLP: rows[index].amountCLP,
    })),
    services: input.services.map((service, index) => ({
      ...service,
      baseAmount: rows[input.crews.length + index].baseAmount,
      amountCLP: rows[input.crews.length + index].amountCLP,
    })),
    totals,
  };
}

function cellValues(row: ExcelRow): Array<ExcelCell['value'] | null> {
  return row.map((cell) => cell?.value ?? null);
}

function metadataValue(rows: readonly ExcelRow[], label: string): ExcelCell['value'] {
  const row = rows.find((candidate) => candidate[0]?.value === label);
  return row?.slice(1).find((cell) => cell != null)?.value;
}

function expectValidMergedCells(rows: readonly ExcelRow[]): void {
  for (const row of rows) {
    row.forEach((cell, index) => {
      const span = cell?.columnSpan ?? 1;

      for (let offset = 1; offset < span; offset += 1) {
        expect(row[index + offset]).toBeNull();
      }
    });
  }
}
