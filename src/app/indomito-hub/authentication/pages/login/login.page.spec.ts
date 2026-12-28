import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import type { AuthSession, MfaCompletion } from '../../../../core/auth/auth.models';
import { AuthService } from '../../../../core/auth/auth.service';
import { QR_GENERATOR } from '../../../../shared/mfa/fn/qr-generator';
import { LoginPage } from './login.page';

const challengeId = 'c'.repeat(43);
const session = { token: 't', expiresIn: 3600, user: {}, permissions: [] } as unknown as AuthSession;
const apiError = (status: number, code: string) =>
  new HttpErrorResponse({ status, error: { error: { code, message: 'interno' } } });

describe('LoginPage', () => {
  let fixture: ComponentFixture<LoginPage>;
  let page: LoginPage;
  const auth = { login: vi.fn(), verifyMfa: vi.fn(), completeLogin: vi.fn() };
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  beforeEach(() => {
    auth.login.mockReset();
    auth.verifyMfa.mockReset();
    auth.completeLogin.mockReset().mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [
        provideRouter([]),
        MessageService,
        { provide: AuthService, useValue: auth },
        { provide: QR_GENERATOR, useValue: () => Promise.resolve('data:image/png;base64,QR') },
      ],
    });
    fixture = TestBed.createComponent(LoginPage);
    page = fixture.componentInstance;
    fixture.detectChanges();
    page.form.setValue({ login: 'op@example.com', password: 'clave-segura-123' });
  });

  it('con una cuenta sin segundo factor no muestra pasos adicionales', async () => {
    auth.login.mockResolvedValue(null);
    await page.submit();
    expect(page.view()).toBe('credentials');
    expect(page.error()).toBe('');
  });

  it('con segundo factor pasa al paso del código sin abrir sesión', async () => {
    auth.login.mockResolvedValue({ step: 'mfa', challengeId });
    await page.submit();
    fixture.detectChanges();
    expect(page.view()).toBe('mfa');
    expect(text()).toContain('Verificación en dos pasos');
    expect(auth.completeLogin).not.toHaveBeenCalled();
  });

  it('verifica el código y abre la sesión', async () => {
    auth.login.mockResolvedValue({ step: 'mfa', challengeId });
    await page.submit();
    auth.verifyMfa.mockResolvedValue({ session } satisfies MfaCompletion);
    page.code.set('123456');
    await page.verify();
    expect(auth.verifyMfa).toHaveBeenCalledWith(challengeId, { code: '123456' });
    expect(auth.completeLogin).toHaveBeenCalledWith(session, undefined);
  });

  it('no envía un código incompleto', async () => {
    auth.login.mockResolvedValue({ step: 'mfa', challengeId });
    await page.submit();
    page.code.set('123');
    await page.verify();
    expect(auth.verifyMfa).not.toHaveBeenCalled();
  });

  it('acepta un código de recuperación y avisa cuántos quedan', async () => {
    auth.login.mockResolvedValue({ step: 'mfa', challengeId });
    await page.submit();
    page.toggleRecoveryCode();
    page.recoveryCode.set('AAAA-BBBB-CCCC');
    auth.verifyMfa.mockResolvedValue({
      session,
      recoveryCodesRemaining: 4,
    } satisfies MfaCompletion);
    const toasts: string[] = [];
    TestBed.inject(MessageService).messageObserver.subscribe((message) =>
      toasts.push(String((message as { detail?: string }).detail)),
    );
    await page.verify();
    expect(auth.verifyMfa).toHaveBeenCalledWith(challengeId, { recoveryCode: 'AAAA-BBBB-CCCC' });
    expect(toasts.join(' ')).toContain('Te quedan 4');
    expect(auth.completeLogin).toHaveBeenCalled();
  });

  it('un código incorrecto muestra el mensaje y permite reintentar en el mismo paso', async () => {
    auth.login.mockResolvedValue({ step: 'mfa', challengeId });
    await page.submit();
    auth.verifyMfa.mockRejectedValue(apiError(400, 'INVALID_MFA_CODE'));
    page.code.set('000000');
    await page.verify();
    expect(page.view()).toBe('mfa');
    expect(page.error()).toContain('El código no es válido');
    expect(page.error()).not.toContain('interno');
    expect(auth.completeLogin).not.toHaveBeenCalled();
  });

  it.each(['CHALLENGE_INVALID', 'TOO_MANY_ATTEMPTS'])(
    'con %s vuelve a pedir la clave y conserva el motivo',
    async (code) => {
      auth.login.mockResolvedValue({ step: 'mfa', challengeId });
      await page.submit();
      auth.verifyMfa.mockRejectedValue(apiError(code === 'CHALLENGE_INVALID' ? 400 : 429, code));
      page.code.set('123456');
      await page.verify();
      expect(page.view()).toBe('credentials');
      expect(page.error()).not.toBe('');
      expect(page.form.controls.password.value).toBe('');
    },
  );

  it('con activación obligatoria muestra el QR, entrega los códigos y entra solo después de guardarlos', async () => {
    auth.login.mockResolvedValue({
      step: 'mfa-setup',
      challengeId,
      otpauthUri: 'otpauth://totp/x',
      secret: 'GEZDGNBVGY3TQOJQ',
    });
    await page.submit();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(page.view()).toBe('mfa-setup');
    expect(text()).toContain('GEZD GNBV GY3T QOJQ');

    auth.verifyMfa.mockResolvedValue({
      session,
      recoveryCodes: ['AAAA-BBBB-CCCC'],
    } satisfies MfaCompletion);
    await page.confirmSetup({ code: '123456' });
    expect(page.view()).toBe('recovery-codes');
    expect(page.recoveryCodes()).toEqual(['AAAA-BBBB-CCCC']);
    expect(auth.completeLogin).not.toHaveBeenCalled();

    await page.continueToApp();
    expect(auth.completeLogin).toHaveBeenCalledWith(session, undefined);
  });

  it('muestra el bloqueo temporal de la cuenta al ingresar la clave', async () => {
    auth.login.mockRejectedValue(apiError(429, 'TOO_MANY_ATTEMPTS'));
    await page.submit();
    expect(page.error()).toContain('Demasiados intentos fallidos');
  });

  it('una clave incorrecta mantiene el mensaje de credenciales', async () => {
    auth.login.mockRejectedValue(apiError(401, 'INVALID_CREDENTIALS'));
    await page.submit();
    expect(page.error()).toContain('Revisa tu RUT o correo y clave');
  });
});
