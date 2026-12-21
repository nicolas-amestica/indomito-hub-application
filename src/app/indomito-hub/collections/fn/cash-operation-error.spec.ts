import { HttpErrorResponse } from '@angular/common/http';
import { FormControl } from '@angular/forms';
import { describe, expect, it } from 'vitest';
import { cashOperationErrorMessage } from './cash-operation-error';
import { cashReferenceValidator } from './cash-reference';

const http = (status: number, message = '') =>
  new HttpErrorResponse({ status, error: { message } });

describe('cashOperationErrorMessage', () => {
  it('distingue los conflictos de anulación', () => {
    expect(
      cashOperationErrorMessage(http(409, 'la boleta asociada ya fue emitida'), 'void'),
    ).toContain('boleta');
    expect(cashOperationErrorMessage(http(409, 'el pago ya fue anulado'), 'void')).toContain(
      'ya fue anulado',
    );
  });

  it('pide recargar ante una cuenta modificada', () => {
    expect(cashOperationErrorMessage(http(409, 'conflicto'), 'record')).toContain('Recarga');
    expect(cashOperationErrorMessage(http(409, 'boleta'), 'record')).toContain('Recarga');
  });

  it('explica errores de validación y de red sin exponer el mensaje del servidor', () => {
    expect(cashOperationErrorMessage(http(400, 'detalle interno'), 'record')).not.toContain(
      'detalle interno',
    );
    expect(cashOperationErrorMessage(http(400), 'record')).toContain('rechazó');
    expect(cashOperationErrorMessage(http(0), 'record')).toContain('Reintenta');
    expect(cashOperationErrorMessage(new Error('x'), 'void')).toContain('Reintenta');
  });
});

describe('cashReferenceValidator', () => {
  it('acepta vacío y rechaza longitudes o espacios inválidos', () => {
    expect(cashReferenceValidator(new FormControl(''))).toBeNull();
    expect(cashReferenceValidator(new FormControl('A-12345'))).toBeNull();
    expect(cashReferenceValidator(new FormControl('abc'))).toEqual({ cashReference: true });
    expect(cashReferenceValidator(new FormControl(' abcde'))).toEqual({ cashReference: true });
    expect(cashReferenceValidator(new FormControl('a'.repeat(151)))).toEqual({
      cashReference: true,
    });
  });
});
