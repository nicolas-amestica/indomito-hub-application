import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { AuthService } from '../../../../core/auth/auth.service';
import { DEVICE_SOURCE } from '../../../../shared/mfa/services/device-source.token';
import { PasskeyCeremonyService } from '../../../../shared/mfa/services/passkey-ceremony.service';
import { AccountPasskeyService } from '../../services/account-passkey.service';
import { PasskeySettingsComponent } from './passkey-settings.component';

const chromeOnMac =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';

describe('PasskeySettingsComponent', () => {
  let fixture: ComponentFixture<PasskeySettingsComponent>;
  const api = {
    list: vi.fn(),
    startRegistration: vi.fn(),
    finishRegistration: vi.fn(),
    remove: vi.fn(),
  };
  const ceremony = { supported: vi.fn(), create: vi.fn() };
  const element = () => fixture.nativeElement as HTMLElement;
  const nameInput = () => element().querySelector<HTMLInputElement>('#passkey-name');

  async function create(device: unknown) {
    TestBed.configureTestingModule({
      imports: [PasskeySettingsComponent],
      providers: [
        MessageService,
        { provide: AccountPasskeyService, useValue: api },
        { provide: PasskeyCeremonyService, useValue: ceremony },
        { provide: AuthService, useValue: { refreshPermissions: vi.fn() } },
        { provide: DEVICE_SOURCE, useValue: device },
      ],
    });
    fixture = TestBed.createComponent(PasskeySettingsComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function openAdd() {
    element()
      .querySelectorAll('button')
      .forEach((button) => {
        if (button.textContent?.includes('Agregar llave de acceso')) button.click();
      });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(() => {
    Object.values(api).forEach((fn) => fn.mockReset());
    api.list.mockResolvedValue([]);
    ceremony.supported.mockReset().mockReturnValue(true);
  });

  it('al agregar una llave sugiere el nombre según el dispositivo actual', async () => {
    await create({ userAgent: chromeOnMac });
    await openAdd();
    expect(nameInput()?.value).toBe('Chrome en macOS');
  });

  it('explica que la sugerencia se puede cambiar', async () => {
    await create({ userAgent: chromeOnMac });
    await openAdd();
    expect(element().textContent).toContain('Sugerimos el nombre según este dispositivo');
  });

  it('si no puede identificar el dispositivo deja el nombre vacío para que el servidor use el suyo', async () => {
    await create({ userAgent: 'curl/8.0' });
    await openAdd();
    expect(nameInput()?.value).toBe('');
  });

  it('sin navegador disponible tampoco falla', async () => {
    await create(null);
    await openAdd();
    expect(nameInput()?.value).toBe('');
  });

  it('envía el nombre sugerido tal cual si el usuario no lo cambia', async () => {
    api.startRegistration.mockResolvedValue({ registrationId: 'r1', options: { publicKey: {} } });
    ceremony.create.mockResolvedValue({ id: 'a' });
    api.finishRegistration.mockResolvedValue([]);
    await create({ userAgent: chromeOnMac });
    await openAdd();
    const component = fixture.componentInstance as unknown as {
      password: { set(value: string): void };
      register(): void;
    };
    component.password.set('mi-clave-123');
    component.register();
    await vi.waitFor(() => expect(api.finishRegistration).toHaveBeenCalled());
    expect(api.finishRegistration).toHaveBeenCalledWith('r1', 'Chrome en macOS', { id: 'a' });
  });

  it('respeta el nombre que el usuario escriba en lugar de la sugerencia', async () => {
    api.startRegistration.mockResolvedValue({ registrationId: 'r1', options: { publicKey: {} } });
    ceremony.create.mockResolvedValue({ id: 'a' });
    api.finishRegistration.mockResolvedValue([]);
    await create({ userAgent: chromeOnMac });
    await openAdd();
    const component = fixture.componentInstance as unknown as {
      name: { set(value: string): void };
      password: { set(value: string): void };
      register(): void;
    };
    component.name.set('  Mi teléfono  ');
    component.password.set('mi-clave-123');
    component.register();
    await vi.waitFor(() => expect(api.finishRegistration).toHaveBeenCalled());
    expect(api.finishRegistration).toHaveBeenCalledWith('r1', 'Mi teléfono', { id: 'a' });
  });
});
