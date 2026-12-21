import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../../../environments/environment';
import { DocumentPreviewService } from '../../../../shared/documents/services/document-preview.service';
import { ContractTemplateManagementPage } from './contract-template-management.page';

describe('ContractTemplateManagementPage · pago manual', () => {
  beforeEach(() => {
    globalThis.ResizeObserver = class {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    };
    TestBed.configureTestingModule({
      imports: [ContractTemplateManagementPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: DocumentPreviewService, useValue: { open: vi.fn() } },
      ],
    });
  });

  it('ofrece la pestaña "Contrato pago manual" y su descripción', () => {
    const fixture = TestBed.createComponent(ContractTemplateManagementPage);
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Contrato pago manual');
    expect(text).toContain('contratos individuales, grupales y de pago manual');
  });

  it('carga el editor MANUAL solo al abrir su pestaña', async () => {
    const fixture = TestBed.createComponent(ContractTemplateManagementPage);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http
      .match((r) => r.url.startsWith(`${environment.apiUrl}/plantillas-contrato`))
      .forEach((r) => r.flush({ data: [] }));
    expect(fixture.nativeElement.querySelectorAll('app-contract-template-editor')).toHaveLength(2);
    const tab = Array.from(fixture.nativeElement.querySelectorAll('[role="tab"]')).find((el) =>
      (el as HTMLElement).textContent?.includes('pago manual'),
    ) as HTMLElement;
    tab.click();
    await fixture.whenStable();
    fixture.detectChanges();
    const editors = Array.from(
      fixture.nativeElement.querySelectorAll('app-contract-template-editor'),
    ) as HTMLElement[];
    expect(editors.map((e) => e.getAttribute('paymentmode'))).toContain('MANUAL');
    http
      .match((r) => r.url.startsWith(`${environment.apiUrl}/plantillas-contrato`))
      .forEach((r) => r.flush({ data: [] }));
  });
});
