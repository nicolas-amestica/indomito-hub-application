import { computed, inject, Injectable, signal } from '@angular/core';
import { AuthService } from '../../../core/auth/auth.service';
import { mfaErrorMessage } from '../../../shared/mfa/fn/mfa-error-message';
import type {
  MfaSetupConfirmation,
  MfaSetupStart,
  MfaStatus,
} from '../../../shared/mfa/interfaces/mfa.interface';
import { AccountMfaService } from '../services/account-mfa.service';
import type { MfaView } from '../types/mfa-view.type';

/**
 * Estado de la sección "Seguridad". Se provee en el componente que la muestra, de modo que al cerrar
 * Configuración se descartan el secreto pendiente, los códigos de recuperación y los errores.
 */
@Injectable()
export class AccountMfaStore {
  private readonly api = inject(AccountMfaService);
  private readonly auth = inject(AuthService);

  readonly status = signal<MfaStatus | null>(null);
  readonly view = signal<MfaView>('overview');
  readonly setup = signal<MfaSetupStart | null>(null);
  readonly recoveryCodes = signal<readonly string[]>([]);
  readonly loading = signal(false);
  readonly submitting = signal(false);
  readonly loadError = signal('');
  readonly error = signal('');
  /** Verdadero cuando la activación en curso reemplaza un dispositivo ya activo. */
  readonly replacing = computed(() => this.status()?.enabled === true);

  async load(): Promise<void> {
    this.loading.set(true);
    this.loadError.set('');
    try {
      this.status.set(await this.api.getStatus());
    } catch (error) {
      this.loadError.set(
        mfaErrorMessage(error, 'No pudimos cargar tu configuración de seguridad.'),
      );
    } finally {
      this.loading.set(false);
    }
  }

  /** Inicia una activación o un cambio de dispositivo. */
  async beginSetup(): Promise<void> {
    await this.run(async () => {
      this.setup.set(await this.api.start());
      this.view.set('setup');
    });
  }

  async confirmSetup(confirmation: MfaSetupConfirmation): Promise<void> {
    await this.run(async () => {
      const activation = await this.api.confirm(confirmation);
      this.status.set(activation.status);
      this.setup.set(null);
      this.recoveryCodes.set(activation.recoveryCodes);
      this.view.set('recovery-codes');
      void this.auth.refreshPermissions();
    });
  }

  async regenerate(code: string): Promise<void> {
    await this.run(async () => {
      this.recoveryCodes.set(await this.api.regenerateRecoveryCodes(code));
      this.status.update((status) =>
        status ? { ...status, recoveryCodesRemaining: this.recoveryCodes().length } : status,
      );
      this.view.set('recovery-codes');
    });
  }

  async disable(password: string, code: string): Promise<void> {
    await this.run(async () => {
      this.status.set(await this.api.disable(password, code));
      this.view.set('overview');
      void this.auth.refreshPermissions();
    });
  }

  /** Abre una pantalla de la sección y limpia el error de la anterior. */
  open(view: MfaView): void {
    this.error.set('');
    this.view.set(view);
  }

  /** Vuelve al resumen y descarta cualquier secreto pendiente. */
  backToOverview(): void {
    this.error.set('');
    this.setup.set(null);
    this.recoveryCodes.set([]);
    this.view.set('overview');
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
