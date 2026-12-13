import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ConfirmationService } from 'primeng/api';
import { AuthService } from '../../../../core/auth/auth.service';
import { DocumentPreviewService } from '../../../../shared/documents/services/document-preview.service';
import { environment } from '../../../../../environments/environment';
import { ContractTemplateEditorComponent } from './contract-template-editor.component';

const revision = {
  id: '01REVISION',
  templateId: 'service-contract',
  type: 'SERVICE_CONTRACT',
  paymentMode: 'INDIVIDUAL',
  status: 'DRAFT',
  version: 3,
  clauses: [{ id: 'clause-01', order: 1, title: 'Primera', content: 'Contenido' }],
  createdBy: 'user',
  createdAt: '2027-01-01T00:00:00Z',
};

describe('ContractTemplateEditorComponent', () => {
  let fixture: ComponentFixture<ContractTemplateEditorComponent>;
  let http: HttpTestingController;
  let allowances: ReturnType<typeof signal<string[]>>;
  const documentPreview = { open: vi.fn() };

  beforeEach(() => {
    allowances = signal(['c', 'r', 'u', 'd']);
    documentPreview.open.mockReset();
    TestBed.configureTestingModule({
      imports: [ContractTemplateEditorComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        ConfirmationService,
        { provide: DocumentPreviewService, useValue: documentPreview },
        {
          provide: AuthService,
          useValue: {
            canPerform: (_code: string, allowance: string) => allowances().includes(allowance),
          },
        },
      ],
    });
    fixture = TestBed.createComponent(ContractTemplateEditorComponent);
    fixture.componentRef.setInput('paymentMode', 'INDIVIDUAL');
    fixture.detectChanges();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http?.verify());

  function load(): void {
    http
      .expectOne((request) => request.url === `${environment.apiUrl}/plantillas-contrato`)
      .flush({ data: [revision] });
    http
      .expectOne(`${environment.apiUrl}/plantillas-contrato:variables`)
      .flush({ data: { version: 1, variables: [] } });
    fixture.detectChanges();
  }

  function button(label: string): HTMLButtonElement | undefined {
    return [...fixture.nativeElement.querySelectorAll('button')].find((item: HTMLButtonElement) =>
      item.textContent?.includes(label),
    );
  }

  it('maps create, read, update and delete actions to their allowances', () => {
    load();
    expect(button('Nuevo borrador')).toBeTruthy();
    expect(button('Vista previa PDF')).toBeTruthy();
    expect(button('Guardar borrador')).toBeTruthy();
    expect(button('Publicar')).toBeTruthy();
    expect(button('Eliminar borrador')).toBeTruthy();

    allowances.set(['r']);
    fixture.detectChanges();
    expect(button('Nuevo borrador')).toBeFalsy();
    expect(button('Vista previa PDF')).toBeFalsy();
    expect(button('Guardar borrador')).toBeFalsy();
    expect(button('Publicar')).toBeFalsy();
    expect(button('Eliminar borrador')).toBeFalsy();

    allowances.set(['c']);
    fixture.detectChanges();
    expect(button('Nuevo borrador')).toBeTruthy();
    expect(button('Vista previa PDF')).toBeTruthy();
    expect(button('Publicar')).toBeTruthy();
    expect(button('Guardar borrador')).toBeFalsy();

    allowances.set(['u']);
    fixture.detectChanges();
    expect(button('Publicar')).toBeFalsy();
    expect(button('Guardar borrador')).toBeTruthy();
  });

  it('does not execute preview without create allowance', () => {
    load();
    allowances.set(['r']);
    fixture.detectChanges();

    (fixture.componentInstance as unknown as { preview(): void }).preview();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('No tienes permiso para generar vistas previas');
    expect(documentPreview.open).not.toHaveBeenCalled();
  });

  it('sends the selected revision and explicit contract to preview, then opens the PDF', () => {
    load();
    const input = fixture.nativeElement.querySelector(
      '#preview-contract-INDIVIDUAL',
    ) as HTMLInputElement;
    input.value = '01CONTRACT';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    button('Vista previa PDF')?.click();
    fixture.detectChanges();

    const request = http.expectOne(
      `${environment.apiUrl}/plantillas-contrato/service-contract/revisiones/01REVISION/preview`,
    );
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ contractId: '01CONTRACT' });
    const pdf = new Blob(['pdf'], { type: 'application/pdf' });
    request.flush(pdf);
    fixture.detectChanges();

    expect(documentPreview.open).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Vista previa · Revisión 3',
        documents: [expect.objectContaining({ source: expect.any(Blob) })],
      }),
    );
  });

  it('shows validation and backend errors without opening the preview', () => {
    load();
    button('Vista previa PDF')?.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Ingresa el código de un contrato existente');
    expect(documentPreview.open).not.toHaveBeenCalled();

    const input = fixture.nativeElement.querySelector(
      '#preview-contract-INDIVIDUAL',
    ) as HTMLInputElement;
    input.value = 'UNKNOWN';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    button('Vista previa PDF')?.click();
    http
      .expectOne(
        `${environment.apiUrl}/plantillas-contrato/service-contract/revisiones/01REVISION/preview`,
      )
      .flush(new Blob(['Contrato no encontrado.'], { type: 'application/json' }), {
        status: 404,
        statusText: 'Not Found',
      });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('No se pudo completar la operación');
    expect(documentPreview.open).not.toHaveBeenCalled();
  });

  it('shows a clear concurrency message for HTTP 409', () => {
    load();
    button('Guardar borrador')?.click();
    fixture.detectChanges();
    const request = http.expectOne(`${environment.apiUrl}/plantillas-contrato/service-contract`);
    expect(request.request.body.headVersion).toBe(3);
    request.flush({ message: 'conflict' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Conflicto de concurrencia');
  });
  function loadEmpty(): void {
    http
      .expectOne((request) => request.url === `${environment.apiUrl}/plantillas-contrato`)
      .flush({ data: [] });
    http
      .expectOne(`${environment.apiUrl}/plantillas-contrato:variables`)
      .flush({ data: { version: 1, variables: [] } });
    fixture.detectChanges();
  }

  it('offers to load the current contract content when no template exists and reloads after migrating', () => {
    const emitted = vi.fn();
    fixture.componentInstance.migrated.subscribe(emitted);
    loadEmpty();

    button('Cargar contenido vigente del contrato')?.click();
    const migrate = http.expectOne(`${environment.apiUrl}/plantillas-contrato:migrar`);
    expect(migrate.request.method).toBe('POST');
    migrate.flush({ data: { created: ['INDIVIDUAL', 'GROUP'] } });
    fixture.detectChanges();

    expect(emitted).toHaveBeenCalledTimes(1);
    http
      .expectOne((request) => request.url === `${environment.apiUrl}/plantillas-contrato`)
      .flush({ data: [revision] });
    http
      .expectOne(`${environment.apiUrl}/plantillas-contrato:variables`)
      .flush({ data: { version: 1, variables: [] } });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Se cargó el contenido vigente');
  });

  it('hides the load action without create permission', () => {
    allowances.set(['r']);
    loadEmpty();
    expect(button('Cargar contenido vigente del contrato')).toBeUndefined();
  });
  it('shows the preamble, groups variables by category and sends the preamble when saving', () => {
    http
      .expectOne((request) => request.url === `${environment.apiUrl}/plantillas-contrato`)
      .flush({ data: [{ ...revision, preamble: 'En {{trip.city}}, {{operator.representatives}}.' }] });
    http.expectOne(`${environment.apiUrl}/plantillas-contrato:variables`).flush({
      data: {
        version: 2,
        variables: [
          { key: 'operator.representatives', description: 'Representantes del Operador', type: 'list', group: 'Operador' },
          { key: 'client.representatives', description: 'Representantes del cliente', type: 'list', group: 'Cliente' },
          { key: 'institution.name', description: 'Nombre de la institución', type: 'text', group: 'Institución' },
        ],
      },
    });
    fixture.detectChanges();

    const preamble = fixture.nativeElement.querySelector('#preamble-INDIVIDUAL') as HTMLTextAreaElement;
    expect(preamble.value).toBe('En {{trip.city}}, {{operator.representatives}}.');
    expect(fixture.componentInstance['variableOptions']().map((group) => group.label)).toEqual([
      'Operador',
      'Cliente',
      'Institución',
    ]);

    preamble.value = 'Comparecen {{client.representatives}} por {{institution.name}}.';
    preamble.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    button('Guardar borrador')?.click();

    const save = http.expectOne(`${environment.apiUrl}/plantillas-contrato/service-contract`);
    expect(save.request.method).toBe('PUT');
    expect(save.request.body.preamble).toBe('Comparecen {{client.representatives}} por {{institution.name}}.');
    save.flush({ data: { ...revision, version: 4 } });
    http
      .expectOne((request) => request.url === `${environment.apiUrl}/plantillas-contrato`)
      .flush({ data: [{ ...revision, version: 4 }] });
  });

  it('inserts a variable into the preamble at the cursor position', () => {
    load();
    const textarea = document.createElement('textarea');
    textarea.value = 'Representa a  fin';
    textarea.setSelectionRange(13, 13);
    fixture.componentInstance['preamble'].set(textarea.value);
    fixture.componentInstance['insertPreambleVariable']('client.representatives', textarea);
    expect(fixture.componentInstance['preamble']()).toBe('Representa a {{client.representatives}} fin');
  });
});
