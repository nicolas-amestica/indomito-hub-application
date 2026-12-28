import { HttpClient, HttpContext } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom, map, type Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { ApiEnvelope } from '../../../core/auth/auth.models';
import { SILENT_HTTP_ERRORS } from '../../../core/http/request-context';
import type {
  Passkey,
  PasskeyAttestationJson,
  PasskeyCreationOptionsJson,
} from '../../../shared/mfa/interfaces/passkey.interface';

/** Inicio de un registro: el identificador del desafío y las opciones que consume el navegador. */
export interface PasskeyRegistrationStart {
  registrationId: string;
  options: PasskeyCreationOptionsJson;
}

/**
 * Gestión de las llaves de acceso de la cuenta con sesión iniciada. Todos los endpoints operan sobre la
 * cuenta del token. Los errores se resuelven en pantalla, por eso no disparan el toast global.
 */
@Injectable({ providedIn: 'root' })
export class AccountPasskeyService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/auth/cuenta/passkeys`;
  private readonly context = () => new HttpContext().set(SILENT_HTTP_ERRORS, true);

  list(): Promise<Passkey[]> {
    return this.passkeys(
      this.http.get<ApiEnvelope<{ passkeys: Passkey[] }>>(this.base, { context: this.context() }),
    );
  }

  /** Pide la clave actual: agregar una llave es una acción sensible. */
  startRegistration(password: string): Promise<PasskeyRegistrationStart> {
    return firstValueFrom(
      this.http
        .post<ApiEnvelope<PasskeyRegistrationStart>>(
          `${this.base}/registro/inicio`,
          { password },
          { context: this.context() },
        )
        .pipe(map((response) => response.data)),
    );
  }

  finishRegistration(
    registrationId: string,
    name: string,
    credential: PasskeyAttestationJson,
  ): Promise<Passkey[]> {
    return this.passkeys(
      this.http.post<ApiEnvelope<{ passkeys: Passkey[] }>>(
        `${this.base}/registro/fin`,
        { registrationId, name, credential },
        { context: this.context() },
      ),
    );
  }

  remove(id: string, password: string): Promise<Passkey[]> {
    return this.passkeys(
      this.http.post<ApiEnvelope<{ passkeys: Passkey[] }>>(
        `${this.base}/eliminacion`,
        { id, password },
        { context: this.context() },
      ),
    );
  }

  private passkeys(request: Observable<ApiEnvelope<{ passkeys: Passkey[] }>>): Promise<Passkey[]> {
    return firstValueFrom(request.pipe(map((response) => response.data.passkeys)));
  }
}
