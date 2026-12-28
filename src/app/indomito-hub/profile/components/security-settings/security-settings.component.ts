import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MfaSettingsComponent } from '../mfa-settings/mfa-settings.component';
import { PasskeySettingsComponent } from '../passkey-settings/passkey-settings.component';

/** Contenido de la pestaña "Seguridad": los segundos factores de la cuenta, ambos opcionales e independientes. */
@Component({
  selector: 'app-security-settings',
  imports: [MfaSettingsComponent, PasskeySettingsComponent],
  template: `
    <div class="grid grid-cols-[minmax(0,1fr)] gap-6">
      <app-mfa-settings />
      <hr class="border-line/75 dark:border-line/55" />
      <app-passkey-settings />
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SecuritySettingsComponent {}
