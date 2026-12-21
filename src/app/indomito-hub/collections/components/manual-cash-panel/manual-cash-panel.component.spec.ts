import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import type { CollectionAccount } from '../../interfaces/collection-account.interface';
import { ManualCashPanelComponent } from './manual-cash-panel.component';

const account: CollectionAccount = {
  id: 'contract',
  tripId: 'contract',
  participantId: 'contract',
  version: 4,
  paymentMode: 'MANUAL',
  active: true,
  free: false,
  depositAgreed: 100000,
  depositReceived: 40000,
  unappliedReceived: 0,
  withdrawalRefundApproved: 0,
  unappliedRefundApproved: 0,
  refunded: 0,
  installments: [
    { id: '1', dueDate: '2027-01-05', original: 50000, discount: 0, cancelled: 0, paid: 50000 },
    { id: '2', dueDate: '2027-02-05', original: 50000, discount: 0, cancelled: 0, paid: 0 },
    { id: '3', dueDate: '2027-03-05', original: 50000, discount: 0, cancelled: 0, paid: 0 },
  ],
};

async function mount(overrides: Partial<CollectionAccount> = {}, pending: string | null = null) {
  TestBed.configureTestingModule({ imports: [ManualCashPanelComponent] });
  const fixture = TestBed.createComponent(ManualCashPanelComponent);
  fixture.componentRef.setInput('account', { ...account, ...overrides });
  fixture.componentRef.setInput('pendingOperation', pending);
  await fixture.whenStable();
  return fixture;
}

function type(root: HTMLElement, selector: string, value: string) {
  const field = root.querySelector(selector) as HTMLInputElement;
  field.value = value;
  field.dispatchEvent(new Event('input'));
}

function submit(root: HTMLElement, formIndex: number) {
  root
    .querySelectorAll('form')
    [formIndex].dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}

describe('ManualCashPanelComponent', () => {
  it('resume total, abono, saldo y próxima cuota', async () => {
    const root = (await mount()).nativeElement as HTMLElement;
    const text = root.textContent ?? '';
    expect(text).toContain('Cobranza manual (efectivo)');
    expect(text).toMatch(/\$250[.,]000/);
    expect(text).toMatch(/\$100[.,]000 \/ \$40[.,]000/);
    expect(text).toMatch(/\$160[.,]000/);
    expect(text).toContain('Cuota 2');
    expect(text).toContain('vence 2027-02-05');
    expect((root.querySelector('#cash-installment-amount') as HTMLInputElement).readOnly).toBe(
      true,
    );
    expect((root.querySelector('#cash-installment-amount') as HTMLInputElement).value).toMatch(
      /50[.,]000/,
    );
  });

  it('no emite y muestra errores accesibles con datos inválidos', async () => {
    const fixture = await mount();
    const spy = vi.fn();
    fixture.componentInstance.recordInstallment.subscribe(spy);
    const root = fixture.nativeElement as HTMLElement;
    submit(root, 0);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(spy).not.toHaveBeenCalled();
    const emails = root.querySelector('#cash-installment-emails') as HTMLInputElement;
    expect(emails.getAttribute('aria-invalid')).toBe('true');
    expect(emails.getAttribute('aria-describedby')).toBe('cash-installment-emails-help');
    expect(root.querySelector('#cash-installment-emails-help')?.textContent).toContain(
      'al menos un correo',
    );
    expect(root.querySelector('#cash-installment-reason-help')?.textContent).toContain(
      'al menos 5',
    );
  });

  it('emite el pago de la próxima cuota con correos normalizados y referencia opcional', async () => {
    const fixture = await mount();
    const spy = vi.fn();
    fixture.componentInstance.recordInstallment.subscribe(spy);
    const root = fixture.nativeElement as HTMLElement;
    type(root, '#cash-installment-reason', ' Pago en oficina ');
    type(root, '#cash-installment-emails', 'A@x.cl, b@x.cl');
    submit(root, 0);
    await fixture.whenStable();
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0][0]).toMatchObject({
      reference: '',
      reason: 'Pago en oficina',
      emails: ['a@x.cl', 'b@x.cl'],
    });
    expect(spy.mock.calls[0][0].effectiveDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('rechaza correos duplicados y más de cinco', async () => {
    const fixture = await mount();
    const spy = vi.fn();
    fixture.componentInstance.recordInstallment.subscribe(spy);
    const root = fixture.nativeElement as HTMLElement;
    type(root, '#cash-installment-reason', 'Pago en oficina');
    type(root, '#cash-installment-emails', 'a@x.cl, A@x.cl');
    submit(root, 0);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(spy).not.toHaveBeenCalled();
    expect(root.querySelector('#cash-installment-emails-help')?.textContent).toContain('repetidos');
    type(root, '#cash-installment-emails', '1@x.cl,2@x.cl,3@x.cl,4@x.cl,5@x.cl,6@x.cl');
    submit(root, 0);
    fixture.detectChanges();
    expect(root.querySelector('#cash-installment-emails-help')?.textContent).toContain('máximo 5');
  });

  it('ofrece el abono inicial solo si está pendiente y valida el tope', async () => {
    const fixture = await mount();
    const spy = vi.fn();
    fixture.componentInstance.recordDeposit.subscribe(spy);
    const root = fixture.nativeElement as HTMLElement;
    expect(root.textContent).toContain('Registrar abono inicial');
    type(root, '#cash-deposit-reason', 'Abono en oficina');
    type(root, '#cash-deposit-emails', 'a@x.cl');
    const form = fixture.componentInstance['depositForm'];
    form.controls['amount'].setValue(60001);
    submit(root, 1);
    await fixture.whenStable();
    expect(spy).not.toHaveBeenCalled();
    form.controls['amount'].setValue(60000);
    submit(root, 1);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0][0]).toMatchObject({ amount: 60000, emails: ['a@x.cl'] });
  });

  it('oculta el abono cuando ya fue recibido y las cuotas cuando no quedan', async () => {
    const fixture = await mount({
      depositReceived: 100000,
      installments: account.installments.map((q) => ({ ...q, paid: q.original })),
    });
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).not.toContain('Registrar abono inicial');
    expect(text).not.toContain('Registrar pago en efectivo');
    expect(text).toContain('No quedan cuotas pendientes');
  });

  it('bloquea la edición durante un reintento pendiente', async () => {
    const fixture = await mount({}, 'RECORD_CASH_INSTALLMENT');
    const root = fixture.nativeElement as HTMLElement;
    expect((root.querySelector('#cash-installment-reason') as HTMLTextAreaElement).disabled).toBe(
      true,
    );
    expect(root.textContent).toContain('Reintentar mismo registro');
    expect(root.textContent).toContain('Hay un registro sin confirmar');
  });
});
