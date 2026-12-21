import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../../environments/environment';
import type { CashRecordRequest } from '../interfaces/collection-account.interface';
import { CollectionAccounts } from './collection-accounts';

describe('CollectionAccounts · efectivo', () => {
  let api: CollectionAccounts;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(CollectionAccounts);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('envía el registro de efectivo a la operación de la cuenta y devuelve la cuenta', () => {
    const request: CashRecordRequest = {
      commandId: '01HZX0000000000000000000AA',
      version: 3,
      operation: 'RECORD_CASH_INSTALLMENT',
      reason: 'Pago en oficina',
      amount: 0,
      effectiveDate: '2026-12-01',
      emails: ['a@x.cl'],
    };
    let result: unknown;
    api.recordCash('contrato 1', request).subscribe((account) => (result = account));
    const req = http.expectOne(`${environment.apiUrl}/pagos/cuentas/contrato%201/operaciones`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(request);
    expect(req.request.body.email).toBeUndefined();
    req.flush({ data: { account: { id: 'contrato 1', version: 4 } } });
    expect(result).toEqual({ id: 'contrato 1', version: 4 });
  });
});
