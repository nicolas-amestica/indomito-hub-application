import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../../../environments/environment';
import { DocumentPreviewService } from '../../../../shared/documents/services/document-preview.service';
import { ContractTemplateManagementPage } from './contract-template-management.page';

describe('ContractTemplateManagementPage', () => {
  beforeEach(() => {
    globalThis.ResizeObserver = class {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    };
  });

  it('keeps independent editors for individual and group modes', () => {
    TestBed.configureTestingModule({
      imports: [ContractTemplateManagementPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: DocumentPreviewService, useValue: { open: vi.fn() } },
      ],
    });
    const fixture = TestBed.createComponent(ContractTemplateManagementPage);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    const lists = http.match((request) => request.url === `${environment.apiUrl}/plantillas-contrato`);
    expect(lists).toHaveLength(2);
    lists.forEach((request) => request.flush({ data: [] }));
    const catalogs = http.match(`${environment.apiUrl}/plantillas-contrato:variables`);
    expect(catalogs).toHaveLength(2);
    catalogs.forEach((request) => request.flush({ data: { version: 1, variables: [] } }));
    fixture.detectChanges();
    const editors = fixture.nativeElement.querySelectorAll('app-contract-template-editor');
    expect(editors).toHaveLength(2);
    expect(editors[0].getAttribute('paymentmode')).toBe('INDIVIDUAL');
    expect(editors[1].getAttribute('paymentmode')).toBe('GROUP');
  });
});
