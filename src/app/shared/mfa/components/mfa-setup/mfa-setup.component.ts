import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  resource,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonDirective } from 'primeng/button';
import { InputOtp } from 'primeng/inputotp';
import { Message } from 'primeng/message';
import { ProgressSpinner } from 'primeng/progressspinner';
import { NotificationService } from '../../../../core/notifications/notification.service';
import { MFA_CODE_LENGTH } from '../../constants/mfa.constants';
import { OtpPasteDirective } from '../../directives/otp-paste.directive';
import { formatManualKey } from '../../fn/format-manual-key';
import { isCompleteCode } from '../../fn/is-complete-code';
import { QR_GENERATOR } from '../../fn/qr-generator';
import type { MfaSetupConfirmation } from '../../interfaces/mfa.interface';

let nextId = 0;

/**
 * Paso de activación del TOTP: muestra el QR y la clave manual, y recoge el primer código.
 * No llama a ninguna API: quien lo usa (login forzado o Configuración) decide qué hacer con el código.
 * Hereda el color de texto del contenedor para funcionar sobre la tarjeta oscura del login y sobre el diálogo.
 */
@Component({
  selector: 'app-mfa-setup',
  imports: [FormsModule, ButtonDirective, InputOtp, Message, OtpPasteDirective, ProgressSpinner],
  templateUrl: './mfa-setup.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MfaSetupComponent {
  readonly otpauthUri = input.required<string>();
  readonly secret = input.required<string>();
  /** Al cambiar de dispositivo se pide también un código vigente del anterior. */
  readonly requireCurrentCode = input(false);
  readonly submitting = input(false);
  readonly error = input('');
  readonly submitLabel = input('Confirmar y activar');
  readonly confirmed = output<MfaSetupConfirmation>();

  protected readonly codeLength = MFA_CODE_LENGTH;
  protected readonly code = signal('');
  protected readonly currentCode = signal('');
  protected readonly ids = {
    code: `mfa-setup-code-${nextId}`,
    current: `mfa-setup-current-${nextId++}`,
  };
  protected readonly manualKey = computed(() => formatManualKey(this.secret()));
  private readonly generateQr = inject(QR_GENERATOR);
  protected readonly qr = resource({
    params: () => this.otpauthUri(),
    loader: ({ params }) => this.generateQr(params),
  });
  protected readonly canSubmit = computed(
    () =>
      !this.submitting() &&
      isCompleteCode(this.code()) &&
      (!this.requireCurrentCode() || isCompleteCode(this.currentCode())),
  );

  private readonly document = inject(DOCUMENT);
  private readonly notifications = inject(NotificationService);

  protected submit(): void {
    if (!this.canSubmit()) return;
    this.confirmed.emit({
      code: this.code(),
      ...(this.requireCurrentCode() ? { currentCode: this.currentCode() } : {}),
    });
  }

  protected async copyKey(): Promise<void> {
    try {
      await this.document.defaultView?.navigator.clipboard.writeText(this.secret());
      this.notifications.success('Clave copiada.');
    } catch {
      this.notifications.error(
        'No fue posible copiar la clave. Selecciónala y cópiala manualmente.',
      );
    }
  }
}
