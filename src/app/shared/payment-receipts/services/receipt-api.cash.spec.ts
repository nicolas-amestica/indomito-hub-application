import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../../environments/environment';
import { ReceiptApi } from './receipt-api';

describe('ReceiptApi · efectivo', () => {
  let api: ReceiptApi;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(ReceiptApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('reenvía a varios correos y entrega los identificadores de entrega', () => {
    let result: unknown;
    api
      .resend({ accountId: 'a' }, 'r', { commandId: 'c', emails: ['x@x.cl', 'y@x.cl'] })
      .subscribe((value) => (result = value));
    const req = http.expectOne(`${environment.apiUrl}/pagos/cuentas/a/comprobantes/r/reenvios`);
    expect(req.request.body).toEqual({ commandId: 'c', emails: ['x@x.cl', 'y@x.cl'] });
    req.flush({ data: { status: 'QUEUED', deliveryId: 'd1', deliveryIds: ['d1', 'd2'] } });
    expect(result).toEqual({ status: 'QUEUED', deliveryId: 'd1', deliveryIds: ['d1', 'd2'] });
  });

  it('mantiene el reenvío con un solo correo', () => {
    api.resend({ accountId: 'a' }, 'r', { commandId: 'c', email: 'x@x.cl' }).subscribe();
    const req = http.expectOne(`${environment.apiUrl}/pagos/cuentas/a/comprobantes/r/reenvios`);
    expect(req.request.body).toEqual({ commandId: 'c', email: 'x@x.cl' });
    req.flush({ data: { status: 'QUEUED', deliveryId: 'd1' } });
  });

  it('anula un pago en efectivo mediante la operación de la cuenta', () => {
    const body = {
      commandId: 'c',
      version: 2,
      operation: 'VOID_CASH_PAYMENT' as const,
      reason: 'Error de digitación',
      receiptId: 'r',
    };
    api.voidCash('a', body).subscribe();
    const req = http.expectOne(`${environment.apiUrl}/pagos/cuentas/a/operaciones`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(body);
    req.flush({ data: { account: { version: 3 } } });
  });
});
