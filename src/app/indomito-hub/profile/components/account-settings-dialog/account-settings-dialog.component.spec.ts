import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import type { MfaStatus } from '../../../../shared/mfa/interfaces/mfa.interface';
import { PasskeyCeremonyService } from '../../../../shared/mfa/services/passkey-ceremony.service';
import { AccountMfaService } from '../../services/account-mfa.service';
import { AccountPasskeyService } from '../../services/account-passkey.service';
import { AccountSettingsDialogComponent } from './account-settings-dialog.component';

const status = (overrides: Partial<MfaStatus> = {}): MfaStatus => ({
  enabled: false,
  policy: 'optional',
  canDisable: false,
  recoveryCodesRemaining: 0,
  ...overrides,
});

describe('AccountSettingsDialogComponent', () => {
  let fixture: ComponentFixture<AccountSettingsDialogComponent>;
  const api = {
    getStatus: vi.fn(),
    start: vi.fn(),
    confirm: vi.fn(),
    regenerateRecoveryCodes: vi.fn(),
    disable: vi.fn(),
  };
  const passkeys = {
    list: vi.fn(),
    startRegistration: vi.fn(),
    finishRegistration: vi.fn(),
    remove: vi.fn(),
  };
  const ceremony = { supported: vi.fn(), create: vi.fn() };
  const body = () => document.body.textContent ?? '';

  async function open() {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(() => {
    Object.values(api).forEach((fn) => fn.mockReset());
    Object.values(passkeys).forEach((fn) => fn.mockReset());
    passkeys.list.mockResolvedValue([]);
    ceremony.supported.mockReset().mockReturnValue(true);
    TestBed.configureTestingModule({
      imports: [AccountSettingsDialogComponent],
      providers: [
        MessageService,
        { provide: AccountMfaService, useValue: api },
        { provide: AccountPasskeyService, useValue: passkeys },
        { provide: PasskeyCeremonyService, useValue: ceremony },
      ],
    });
    fixture = TestBed.createComponent(AccountSettingsDialogComponent);
  });

  afterEach(() => {
    fixture.destroy();
    document.body.querySelectorAll('.p-dialog-mask').forEach((node) => node.remove());
  });

  it('no consulta la cuenta mientras el diálogo está cerrado', () => {
    fixture.detectChanges();
    expect(api.getStatus).not.toHaveBeenCalled();
  });

  it('al abrirse carga el estado y ofrece activar cuando no hay TOTP', async () => {
    api.getStatus.mockResolvedValue(status());
    await open();
    expect(api.getStatus).toHaveBeenCalledTimes(1);
    expect(body()).toContain('Configuración');
    expect(body()).toContain('Desactivada');
    expect(body()).toContain('Activar verificación en dos pasos');
  });

  it('con TOTP activo ofrece cambiar de dispositivo, regenerar códigos y desactivar', async () => {
    api.getStatus.mockResolvedValue(
      status({
        enabled: true,
        canDisable: true,
        recoveryCodesRemaining: 8,
        enrolledAt: '2026-02-03T10:00:00Z',
      }),
    );
    await open();
    expect(body()).toContain('Activada');
    expect(body()).toContain('03-02-2026');
    expect(body()).toContain('Cambiar dispositivo');
    expect(body()).toContain('Regenerar códigos');
    expect(body()).toContain('Desactivar verificación en dos pasos');
  });

  it('con la política obligatoria no ofrece desactivar y explica el motivo', async () => {
    api.getStatus.mockResolvedValue(
      status({ enabled: true, policy: 'required', canDisable: false, recoveryCodesRemaining: 8 }),
    );
    await open();
    expect(body()).not.toContain('Desactivar verificación en dos pasos');
    expect(body()).toContain('es obligatoria en Indómito Hub y no se puede desactivar');
  });

  it('avisa cuando quedan pocos códigos de recuperación', async () => {
    api.getStatus.mockResolvedValue(
      status({ enabled: true, canDisable: true, recoveryCodesRemaining: 1 }),
    );
    await open();
    expect(body()).toContain('Te quedan pocos códigos de recuperación');
  });

  it('muestra el error de carga con la opción de reintentar', async () => {
    api.getStatus.mockRejectedValue(new Error('red'));
    await open();
    expect(body()).toContain('No pudimos cargar tu configuración de seguridad');
    expect(body()).toContain('Reintentar');
  });

  it('al cerrarse y volver a abrirse descarta el estado anterior y consulta de nuevo', async () => {
    api.getStatus.mockResolvedValue(status());
    await open();
    fixture.componentRef.setInput('visible', false);
    fixture.detectChanges();
    await open();
    expect(api.getStatus).toHaveBeenCalledTimes(2);
  });

  it('incluye la sección de llaves de acceso junto a la del TOTP, ambas opcionales', async () => {
    api.getStatus.mockResolvedValue(status());
    await open();
    expect(body()).toContain('Verificación en dos pasos');
    expect(body()).toContain('Llaves de acceso');
    expect(body()).toContain('Aún no tienes llaves de acceso');
    expect(body()).toContain('Agregar llave de acceso');
    expect(passkeys.list).toHaveBeenCalledTimes(1);
  });

  it('lista las llaves registradas con su nombre y permite eliminarlas', async () => {
    api.getStatus.mockResolvedValue(status());
    passkeys.list.mockResolvedValue([
      {
        id: 'abc',
        name: 'Mi teléfono',
        createdAt: '2026-02-03T10:00:00Z',
        lastUsedAt: '2026-02-10T10:00:00Z',
      },
      { id: 'def', name: 'Notebook', createdAt: '2026-02-04T10:00:00Z' },
    ]);
    await open();
    expect(body()).toContain('Mi teléfono');
    expect(body()).toContain('Último uso 10-02-2026');
    expect(body()).toContain('Notebook');
    expect(body()).toContain('Sin usar');
    expect(document.body.querySelector('button[aria-label="Eliminar Mi teléfono"]')).not.toBeNull();
  });

  it('en un navegador sin soporte avisa y no deja agregar llaves', async () => {
    ceremony.supported.mockReturnValue(false);
    api.getStatus.mockResolvedValue(status());
    await open();
    expect(body()).toContain('no permite usar llaves de acceso');
    const add = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Agregar llave de acceso'),
    );
    expect(add?.hasAttribute('disabled')).toBe(true);
  });

  it('la sección de llaves muestra su propio error de carga sin afectar la del TOTP', async () => {
    api.getStatus.mockResolvedValue(status());
    passkeys.list.mockRejectedValue(new Error('red'));
    await open();
    expect(body()).toContain('No pudimos cargar tus llaves de acceso');
    expect(body()).toContain('Activar verificación en dos pasos');
  });

  it('organiza la configuración en pestañas, con "Seguridad" como la pestaña activa', async () => {
    api.getStatus.mockResolvedValue(status());
    await open();
    const tabs = Array.from(document.body.querySelectorAll('[role="tab"]'));
    expect(tabs.map((tab) => tab.textContent?.trim())).toEqual(['Seguridad']);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
    expect(document.body.querySelector('[role="tablist"]')).not.toBeNull();
    expect(document.body.querySelector('[role="tabpanel"]')?.getAttribute('aria-labelledby')).toBe(
      tabs[0].id,
    );
  });

  it('la pestaña Seguridad contiene la gestión del TOTP y de las llaves de acceso', async () => {
    api.getStatus.mockResolvedValue(status());
    await open();
    const panel = document.body.querySelector('[role="tabpanel"]') as HTMLElement;
    expect(panel).not.toBeNull();
    expect(panel.querySelector('app-mfa-settings')).not.toBeNull();
    expect(panel.querySelector('app-passkey-settings')).not.toBeNull();
  });
});
