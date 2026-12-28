import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonDirective } from 'primeng/button';
import { InputOtp } from 'primeng/inputotp';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { ProgressSpinner } from 'primeng/progressspinner';
import { Tag } from 'primeng/tag';
import { MfaSetupComponent } from '../../../../shared/mfa/components/mfa-setup/mfa-setup.component';
import { RecoveryCodesComponent } from '../../../../shared/mfa/components/recovery-codes/recovery-codes.component';
import { MFA_CODE_LENGTH } from '../../../../shared/mfa/constants/mfa.constants';
import { OtpPasteDirective } from '../../../../shared/mfa/directives/otp-paste.directive';
import { isCompleteCode } from '../../../../shared/mfa/fn/is-complete-code';
import type { MfaSetupConfirmation } from '../../../../shared/mfa/interfaces/mfa.interface';
import { AccountMfaStore } from '../../stores/account-mfa.store';
import type { MfaView } from '../../types/mfa-view.type';

/** Umbral desde el cual se avisa que quedan pocos códigos de recuperación. */
const LOW_RECOVERY_CODES = 2;

/** Sección "Seguridad" de Configuración: activar, cambiar de dispositivo, regenerar códigos y desactivar el TOTP. */
@Component({
  selector: 'app-mfa-settings',
  imports: [
    DatePipe,
    FormsModule,
    ButtonDirective,
    InputOtp,
    InputText,
    Message,
    OtpPasteDirective,
    ProgressSpinner,
    Tag,
    MfaSetupComponent,
    RecoveryCodesComponent,
  ],
  providers: [AccountMfaStore],
  templateUrl: './mfa-settings.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MfaSettingsComponent implements OnInit {
  protected readonly store = inject(AccountMfaStore);
  protected readonly codeLength = MFA_CODE_LENGTH;
  protected readonly code = signal('');
  protected readonly password = signal('');
  protected readonly lowRecoveryCodes = computed(
    () => (this.store.status()?.recoveryCodesRemaining ?? 0) <= LOW_RECOVERY_CODES,
  );
  protected readonly canRegenerate = computed(
    () => !this.store.submitting() && isCompleteCode(this.code()),
  );
  protected readonly canDisable = computed(
    () => !this.store.submitting() && isCompleteCode(this.code()) && this.password().length > 0,
  );

  ngOnInit(): void {
    void this.store.load();
  }

  protected open(view: MfaView): void {
    this.code.set('');
    this.password.set('');
    this.store.open(view);
  }

  protected back(): void {
    this.code.set('');
    this.password.set('');
    this.store.backToOverview();
  }

  protected confirmSetup(confirmation: MfaSetupConfirmation): void {
    void this.store.confirmSetup(confirmation);
  }

  protected regenerate(): void {
    if (this.canRegenerate()) void this.store.regenerate(this.code());
  }

  protected disable(): void {
    if (this.canDisable()) void this.store.disable(this.password(), this.code());
  }
}
