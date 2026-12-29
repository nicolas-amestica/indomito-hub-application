import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import type { AuthSession, MfaCompletion } from '../../../../core/auth/auth.models';
import { AuthService } from '../../../../core/auth/auth.service';
import { QR_GENERATOR } from '../../../../shared/mfa/fn/qr-generator';
import {
  PasskeyCancelledError,
  PasskeyCeremonyService,
} from '../../../../shared/mfa/services/passkey-ceremony.service';
import { LoginPage } from './login.page';

const challengeId = 'c'.repeat(43);
const session = {
  token: 't',
  expiresIn: 3600,
  user: {},
  permissions: [],
} as unknown as AuthSession;
const apiError = (status: number, code: string) =>
  new HttpErrorResponse({ status, error: { error: { code, message: 'interno' } } });

describe('LoginPage', () => {
  let fixture: ComponentFixture<LoginPage>;
  let page: LoginPage;
  const auth = {
    login: vi.fn(),
    verifyMfa: vi.fn(),
    completeLogin: vi.fn(),
    passkeyOptions: vi.fn(),
    startPasswordless: vi.fn(),
  };
  const ceremony = { supported: vi.fn(), get: vi.fn() };
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  beforeEach(() => {
    auth.login.mockReset();
    auth.verifyMfa.mockReset();
    auth.completeLogin.mockReset().mockResolvedValue(undefined);
    auth.passkeyOptions.mockReset();
    ceremony.supported.mockReset().mockReturnValue(true);
    ceremony.get.mockReset();
    TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [
        provideRouter([]),
        MessageService,
        { provide: AuthService, useValue: auth },
        { provide: PasskeyCeremonyService, useValue: ceremony },
        { provide: QR_GENERATOR, useValue: () => Promise.resolve('data:image/png;base64,QR') },
      ],
    });
    fixture = TestBed.createComponent(LoginPage);
    page = fixture.componentInstance;
    fixture.detectChanges();
    page.form.setValue({ login: 'op@example.com', password: 'clave-segura-123' });
  });

  it('ingresa con llave desde el formulario vacío', async () => {
    page.form.reset();
    auth.startPasswordless.mockResolvedValue({ challengeId, options: {} });
    ceremony.get.mockResolvedValue({ id: 'llave' });
    auth.verifyMfa.mockResolvedValue({ session });
    await page.signInWithPasskey();
    expect(auth.login).not.toHaveBeenCalled();
    expect(auth.verifyMfa).toHaveBeenCalledWith(challengeId, { passkey: { id: 'llave' } });
    expect(auth.completeLogin).toHaveBeenCalledWith(session, undefined);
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

  describe('llave de acceso', () => {
    const assertion = {
      id: 'a',
      rawId: 'a',
      type: 'public-key',
      clientExtensionResults: {},
      response: {},
    };
    const buttonLabels = () =>
      Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button'), (b) =>
        b.textContent?.trim(),
      );

    async function enter(methods: string[]) {
      auth.login.mockResolvedValue({ step: 'mfa', challengeId, methods });
      await page.submit();
      fixture.detectChanges();
    }

    it('con llave y TOTP ofrece ambos métodos', async () => {
      await enter(['passkey', 'totp']);
      expect(buttonLabels().some((label) => label?.includes('Usar llave de acceso'))).toBe(true);
      expect(text()).toContain('Código de verificación');
      expect(text()).toContain('o con un código');
    });

    it('con solo llave oculta el formulario de código y la opción de recuperación', async () => {
      await enter(['passkey']);
      expect(buttonLabels().some((label) => label?.includes('Usar llave de acceso'))).toBe(true);
      expect(text()).not.toContain('Código de verificación');
      expect(buttonLabels().some((label) => label?.includes('código de recuperación'))).toBe(false);
    });

    it('con solo TOTP no muestra la llave y mantiene el comportamiento anterior', async () => {
      await enter(['totp']);
      expect(buttonLabels().some((label) => label?.includes('Usar llave de acceso'))).toBe(false);
      expect(text()).toContain('Código de verificación');
    });

    it('un servidor anterior sin lista de métodos se trata como solo TOTP', async () => {
      auth.login.mockResolvedValue({ step: 'mfa', challengeId });
      await page.submit();
      fixture.detectChanges();
      expect(page.methods()).toEqual(['totp']);
    });

    it('firma el desafío con la llave y abre la sesión', async () => {
      await enter(['passkey']);
      const options = { publicKey: { challenge: 'BAUG' } };
      auth.passkeyOptions.mockResolvedValue(options);
      ceremony.get.mockResolvedValue(assertion);
      auth.verifyMfa.mockResolvedValue({ session } satisfies MfaCompletion);
      await page.usePasskey();
      expect(auth.passkeyOptions).toHaveBeenCalledWith(challengeId);
      expect(ceremony.get).toHaveBeenCalledWith(options);
      expect(auth.verifyMfa).toHaveBeenCalledWith(challengeId, { passkey: assertion });
      expect(auth.completeLogin).toHaveBeenCalledWith(session, undefined);
    });

    it('si el usuario cancela el aviso del dispositivo se queda en el paso y puede reintentar', async () => {
      await enter(['passkey', 'totp']);
      auth.passkeyOptions.mockResolvedValue({ publicKey: { challenge: 'BAUG' } });
      ceremony.get.mockRejectedValue(new PasskeyCancelledError());
      await page.usePasskey();
      expect(page.view()).toBe('mfa');
      expect(page.error()).toContain('Se canceló o expiró');
      expect(auth.verifyMfa).not.toHaveBeenCalled();
      expect(page.loading()).toBe(false);
    });

    it('una llave rechazada por el servidor muestra el error y no abre sesión', async () => {
      await enter(['passkey']);
      auth.passkeyOptions.mockResolvedValue({ publicKey: { challenge: 'BAUG' } });
      ceremony.get.mockResolvedValue(assertion);
      auth.verifyMfa.mockRejectedValue(apiError(400, 'INVALID_MFA_CODE'));
      await page.usePasskey();
      expect(page.error()).not.toBe('');
      expect(auth.completeLogin).not.toHaveBeenCalled();
    });

    it('un desafío expirado al pedir las opciones vuelve a pedir la clave', async () => {
      await enter(['passkey']);
      auth.passkeyOptions.mockRejectedValue(apiError(400, 'CHALLENGE_INVALID'));
      await page.usePasskey();
      expect(page.view()).toBe('credentials');
      expect(page.error()).toContain('expiró');
    });

    it('si el navegador no soporta llaves avisa y deja usar el código', async () => {
      ceremony.supported.mockReturnValue(false);
      await enter(['passkey', 'totp']);
      expect(buttonLabels().some((label) => label?.includes('Usar llave de acceso'))).toBe(false);
      expect(text()).toContain('no puede usarla');
      expect(text()).toContain('Código de verificación');
    });

    it('no lanza dos solicitudes si se pulsa dos veces', async () => {
      await enter(['passkey']);
      auth.passkeyOptions.mockResolvedValue({ publicKey: { challenge: 'BAUG' } });
      ceremony.get.mockResolvedValue(assertion);
      auth.verifyMfa.mockResolvedValue({ session } satisfies MfaCompletion);
      await Promise.all([page.usePasskey(), page.usePasskey()]);
      expect(auth.verifyMfa).toHaveBeenCalledTimes(1);
    });
  });
});
