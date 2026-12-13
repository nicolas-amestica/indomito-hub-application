import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import type { ContractContent } from '../interfaces/contract.interface';
import { ContractsService } from './contracts.service';

describe('ContractsService template preview', () => {
  it('pins the saved draft revision in the PDF request', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(ContractsService);
    const http = TestBed.inject(HttpTestingController);
    const content = { paymentMode: undefined } as unknown as ContractContent;
    service
      .generatePdf(content, true, {
        templateId: 'service-contract',
        templateRevisionId: '01REVISION',
      })
      .subscribe();
    const request = http.expectOne(`${environment.apiUrl}/contratos:pdf`);
    expect(request.request.body).toEqual({
      content,
      preview: true,
      templateId: 'service-contract',
      templateRevisionId: '01REVISION',
    });
    request.flush(new Blob());
    http.verify();
  });
});
