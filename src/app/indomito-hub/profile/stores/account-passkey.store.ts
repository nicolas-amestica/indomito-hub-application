import { computed, inject, Injectable, signal } from '@angular/core';
import { AuthService } from '../../../core/auth/auth.service';
import { mfaErrorMessage } from '../../../shared/mfa/fn/mfa-error-message';
import type { Passkey } from '../../../shared/mfa/interfaces/passkey.interface';
import { PasskeyCeremonyService } from '../../../shared/mfa/services/passkey-ceremony.service';
import { AccountPasskeyService } from '../services/account-passkey.service';
import type { PasskeyView } from '../types/passkey-view.type';

/**
 * Estado de la sección "Llaves de acceso". Se provee en el componente que la muestra, de modo que al cerrar
 * Configuración se descartan los errores y cualquier operación a medias.
 */
@Injectable()
export class AccountPasskeyStore {
  private readonly api = inject(AccountPasskeyService);
  private readonly ceremony = inject(PasskeyCeremonyService);
  private readonly auth = inject(AuthService);

  readonly passkeys = signal<readonly Passkey[]>([]);
  readonly view = signal<PasskeyView>('list');
  readonly target = signal<Passkey | null>(null);
  readonly loading = signal(false);
  readonly submitting = signal(false);
  readonly loadError = signal('');
  readonly error = signal('');
  readonly supported = computed(() => this.ceremony.supported());

  async load(): Promise<void> {
    this.loading.set(true);
    this.loadError.set('');
    try {
      this.passkeys.set(await this.api.list());
    } catch (error) {
      this.loadError.set(mfaErrorMessage(error, 'No pudimos cargar tus llaves de acceso.'));
    } finally {
      this.loading.set(false);
    }
  }

  /**
   * Registra una llave nueva: confirma la clave, pide al dispositivo que la cree y la guarda en el servidor.
   * Si el usuario cancela el aviso del dispositivo no se guarda nada.
   */
  async register(name: string, password: string): Promise<void> {
    await this.run(async () => {
      const start = await this.api.startRegistration(password);
      const credential = await this.ceremony.create(start.options);
      this.passkeys.set(await this.api.finishRegistration(start.registrationId, name, credential));
      this.view.set('list');
      void this.auth.refreshPermissions();
    });
  }

  async remove(password: string): Promise<void> {
    const target = this.target();
    if (!target) return;
    await this.run(async () => {
      this.passkeys.set(await this.api.remove(target.id, password));
      this.target.set(null);
      this.view.set('list');
      void this.auth.refreshPermissions();
    });
  }

  openAdd(): void {
    this.error.set('');
    this.view.set('add');
  }

  openRemove(passkey: Passkey): void {
    this.error.set('');
    this.target.set(passkey);
    this.view.set('remove');
  }

  backToList(): void {
    this.error.set('');
    this.target.set(null);
    this.view.set('list');
  }

  private async run(action: () => Promise<void>): Promise<void> {
    if (this.submitting()) return;
    this.submitting.set(true);
    this.error.set('');
    try {
      await action();
    } catch (error) {
      this.error.set(mfaErrorMessage(error));
    } finally {
      this.submitting.set(false);
    }
  }
}
