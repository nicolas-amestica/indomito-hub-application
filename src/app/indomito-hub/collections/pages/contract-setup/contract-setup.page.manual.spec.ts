import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import type { CollectionSetup } from '../../interfaces/collection-setup.interface';
import { CollectionApi } from '../../services/collection-api';
import { ContractSetupPage } from './contract-setup.page';

const base: CollectionSetup = {
  status: 'ACTIVE',
  freeParticipantIds: [],
  contractId: 'contract-1',
  contractVersion: 3,
  tripName: 'Gira de prueba',
  departureDate: '',
  freeCount: 0,
  pricePerPayer: 900000,
  depositAgreed: 100000,
  dueDates: ['2027-01-31'],
  daysBeforeDeparture: 15,
  policyVersion: 2,
  members: [{ id: 'a', name: 'Pasajero A', dni: '11111111-1' }],
};

async function mount(setup: CollectionSetup) {
  TestBed.configureTestingModule({
    imports: [ContractSetupPage],
    providers: [
      provideRouter([]),
      {
        provide: ActivatedRoute,
        useValue: { paramMap: of(convertToParamMap({ id: 'contract-1' })) },
      },
      { provide: CollectionApi, useValue: { getSetup: vi.fn().mockReturnValue(of(setup)) } },
    ],
  });
  const fixture = TestBed.createComponent(ContractSetupPage);
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('ContractSetupPage · pago manual', () => {
  it('ofrece "Ir a cobranza manual" hacia la cuenta del contrato una vez activa', async () => {
    const root = await mount({ ...base, paymentMode: 'MANUAL' });
    const link = Array.from(root.querySelectorAll('a')).find((a) =>
      a.textContent?.includes('Ir a cobranza manual'),
    );
    expect(link?.getAttribute('href')).toBe('/cobranza/cuentas/contract-1');
    expect(root.textContent).not.toContain('Ver cuenta');
    expect(root.textContent?.toLowerCase()).not.toContain('portal');
  });

  it('no cambia nada para contratos individuales ni grupales', async () => {
    for (const mode of ['INDIVIDUAL', 'GROUP', undefined] as const) {
      TestBed.resetTestingModule();
      const root = await mount({ ...base, paymentMode: mode });
      expect(root.textContent).not.toContain('Ir a cobranza manual');
      expect(root.textContent).toContain('Ver cuenta');
    }
  });
});
