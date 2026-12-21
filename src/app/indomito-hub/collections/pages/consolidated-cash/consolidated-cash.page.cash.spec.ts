import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { CollectionTreasury } from '../../services/collection-treasury';
import { ConsolidatedCashPage } from './consolidated-cash.page';

async function render(extra: Record<string, unknown>) {
  const api = {
    getConsolidatedCash: vi.fn().mockReturnValue(
      of({
        from: '2026-10-01',
        to: '2026-10-05',
        inflows: 10000,
        outflows: 3000,
        net: 7000,
        actualFees: 100,
        trips: [
          { tripId: 'T1', inflows: 10000, outflows: 3000, net: 7000, actualFees: 100, ...extra },
        ],
        ...extra,
      }),
    ),
  };
  TestBed.configureTestingModule({
    imports: [ConsolidatedCashPage],
    providers: [provideRouter([]), { provide: CollectionTreasury, useValue: api }],
  });
  const fixture = TestBed.createComponent(ConsolidatedCashPage);
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('ConsolidatedCashPage · efectivo', () => {
  it('muestra la línea de efectivo separada del banco cuando existe', async () => {
    const root = await render({ cashInflows: 5000, cashOutflows: 1000, net: 11000 });
    const text = root.textContent ?? '';
    expect(text).toContain('Efectivo recibido');
    expect(text).toContain('Reversas de efectivo');
    expect(text).toMatch(/\$5[.,]000/);
    expect(root.querySelectorAll('th')).toHaveLength(7);
  });

  it('no cambia la vista cuando el efectivo es cero o no viene', async () => {
    const root = await render({ cashInflows: 0, cashOutflows: 0 });
    expect(root.textContent).not.toContain('Efectivo recibido');
    expect(root.querySelectorAll('th')).toHaveLength(6);
  });
});
