import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { CollectionTaxDocuments } from './collection-tax-documents';

describe('CollectionTaxDocuments', () => {
  let service: CollectionTaxDocuments;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CollectionTaxDocuments);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('consulta la cola por estado y registra sin enviar el monto desde el navegador', () => {
    service.list('PENDING', 'cursor').subscribe();
    const list = http.expectOne(
      `${environment.apiUrl}/pagos/documentos-tributarios/pendientes?status=PENDING&cursor=cursor`,
    );
    expect(list.request.method).toBe('GET');
    list.flush({ data: { items: [] } });

    const request = {
      commandId: 'command',
      folio: '123',
      issueDate: '2026-10-06',
      reason: 'Emisión revisada',
      pdfBase64: 'JVBERi0=',
    };
    service.recordManual('request/id', request).subscribe();
    const record = http.expectOne(
      `${environment.apiUrl}/pagos/documentos-tributarios/request%2Fid/emision-manual`,
    );
    expect(record.request.method).toBe('POST');
    expect(record.request.body).toEqual(request);
    expect(record.request.body.amount).toBeUndefined();
    record.flush({ data: { requestId: 'request/id' } });
  });

  it('recorre incluso páginas vacías con cursor y entrega todos los registros al terminar', () => {
    const url = `${environment.apiUrl}/pagos/documentos-tributarios/pendientes?status=ALL`;
    const next = vi.fn();
    service.listAll().subscribe(next);

    http.expectOne(url).flush({
      data: { items: [{ requestId: 'primera' }], nextCursor: 'cursor1' },
    });
    http.expectOne(`${url}&cursor=cursor1`).flush({
      data: { items: [], nextCursor: 'cursor2' },
    });
    expect(next).not.toHaveBeenCalled();
    http.expectOne(`${url}&cursor=cursor2`).flush({
      data: { items: [{ requestId: 'última' }] },
    });
    expect(next).toHaveBeenCalledExactlyOnceWith([
      { requestId: 'primera' },
      { requestId: 'última' },
    ]);
  });

  it('solicita la siguiente página de emitidas con el cursor entregado por la API', () => {
    const url = `${environment.apiUrl}/pagos/documentos-tributarios/pendientes`;
    const cursor = '2026-10-30T21:01:32.123Z#boleta';
    service.list('RECORDED').subscribe((page) => {
      expect(page.items).toHaveLength(1);
      service.list('RECORDED', page.nextCursor).subscribe((nextPage) => {
        expect(nextPage.items).toEqual([]);
        expect(nextPage.nextCursor).toBeUndefined();
      });
    });

    http.expectOne(`${url}?status=RECORDED`).flush({
      data: { items: [{ requestId: 'boleta' }], nextCursor: cursor },
    });
    const next = http.expectOne(
      (request) =>
        request.url === url &&
        request.params.get('status') === 'RECORDED' &&
        request.params.get('cursor') === cursor,
    );
    expect(next.request.urlWithParams).toContain('%23boleta');
    next.flush({ data: { items: [] } });
  });
});
