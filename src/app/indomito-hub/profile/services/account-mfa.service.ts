import { HttpClient, HttpContext } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom, map, type Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { ApiEnvelope } from '../../../core/auth/auth.models';
import { SILENT_HTTP_ERRORS } from '../../../core/http/request-context';
import type {
  MfaActivation,
  MfaSetupConfirmation,
  MfaSetupStart,
  MfaStatus,
} from '../../../shared/mfa/interfaces/mfa.interface';

/**
 * Gestión del TOTP de la cuenta con sesión iniciada. Todos los endpoints operan sobre la cuenta
 * del token; ninguno recibe un identificador de usuario. Los errores se resuelven en pantalla,
 * por eso las solicitudes no disparan el toast global.
 */
@Injectable({ providedIn: 'root' })
export class AccountMfaService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/auth/cuenta/mfa`;
  private readonly context = () => new HttpContext().set(SILENT_HTTP_ERRORS, true);

  getStatus(): Promise<MfaStatus> {
    return this.send(this.http.get<ApiEnvelope<MfaStatus>>(this.base, { context: this.context() }));
  }

  /** Genera el secreto pendiente. El factor vigente no cambia hasta confirmarlo. */
  start(): Promise<MfaSetupStart> {
    return this.send(
      this.http.post<ApiEnvelope<MfaSetupStart>>(
        `${this.base}/inicio`,
        {},
        { context: this.context() },
      ),
    );
  }

  confirm(confirmation: MfaSetupConfirmation): Promise<MfaActivation> {
    return this.send(
      this.http.post<ApiEnvelope<MfaActivation>>(`${this.base}/confirmacion`, confirmation, {
        context: this.context(),
      }),
    );
  }

  regenerateRecoveryCodes(code: string): Promise<string[]> {
    return this.send(
      this.http.post<ApiEnvelope<{ recoveryCodes: string[] }>>(
        `${this.base}/codigos-recuperacion`,
        { code },
        { context: this.context() },
      ),
    ).then((data) => data.recoveryCodes);
  }

  disable(password: string, code: string): Promise<MfaStatus> {
    return this.send(
      this.http.post<ApiEnvelope<MfaStatus>>(
        `${this.base}/desactivacion`,
        { password, code },
        { context: this.context() },
      ),
    );
  }

  private send<T>(request: Observable<ApiEnvelope<T>>): Promise<T> {
    return firstValueFrom(request.pipe(map((response) => response.data)));
  }
}
