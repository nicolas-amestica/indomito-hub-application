import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import type { MfaStatus } from '../../../../shared/mfa/interfaces/mfa.interface';
import { AccountMfaService } from '../../services/account-mfa.service';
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
  const body = () => document.body.textContent ?? '';

  async function open() {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(() => {
    Object.values(api).forEach((fn) => fn.mockReset());
    TestBed.configureTestingModule({
      imports: [AccountSettingsDialogComponent],
      providers: [MessageService, { provide: AccountMfaService, useValue: api }],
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
});
