import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonDirective } from 'primeng/button';
import { Checkbox } from 'primeng/checkbox';
import { Message } from 'primeng/message';
import { NotificationService } from '../../../../core/notifications/notification.service';
import { RECOVERY_CODES_FILE_NAME } from '../../constants/mfa.constants';
import { recoveryCodesText } from '../../fn/recovery-codes-text';

/**
 * Muestra los códigos de recuperación una única vez. No permite continuar hasta que el usuario
 * confirme que los guardó, porque el servidor no puede volver a mostrarlos.
 */
@Component({
  selector: 'app-recovery-codes',
  imports: [FormsModule, ButtonDirective, Checkbox, Message],
  templateUrl: './recovery-codes.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecoveryCodesComponent {
  readonly codes = input.required<readonly string[]>();
  readonly continueLabel = input('Continuar');
  readonly acknowledged = output<void>();

  protected readonly saved = signal(false);

  private readonly document = inject(DOCUMENT);
  private readonly notifications = inject(NotificationService);

  protected async copy(): Promise<void> {
    try {
      await this.document.defaultView?.navigator.clipboard.writeText(this.codes().join('\n'));
      this.notifications.success('Códigos copiados.');
    } catch {
      this.notifications.error('No fue posible copiar los códigos. Descárgalos como archivo.');
    }
  }

  protected download(): void {
    const view = this.document.defaultView;
    if (!view) return;
    const blob = new Blob([recoveryCodesText(this.codes(), new Date())], {
      type: 'text/plain;charset=utf-8',
    });
    const url = view.URL.createObjectURL(blob);
    const link = this.document.createElement('a');
    link.href = url;
    link.download = RECOVERY_CODES_FILE_NAME;
    link.click();
    view.URL.revokeObjectURL(url);
  }

  protected continue(): void {
    if (this.saved()) this.acknowledged.emit();
  }
}
