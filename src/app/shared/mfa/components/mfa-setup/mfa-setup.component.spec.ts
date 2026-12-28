import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { QR_GENERATOR } from '../../fn/qr-generator';
import { MfaSetupComponent } from './mfa-setup.component';

describe('MfaSetupComponent', () => {
  let fixture: ComponentFixture<MfaSetupComponent>;
  let component: MfaSetupComponent;
  const confirmed = vi.fn();

  function create(requireCurrentCode = false) {
    fixture = TestBed.createComponent(MfaSetupComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput(
      'otpauthUri',
      'otpauth://totp/Indomito:op@example.com?secret=GEZD',
    );
    fixture.componentRef.setInput('secret', 'GEZDGNBVGY3TQOJQ');
    fixture.componentRef.setInput('requireCurrentCode', requireCurrentCode);
    component.confirmed.subscribe(confirmed);
    fixture.detectChanges();
  }

  beforeEach(() => {
    confirmed.mockClear();
    TestBed.configureTestingModule({
      imports: [MfaSetupComponent],
      providers: [
        MessageService,
        { provide: QR_GENERATOR, useValue: () => Promise.resolve('data:image/png;base64,QR') },
      ],
    });
  });

  it('muestra la clave manual agrupada y el QR generado', async () => {
    create();
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('code')?.textContent?.trim()).toBe('GEZD GNBV GY3T QOJQ');
    expect(element.querySelector('img')?.getAttribute('src')).toBe('data:image/png;base64,QR');
  });

  it('solo permite confirmar con un código completo de seis dígitos', () => {
    create();
    const state = component as unknown as {
      code: { set(value: string): void };
      canSubmit(): boolean;
      submit(): void;
    };
    state.code.set('12345');
    expect(state.canSubmit()).toBe(false);
    state.submit();
    expect(confirmed).not.toHaveBeenCalled();

    state.code.set('123456');
    expect(state.canSubmit()).toBe(true);
    state.submit();
    expect(confirmed).toHaveBeenCalledWith({ code: '123456' });
  });

  it('al cambiar de dispositivo exige además el código actual', () => {
    create(true);
    const state = component as unknown as {
      code: { set(value: string): void };
      currentCode: { set(value: string): void };
      canSubmit(): boolean;
      submit(): void;
    };
    state.code.set('123456');
    expect(state.canSubmit()).toBe(false);
    state.currentCode.set('654321');
    expect(state.canSubmit()).toBe(true);
    state.submit();
    expect(confirmed).toHaveBeenCalledWith({ code: '123456', currentCode: '654321' });
  });

  it('no permite confirmar mientras envía', () => {
    create();
    fixture.componentRef.setInput('submitting', true);
    const state = component as unknown as {
      code: { set(value: string): void };
      canSubmit(): boolean;
    };
    state.code.set('123456');
    expect(state.canSubmit()).toBe(false);
  });

  it('muestra el error recibido como alerta', () => {
    create();
    fixture.componentRef.setInput('error', 'El código no es válido');
    fixture.detectChanges();
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent,
    ).toContain('El código no es válido');
  });

  it('si no puede generar el QR lo informa y deja la clave manual disponible', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [MfaSetupComponent],
      providers: [
        MessageService,
        { provide: QR_GENERATOR, useValue: () => Promise.reject(new Error('sin canvas')) },
      ],
    });
    create();
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('img')).toBeNull();
    expect(element.textContent).toContain('No fue posible generar el código QR');
    expect(element.querySelector('code')?.textContent?.trim()).toBe('GEZD GNBV GY3T QOJQ');
  });
});
