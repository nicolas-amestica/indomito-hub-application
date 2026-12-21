import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ReceiptApi } from '../../../../shared/payment-receipts/services/receipt-api';
import type { CollectionAccount } from '../../interfaces/collection-account.interface';
import { CollectionAccounts } from '../../services/collection-accounts';
import { CollectionTreasury } from '../../services/collection-treasury';
import { AccountOperationsPage } from './account-operations.page';

describe('AccountOperationsPage · cuenta MANUAL', () => {
  const api = { get: vi.fn(), apply: vi.fn(), attempts: vi.fn(), recordCash: vi.fn() };
  const account: CollectionAccount = {
    id: 'contract',
    tripId: 'contract',
    participantId: 'contract',
    version: 2,
    paymentMode: 'MANUAL',
    active: true,
    free: false,
    depositAgreed: 10000,
    depositReceived: 0,
    unappliedReceived: 0,
    withdrawalRefundApproved: 0,
    unappliedRefundApproved: 0,
    refunded: 0,
    installments: [
      { id: '0001', dueDate: '2027-01-05', original: 20000, discount: 0, cancelled: 0, paid: 0 },
    ],
  };
  const draft = {
    effectiveDate: '2026-12-01',
    reference: '',
    reason: 'Pago en oficina',
    emails: ['a@x.cl'],
  };

  beforeEach(() => {
    vi.resetAllMocks();
    api.get.mockReturnValue(of(account));
    TestBed.configureTestingModule({
      imports: [AccountOperationsPage],
      providers: [
        { provide: ReceiptApi, useValue: {} },
        provideRouter([]),
        { provide: CollectionAccounts, useValue: api },
        { provide: CollectionTreasury, useValue: {} },
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ id: 'contract' })),
            snapshot: { queryParamMap: convertToParamMap({}) },
          },
        },
      ],
    });
  });

  type PageInternals = {
    recordCashInstallment(d: typeof draft): void;
    recordCashDeposit(d: typeof draft & { amount: number }): void;
  };

  it('muestra el panel de cobranza manual y oculta lo bancario', async () => {
    const fixture = TestBed.createComponent(AccountOperationsPage);
    await fixture.whenStable();
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Cobranza manual (efectivo)');
    expect(text).not.toContain('Intentos de pago Khipu');
    expect(text).not.toContain('Registrar pago manual de la siguiente cuota');
    expect(text).not.toContain('Registrar abono individual recibido');
    expect(fixture.componentInstance['form'].controls.operation.value).toBe('DISCOUNT');
  });

  it('registra la cuota con amount 0, sin email y con commandId nuevo', async () => {
    api.recordCash.mockReturnValue(of({ ...account, version: 3 }));
    const fixture = TestBed.createComponent(AccountOperationsPage);
    await fixture.whenStable();
    (fixture.componentInstance as unknown as PageInternals).recordCashInstallment(draft);
    await fixture.whenStable();
    expect(api.recordCash).toHaveBeenCalledTimes(1);
    const [id, request] = api.recordCash.mock.calls[0];
    expect(id).toBe('contract');
    expect(request).toMatchObject({
      version: 2,
      operation: 'RECORD_CASH_INSTALLMENT',
      amount: 0,
      effectiveDate: '2026-12-01',
      emails: ['a@x.cl'],
      reason: 'Pago en oficina',
    });
    expect(request.reference).toBeUndefined();
    expect(request.email).toBeUndefined();
    expect(request.commandId).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
    expect(fixture.nativeElement.textContent).toContain('Pago registrado');
  });

  it('reutiliza el commandId al reintentar un envío sin confirmar', async () => {
    api.recordCash
      .mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 0 })))
      .mockReturnValueOnce(of({ ...account, version: 3 }));
    const fixture = TestBed.createComponent(AccountOperationsPage);
    await fixture.whenStable();
    const page = fixture.componentInstance as unknown as PageInternals;
    page.recordCashInstallment(draft);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Reintenta la misma operación');
    page.recordCashInstallment(draft);
    await fixture.whenStable();
    expect(api.recordCash.mock.calls[1][1]).toBe(api.recordCash.mock.calls[0][1]);
  });

  it('descarta el intento y pide recargar ante un conflicto 409', async () => {
    api.recordCash
      .mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 409, error: {} })))
      .mockReturnValueOnce(of({ ...account, version: 4 }));
    const fixture = TestBed.createComponent(AccountOperationsPage);
    await fixture.whenStable();
    const page = fixture.componentInstance as unknown as PageInternals;
    page.recordCashInstallment(draft);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Recarga la página');
    page.recordCashInstallment(draft);
    await fixture.whenStable();
    expect(api.recordCash.mock.calls[1][1].commandId).not.toBe(
      api.recordCash.mock.calls[0][1].commandId,
    );
  });

  it('envía el abono inicial con monto y operación propia', async () => {
    api.recordCash.mockReturnValue(of({ ...account, depositReceived: 4000, version: 3 }));
    const fixture = TestBed.createComponent(AccountOperationsPage);
    await fixture.whenStable();
    (fixture.componentInstance as unknown as PageInternals).recordCashDeposit({
      ...draft,
      reference: 'REC-0001',
      amount: 4000,
    });
    expect(api.recordCash.mock.calls[0][1]).toMatchObject({
      operation: 'RECORD_CASH_DEPOSIT',
      amount: 4000,
      reference: 'REC-0001',
    });
  });

  it('no muestra el panel manual en cuentas no manuales', async () => {
    api.get.mockReturnValue(of({ ...account, paymentMode: 'GROUP' }));
    const fixture = TestBed.createComponent(AccountOperationsPage);
    await fixture.whenStable();
    const text = fixture.nativeElement.textContent as string;
    expect(text).not.toContain('Cobranza manual (efectivo)');
    expect(text).toContain('Intentos de pago Khipu');
    expect(text).toContain('Registrar pago manual de la siguiente cuota');
  });
});
