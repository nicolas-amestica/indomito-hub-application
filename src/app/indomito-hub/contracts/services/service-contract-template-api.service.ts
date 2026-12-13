import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, type Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { ApiSuccessEnvelope } from '../../../core/http/api-response.interface';
import type { ContractPaymentMode } from '../interfaces/contract.interface';
import type {
  ContractTemplateRevision,
  ContractTemplateRevisionRequest,
  ContractTemplatePreviewRequest,
  ContractTemplateVariableCatalog,
} from '../interfaces/service-contract-template.interface';

@Injectable({ providedIn: 'root' })
export class ServiceContractTemplateApiService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = `${environment.apiUrl}/plantillas-contrato`;

  list(templateId = 'service-contract'): Observable<ContractTemplateRevision[]> {
    return this.http
      .get<ApiSuccessEnvelope<ContractTemplateRevision[]>>(this.endpoint, {
        params: new HttpParams().set('templateId', templateId),
      })
      .pipe(map(({ data }) => data));
  }

  variables(): Observable<ContractTemplateVariableCatalog> {
    return this.http
      .get<ApiSuccessEnvelope<ContractTemplateVariableCatalog>>(`${this.endpoint}:variables`)
      .pipe(map(({ data }) => data));
  }

  create(request: ContractTemplateRevisionRequest): Observable<ContractTemplateRevision> {
    return this.http
      .post<ApiSuccessEnvelope<ContractTemplateRevision>>(this.endpoint, request)
      .pipe(map(({ data }) => data));
  }

  update(request: ContractTemplateRevisionRequest): Observable<ContractTemplateRevision> {
    return this.http
      .put<ApiSuccessEnvelope<ContractTemplateRevision>>(
        `${this.endpoint}/${encodeURIComponent(request.templateId)}`,
        request,
      )
      .pipe(map(({ data }) => data));
  }

  approve(templateId: string, revisionId: string): Observable<ContractTemplateRevision> {
    return this.http
      .post<ApiSuccessEnvelope<ContractTemplateRevision>>(
        `${this.endpoint}/${encodeURIComponent(templateId)}/revisiones/${encodeURIComponent(revisionId)}/aprobar`,
        {},
      )
      .pipe(map(({ data }) => data));
  }

  preview(
    templateId: string,
    revisionId: string,
    request: ContractTemplatePreviewRequest,
  ): Observable<Blob> {
    return this.http.post(
      `${this.endpoint}/${encodeURIComponent(templateId)}/revisiones/${encodeURIComponent(revisionId)}/preview`,
      request,
      { responseType: 'blob' },
    );
  }

  /** Carga las plantillas iniciales desde el contenido vigente sin reemplazar las existentes. */
  migrate(): Observable<{ created: ContractPaymentMode[] }> {
    return this.http
      .post<ApiSuccessEnvelope<{ created: ContractPaymentMode[] }>>(`${this.endpoint}:migrar`, {})
      .pipe(map(({ data }) => data));
  }

  delete(templateId: string, revisionId: string): Observable<void> {
    return this.http.delete<void>(
      `${this.endpoint}/${encodeURIComponent(templateId)}/revisiones/${encodeURIComponent(revisionId)}`,
    );
  }
}
