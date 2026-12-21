import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ReceiptApi } from '../services/receipt-api';
import { PaymentReceipts } from './payment-receipts';

describe('PaymentReceipts · efectivo', () => {
  const api = { list: vi.fn(), download: vi.fn(), resend: vi.fn(), voidCash: vi.fn() };
  const cash = {
    id: 'cash-1',
    amount: 50000,
    effectiveDate: '2026-12-01',
    review: false,
    paymentMethod: 'CASH',
    recipients: [
      { deliveryId: 'd1', email: 'a@x.cl', status: 'SENT' },
      { deliveryId: 'd2', email: 'b@x.cl', status: 'DELIVERY_FAILED' },
    ],
  };
  const voided = { ...cash, id: 'cash-2', voided: true, voidedAt: '2026-12-02T15:00:00Z' };

  beforeEach(() => {
    vi.resetAllMocks();
    api.list.mockReturnValue(of({ items: [cash, voided] }));
    TestBed.configureTestingModule({
      imports: [PaymentReceipts],
      providers: [{ provide: ReceiptApi, useValue: api }],
    });
  });

  async function mount(allowVoid = true) {
    const fixture = TestBed.createComponent(PaymentReceipts);
    fixture.componentRef.setInput('accountId', 'account-1');
    fixture.componentRef.setInput('allowVoid', allowVoid);
    fixture.componentRef.setInput('accountVersion', 7);
    await fixture.whenStable();
    click(fixture.nativeElement, 'Consultar comprobantes');
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  function click(root: HTMLElement | Document, label: string, index = 0) {
    const buttons = Array.from(root.querySelectorAll('button')).filter((b) =>
      b.textContent?.trim().includes(label),
    );
    expect(buttons[index]).toBeDefined();
    buttons[index].click();
  }

  function typeInto(selector: string, value: string) {
    const field = document.querySelector(selector) as HTMLInputElement;
    field.value = value;
    field.dispatchEvent(new Event('input'));
  }

  function submit(selector: string) {
    document
      .querySelector(selector)!
      .closest('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  }

  it('muestra Efectivo, Anulado y el estado de entrega por destinatario', async () => {
    const root = (await mount()).nativeElement as HTMLElement;
    const text = root.textContent ?? '';
    expect(text).toContain('Efectivo');
    expect(text).toContain('Anulado');
    expect(text).toContain('Enviado');
    expect(text).toContain('Entrega fallida');
    expect(text).toContain('a@x.cl');
  });

  it('deshabilita reenviar y anular en comprobantes anulados', async () => {
    const root = (await mount()).nativeElement as HTMLElement;
    const reenviar = Array.from(root.querySelectorAll('button')).filter(
      (b) => b.textContent?.trim() === 'Reenviar',
    );
    const anular = Array.from(root.querySelectorAll('button')).filter(
      (b) => b.textContent?.trim() === 'Anular pago',
    );
    expect(reenviar.map((b) => b.disabled)).toEqual([false, true]);
    expect(anular.map((b) => b.disabled)).toEqual([false, true]);
  });

  it('no ofrece anular fuera de cuentas manuales', async () => {
    const root = (await mount(false)).nativeElement as HTMLElement;
    expect(root.textContent).not.toContain('Anular pago');
  });

  it('reenvía a varios correos, valida y confirma el resultado', async () => {
    api.resend.mockReturnValue(of({ status: 'QUEUED', deliveryIds: ['d1', 'd2'] }));
    const fixture = await mount();
    click(fixture.nativeElement, 'Reenviar');
    await fixture.whenStable();
    fixture.detectChanges();
    submit('#cash-resend-emails');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(api.resend).not.toHaveBeenCalled();
    expect(document.querySelector('#cash-resend-emails')?.getAttribute('aria-invalid')).toBe(
      'true',
    );
    expect(document.querySelector('#cash-resend-help')?.textContent).toContain(
      'al menos un correo',
    );
    typeInto('#cash-resend-emails', 'X@x.cl, y@x.cl');
    submit('#cash-resend-emails');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(api.resend).toHaveBeenCalledTimes(1);
    const [scope, id, request] = api.resend.mock.calls[0];
    expect(scope).toEqual({ accountId: 'account-1' });
    expect(id).toBe('cash-1');
    expect(request.emails).toEqual(['x@x.cl', 'y@x.cl']);
    expect(request.commandId).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
    expect(document.body.textContent).toContain('Reenvío solicitado a 2 destinatarios');
  });

  it('reintenta el reenvío con el mismo commandId tras un fallo', async () => {
    api.resend
      .mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 502 })))
      .mockReturnValueOnce(of({ status: 'QUEUED', deliveryIds: ['d1'] }));
    const fixture = await mount();
    click(fixture.nativeElement, 'Reenviar');
    fixture.detectChanges();
    typeInto('#cash-resend-emails', 'x@x.cl');
    submit('#cash-resend-emails');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(document.body.textContent).toContain('Reintenta la misma solicitud');
    submit('#cash-resend-emails');
    await fixture.whenStable();
    expect(api.resend.mock.calls[1][2]).toBe(api.resend.mock.calls[0][2]);
  });

  it('exige motivo, anula con la versión de la cuenta y avisa a la página', async () => {
    api.voidCash.mockReturnValue(of({ account: { version: 8 } }));
    const fixture = await mount();
    const voidedSpy = vi.fn();
    fixture.componentInstance.voided.subscribe(voidedSpy);
    click(fixture.nativeElement, 'Anular pago');
    fixture.detectChanges();
    submit('#cash-void-reason');
    await fixture.whenStable();
    expect(api.voidCash).not.toHaveBeenCalled();
    typeInto('#cash-void-reason', 'Error de digitación');
    submit('#cash-void-reason');
    await fixture.whenStable();
    expect(api.voidCash).toHaveBeenCalledTimes(1);
    expect(api.voidCash.mock.calls[0][0]).toBe('account-1');
    expect(api.voidCash.mock.calls[0][1]).toMatchObject({
      version: 7,
      operation: 'VOID_CASH_PAYMENT',
      reason: 'Error de digitación',
      receiptId: 'cash-1',
    });
    expect(voidedSpy).toHaveBeenCalledTimes(1);
  });

  it('explica que la boleta emitida impide anular', async () => {
    api.voidCash.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { message: 'No es posible anular: la boleta asociada ya fue emitida' },
          }),
      ),
    );
    const fixture = await mount();
    click(fixture.nativeElement, 'Anular pago');
    fixture.detectChanges();
    typeInto('#cash-void-reason', 'Error de digitación');
    submit('#cash-void-reason');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(document.body.textContent).toContain('la boleta de este pago ya fue emitida');
  });
});
