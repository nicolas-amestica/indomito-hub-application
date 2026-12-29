import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import {
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ButtonDirective } from 'primeng/button';
import { InputOtp } from 'primeng/inputotp';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { AuthService } from '../../../../core/auth/auth.service';
import type {
  LoginStep,
  MfaCompletion,
  MfaCredential,
  MfaMethod,
  MfaSetupChallenge,
} from '../../../../core/auth/auth.models';
import { apiErrorCode } from '../../../../core/http/api-error-code';
import { NotificationService } from '../../../../core/notifications/notification.service';
import { MFA_CODE_LENGTH } from '../../../../shared/mfa/constants/mfa.constants';
import { OtpPasteDirective } from '../../../../shared/mfa/directives/otp-paste.directive';
import { isCompleteCode } from '../../../../shared/mfa/fn/is-complete-code';
import { mfaErrorMessage } from '../../../../shared/mfa/fn/mfa-error-message';
import type { MfaSetupConfirmation } from '../../../../shared/mfa/interfaces/mfa.interface';
import { PasskeyCeremonyService } from '../../../../shared/mfa/services/passkey-ceremony.service';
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
  private readonly ceremony = inject(PasskeyCeremonyService);
  private readonly returnUrl =
    inject(ActivatedRoute).snapshot.queryParamMap.get('returnUrl') ?? undefined;
  private challenge: LoginStep | null = null;
  private completion: MfaCompletion | null = null;

  readonly passkeySupported = computed(() => this.ceremony.supported());
  readonly loading = signal(false);
  readonly error = signal('');
  readonly view = signal<LoginView>('credentials');
  readonly copy = computed(() => LOGIN_VIEW_COPY[this.view()]);
  readonly codeLength = MFA_CODE_LENGTH;
  readonly code = signal('');
  readonly recoveryCode = signal('');
  readonly useRecoveryCode = signal(false);
  readonly setup = signal<MfaSetupChallenge | null>(null);
  /** Métodos de segundo factor que la cuenta puede usar en este inicio de sesión. */
  readonly methods = signal<readonly MfaMethod[]>(['totp']);
  readonly canUsePasskey = computed(
    () => this.methods().includes('passkey') && this.ceremony.supported(),
  );
  /** La cuenta tiene llave pero este navegador no puede usarla. */
  readonly passkeyUnavailable = computed(
    () => this.methods().includes('passkey') && !this.ceremony.supported(),
  );
  readonly canUseTotp = computed(() => this.methods().includes('totp'));
  readonly recoveryCodes = signal<readonly string[]>([]);
  readonly canVerify = computed(
    () =>
      !this.loading() &&
      (this.useRecoveryCode()
        ? this.recoveryCode().trim().length >= 12
        : isCompleteCode(this.code())),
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

  async signInWithPasskey() {
    await this.run(async () => {
      const { challengeId, options } = await this.auth.startPasswordless();
      const passkey = await this.ceremony.get(options);
      await this.finish(await this.auth.verifyMfa(challengeId, { passkey }));
    });
  }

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
    await this.run(() =>
      this.finishWith(
        this.useRecoveryCode()
          ? { recoveryCode: this.recoveryCode().trim() }
          : { code: this.code() },
      ),
    );
  }

  /** Firma el desafío con una llave de acceso: el navegador pide huella, rostro o PIN. */
  async usePasskey() {
    await this.run(async () => {
      const challenge = this.challenge;
      if (!challenge) return;
      const options = await this.auth.passkeyOptions(challenge.challengeId);
      const passkey = await this.ceremony.get(options);
      await this.finishWith({ passkey });
    });
  }

  async confirmSetup(confirmation: MfaSetupConfirmation) {
    await this.run(() => this.finishWith({ code: confirmation.code }));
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
    this.methods.set(['totp']);
    this.error.set('');
    this.form.controls.password.reset('');
    this.view.set('credentials');
  }

  private enterStep(step: LoginStep) {
    this.challenge = step;
    this.error.set('');
    if (step.step === 'mfa-setup') this.setup.set(step);
    if (step.step === 'mfa') this.methods.set(step.methods?.length ? step.methods : ['totp']);
    this.view.set(step.step);
  }

  /** Envuelve una acción de verificación: bloquea doble envío y traduce los errores a mensajes. */
  private async run(task: () => Promise<void>) {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    try {
      await task();
    } catch (error) {
      const code = apiErrorCode(error);
      const message = mfaErrorMessage(error);
      if (code === 'CHALLENGE_INVALID' || code === 'TOO_MANY_ATTEMPTS') this.backToCredentials();
      this.error.set(message);
    } finally {
      this.loading.set(false);
    }
  }

  private async finishWith(credential: MfaCredential) {
    const challenge = this.challenge;
    if (!challenge) return;
    const completion = await this.auth.verifyMfa(challenge.challengeId, credential);
    if (completion.recoveryCodes?.length) {
      this.completion = completion;
      this.recoveryCodes.set(completion.recoveryCodes);
      this.view.set('recovery-codes');
    } else {
      await this.finish(completion);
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
