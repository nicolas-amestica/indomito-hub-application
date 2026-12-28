import { ChangeDetectionStrategy, Component, model } from '@angular/core';
import { Dialog } from 'primeng/dialog';
import { MfaSettingsComponent } from '../mfa-settings/mfa-settings.component';
import { PasskeySettingsComponent } from '../passkey-settings/passkey-settings.component';

/**
 * Diálogo "Configuración" de la cuenta con sesión iniciada. Hoy contiene la sección de seguridad;
 * las próximas opciones de la cuenta se agregan como secciones nuevas dentro de este diálogo.
 */
@Component({
  selector: 'app-account-settings-dialog',
  imports: [Dialog, MfaSettingsComponent, PasskeySettingsComponent],
  templateUrl: './account-settings-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountSettingsDialogComponent {
  readonly visible = model(false);
}
