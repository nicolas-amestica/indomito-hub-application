import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { ServiceContractTemplateApiService } from './service-contract-template-api.service';

describe('ServiceContractTemplateApiService', () => {
  let service: ServiceContractTemplateApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(ServiceContractTemplateApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sends headVersion for optimistic concurrency', () => {
    const request = {
      templateId: 'service-contract',
      paymentMode: 'GROUP' as const,
      headVersion: 7,
      clauses: [{ id: 'clause-01', order: 1, title: 'Primera', content: 'Texto\n\nPárrafo' }],
    };
    service.update(request).subscribe();
    const call = http.expectOne(`${environment.apiUrl}/plantillas-contrato/service-contract`);
    expect(call.request.method).toBe('PUT');
    expect(call.request.body).toEqual(request);
    call.flush({ data: { ...request, id: '01REVISION', type: 'SERVICE_CONTRACT', status: 'DRAFT', version: 8, createdBy: 'user', createdAt: '2027-01-01T00:00:00Z' } });
  });

  it('posts a contract-backed preview and requests a PDF blob', () => {
    service.preview('service-contract', '01REVISION', { contractId: '01CONTRACT' }).subscribe();
    const call = http.expectOne(
      `${environment.apiUrl}/plantillas-contrato/service-contract/revisiones/01REVISION/preview`,
    );
    expect(call.request.method).toBe('POST');
    expect(call.request.body).toEqual({ contractId: '01CONTRACT' });
    expect(call.request.responseType).toBe('blob');
    call.flush(new Blob(['pdf'], { type: 'application/pdf' }));
  });

  it('surfaces backend validation and conflict errors to subscribers', () => {
    service.list().subscribe({ error: (error) => expect(error.status).toBe(409) });
    http.expectOne((request) => request.url.endsWith('/plantillas-contrato')).flush(
      { message: 'La plantilla fue modificada por otro usuario.' },
      { status: 409, statusText: 'Conflict' },
    );
  });
});
