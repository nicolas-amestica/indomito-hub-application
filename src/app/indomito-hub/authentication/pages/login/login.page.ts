import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ButtonDirective } from 'primeng/button';
import { InputOtp } from 'primeng/inputotp';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { AuthService } from '../../../../core/auth/auth.service';
import type { LoginStep, MfaCompletion, MfaSetupChallenge } from '../../../../core/auth/auth.models';
import { apiErrorCode } from '../../../../core/http/api-error-code';
import { NotificationService } from '../../../../core/notifications/notification.service';
import { MFA_CODE_LENGTH } from '../../../../shared/mfa/constants/mfa.constants';
import { OtpPasteDirective } from '../../../../shared/mfa/directives/otp-paste.directive';
import { isCompleteCode } from '../../../../shared/mfa/fn/is-complete-code';
import { mfaErrorMessage } from '../../../../shared/mfa/fn/mfa-error-message';
import type { MfaSetupConfirmation } from '../../../../shared/mfa/interfaces/mfa.interface';
import { MfaSetupComponent } from '../../../../shared/mfa/components/mfa-setup/mfa-setup.component';
import { RecoveryCodesComponent } from '../../../../shared/mfa/components/recovery-codes/recovery-codes.component';
import { LOGIN_VIEW_COPY, type LoginView } from './login-view.constants';

@Component({
  selector: 'app-login',
  imports: [
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    ButtonDirective,
    InputOtp,
    InputText,
    Message,
    MfaSetupComponent,
    OtpPasteDirective,
    RecoveryCodesComponent,
  ],
  templateUrl: './login.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly notifications = inject(NotificationService);
  private readonly returnUrl =
    inject(ActivatedRoute).snapshot.queryParamMap.get('returnUrl') ?? undefined;
  private challenge: LoginStep | null = null;
  private completion: MfaCompletion | null = null;

  readonly loading = signal(false);
  readonly error = signal('');
  readonly view = signal<LoginView>('credentials');
  readonly copy = computed(() => LOGIN_VIEW_COPY[this.view()]);
  readonly codeLength = MFA_CODE_LENGTH;
  readonly code = signal('');
  readonly recoveryCode = signal('');
  readonly useRecoveryCode = signal(false);
  readonly setup = signal<MfaSetupChallenge | null>(null);
  readonly recoveryCodes = signal<readonly string[]>([]);
  readonly canVerify = computed(
    () =>
      !this.loading() &&
      (this.useRecoveryCode() ? this.recoveryCode().trim().length >= 12 : isCompleteCode(this.code())),
  );
  readonly form = new FormGroup({
    login: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(254)],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(8), Validators.maxLength(128)],
    }),
  });

  async submit() {
    if (this.form.invalid || this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    try {
      const step = await this.auth.login(
        this.form.controls.login.value,
        this.form.controls.password.value,
        this.returnUrl,
      );
      if (step) this.enterStep(step);
    } catch (error) {
      this.error.set(
        mfaErrorMessage(error, 'No pudimos iniciar sesión. Revisa tu RUT o correo y clave.'),
      );
    } finally {
      this.loading.set(false);
    }
  }

  async verify() {
    if (!this.canVerify()) return;
    await this.complete(
      this.useRecoveryCode()
        ? { recoveryCode: this.recoveryCode().trim() }
        : { code: this.code() },
    );
  }

  async confirmSetup(confirmation: MfaSetupConfirmation) {
    await this.complete({ code: confirmation.code });
  }

  async continueToApp() {
    const completion = this.completion;
    if (!completion) return;
    await this.finish(completion);
  }

  toggleRecoveryCode() {
    this.useRecoveryCode.update((value) => !value);
    this.code.set('');
    this.recoveryCode.set('');
    this.error.set('');
  }

  backToCredentials() {
    this.challenge = null;
    this.completion = null;
    this.setup.set(null);
    this.recoveryCodes.set([]);
    this.code.set('');
    this.recoveryCode.set('');
    this.useRecoveryCode.set(false);
    this.error.set('');
    this.form.controls.password.reset('');
    this.view.set('credentials');
  }

  private enterStep(step: LoginStep) {
    this.challenge = step;
    this.error.set('');
    if (step.step === 'mfa-setup') this.setup.set(step);
    this.view.set(step.step);
  }

  private async complete(credential: Parameters<AuthService['verifyMfa']>[1]) {
    const challenge = this.challenge;
    if (!challenge || this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    try {
      const completion = await this.auth.verifyMfa(challenge.challengeId, credential);
      if (completion.recoveryCodes?.length) {
        this.completion = completion;
        this.recoveryCodes.set(completion.recoveryCodes);
        this.view.set('recovery-codes');
      } else {
        await this.finish(completion);
      }
    } catch (error) {
      const message = mfaErrorMessage(error);
      if (apiErrorCode(error) === 'CHALLENGE_INVALID' || apiErrorCode(error) === 'TOO_MANY_ATTEMPTS') {
        this.backToCredentials();
      }
      this.error.set(message);
    } finally {
      this.loading.set(false);
    }
  }

  private async finish(completion: MfaCompletion) {
    if (completion.recoveryCodesRemaining !== undefined) {
      this.notifications.warn(
        `Entraste con un código de recuperación. Te quedan ${completion.recoveryCodesRemaining}. Genera nuevos desde Configuración.`,
      );
    }
    await this.auth.completeLogin(completion.session, this.returnUrl);
  }
}
