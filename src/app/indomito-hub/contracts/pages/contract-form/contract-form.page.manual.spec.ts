import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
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
        {
          provide: FavoritesService,
          useValue: { list: vi.fn().mockReturnValue(of([])), get: vi.fn(() => NEVER) },
        },
        { provide: ContractsService, useValue: { getConfiguration: () => NEVER } },
      ],
    });
  });

  function mount() {
    const fixture = TestBed.createComponent(ContractFormPage);
    fixture.detectChanges();
    return fixture;
  }

  it('lista cotizaciones compartidas y consulta cada detalle con su propietario', () => {
    const page = mount().componentInstance;
    const api = TestBed.inject(FavoritesService);
    expect(api.list).toHaveBeenCalledWith('cotizacion', true);
    page['programs'].set([{ id: 'shared', sharedOwnerId: 'owner' }, { id: 'own' }] as ReturnType<
      (typeof page)['programs']
    >);
    page['selectProgram']('shared');
    expect(api.get).toHaveBeenCalledWith('shared', 'owner');
    page['selectProgram']('own');
    expect(api.get).toHaveBeenCalledWith('own', undefined);
  });

  it('conserva los controles y el orden de servicios en el contenido del contrato', () => {
    const fixture = mount();
    const page = fixture.componentInstance;
    page['addService']();
    page['addService']();
    const services = page['services'];
    services.setValue(['Bus', 'Hotel', 'Cena'].map((description) => ({ description })));
    const dinner = services.at(2);
    dinner.markAsTouched();
    fixture.detectChanges();
    const list = fixture.debugElement.query(By.css('p-table:has([pReorderableRowHandle])'));
    expect(list.componentInstance.value).not.toBe(services.controls);
    list.triggerEventHandler('onRowReorder', { dragIndex: 2, dropIndex: 0 });
    fixture.detectChanges();
    expect(list.queryAll(By.css('input')).map((input) => input.nativeElement.value)).toEqual([
      'Cena',
      'Bus',
      'Hotel',
    ]);
    expect(services.at(0)).toBe(dinner);
    expect(services.at(0).touched).toBe(true);
    expect(services.dirty).toBe(true);
    const descriptions = () =>
      page['form'].getRawValue().plan.servicesIncluded.map((s) => s['description']);
    expect(descriptions()).toEqual(['Cena', 'Bus', 'Hotel']);
    list.triggerEventHandler('onRowReorder', { dragIndex: 0, dropIndex: 1 });
    expect(descriptions()).toEqual(['Bus', 'Cena', 'Hotel']);
  });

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
