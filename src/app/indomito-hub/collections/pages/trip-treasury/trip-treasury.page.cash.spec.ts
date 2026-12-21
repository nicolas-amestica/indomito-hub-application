import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { CollectionTreasury } from '../../services/collection-treasury';
import { TripTreasuryPage } from './trip-treasury.page';

async function render(period: Record<string, number>) {
  const api = {
    listSettlements: vi.fn().mockReturnValue(of({ items: [] })),
    getCash: vi.fn().mockReturnValue(
      of({
        period: { opening: 0, inflows: 0, outflows: 0, closing: 0, ...period },
        inTransit: 0,
        actualFees: 0,
        position: {
          receivable: 0,
          depositReceivable: 0,
          installmentReceivable: 0,
          appliedReceipts: 0,
          unappliedReceipts: 0,
          discounts: 0,
          cancelled: 0,
          refundPayable: 0,
          refunded: 0,
        },
        suppliers: { committedPending: 0, refundExpected: 0 },
        events: [],
      }),
    ),
    reconcile: vi.fn(),
  };
  TestBed.configureTestingModule({
    imports: [TripTreasuryPage],
    providers: [
      provideRouter([]),
      {
        provide: ActivatedRoute,
        useValue: {
          snapshot: {
            paramMap: convertToParamMap({ id: 'trip' }),
            queryParamMap: convertToParamMap({}),
          },
        },
      },
      { provide: CollectionTreasury, useValue: api },
    ],
  });
  const fixture = TestBed.createComponent(TripTreasuryPage);
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('TripTreasuryPage · efectivo', () => {
  it('muestra el efectivo separado del banco y el saldo final que lo incluye', async () => {
    const text =
      (await render({ cashInflows: 80000, cashOutflows: 20000, closing: 60000 })).textContent ?? '';
    expect(text).toContain('Efectivo recibido');
    expect(text).toContain('Reversas de efectivo (anulaciones)');
    expect(text).toMatch(/\$80[.,]000/);
    expect(text).toMatch(/\$60[.,]000/);
  });

  it('no cambia lo mostrado cuando el efectivo es cero o no viene', async () => {
    expect((await render({})).textContent).not.toContain('Efectivo recibido');
  });
});
