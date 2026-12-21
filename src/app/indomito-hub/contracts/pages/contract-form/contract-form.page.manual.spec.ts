import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { NEVER, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DocumentPreviewService } from '../../../../shared/documents/services/document-preview.service';
import { FavoritesService } from '../../../programs/services/favorites.service';
import { ContractsService } from '../../services/contracts.service';
import { ContractFormPage } from './contract-form.page';

type FormInternals = {
  selectPaymentMode(mode: 'INDIVIDUAL' | 'GROUP' | 'MANUAL'): void;
  form: {
    controls: { paymentMode: { setValue(v: string): void } };
    patchValue(v: unknown): void;
    getRawValue(): { payments: { installments: Record<string, number> } };
  };
  isManualPayment(): boolean;
  isGroupPayment(): boolean;
  usesGroupSchedule(): boolean;
};

describe('ContractFormPage · modalidad MANUAL', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ContractFormPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        MessageService,
        { provide: DocumentPreviewService, useValue: { open: vi.fn() } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({}) } } },
        { provide: FavoritesService, useValue: { list: vi.fn().mockReturnValue(of([])) } },
        { provide: ContractsService, useValue: { getConfiguration: () => NEVER } },
      ],
    });
  });

  function mount() {
    const fixture = TestBed.createComponent(ContractFormPage);
    fixture.detectChanges();
    return fixture;
  }

  it('MANUAL reutiliza el bloque grupal sin marcarse como pago grupal', () => {
    const fixture = mount();
    const page = fixture.componentInstance as unknown as FormInternals;
    page.selectPaymentMode('MANUAL');
    expect(page.isManualPayment()).toBe(true);
    expect(page.isGroupPayment()).toBe(false);
    expect(page.usesGroupSchedule()).toBe(true);
    page.selectPaymentMode('GROUP');
    expect(page.isManualPayment()).toBe(false);
    expect(page.usesGroupSchedule()).toBe(true);
    page.selectPaymentMode('INDIVIDUAL');
    expect(page.usesGroupSchedule()).toBe(false);
  });

  it('MANUAL muestra la cuota individual equivalente informativa; INDIVIDUAL y GROUP no cambian', () => {
    const fixture = mount();
    const page = fixture.componentInstance as unknown as FormInternals;
    const text = () => fixture.nativeElement.textContent as string;

    page.selectPaymentMode('MANUAL');
    fixture.detectChanges();
    expect(text()).toContain('Cuota mensual individual equivalente (informativa)');
    expect(text()).toContain('Cuota grupal (calculada)');
    expect(text()).not.toContain('Cuota mensual por pasajero pagante (calculada)');
    expect(text()).toContain('no tiene portal ni código de acceso');

    page.selectPaymentMode('GROUP');
    fixture.detectChanges();
    expect(text()).not.toContain('Cuota mensual individual equivalente');
    expect(text()).not.toContain('Cuota mensual por pasajero pagante (calculada)');
    expect(text()).toContain('Cuota grupal (calculada)');

    page.selectPaymentMode('INDIVIDUAL');
    fixture.detectChanges();
    expect(text()).toContain('Cuota mensual por pasajero pagante (calculada)');
    expect(text()).not.toContain('Cuota mensual individual equivalente');
    expect(text()).toContain('Valor grupal (calculado)');
  });

  it('cambiar la modalidad en borrador conserva los datos ingresados', () => {
    const fixture = mount();
    const page = fixture.componentInstance as unknown as FormInternals;
    page.form.patchValue({ institution: { name: 'Colegio Ejemplo' } });
    page.selectPaymentMode('MANUAL');
    page.selectPaymentMode('INDIVIDUAL');
    expect(
      (page.form.getRawValue() as unknown as { institution: { name: string } }).institution.name,
    ).toBe('Colegio Ejemplo');
  });
});
