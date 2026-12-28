import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import type { Popover } from 'primeng/popover';
import { AuthService } from '../../../../core/auth/auth.service';
import { ProfilePhotoService } from '../../services/profile-photo.service';
import { UserProfileMenuComponent } from './user-profile-menu.component';

describe('UserProfileMenuComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [UserProfileMenuComponent],
      providers: [
        MessageService,
        {
          provide: AuthService,
          useValue: {
            user: signal({ name: 'Ana', email: 'ana@example.com', rut: '1-9', profileCode: 'OPE' }),
            logout: vi.fn(),
          },
        },
        {
          provide: ProfilePhotoService,
          useValue: { photoUrl: signal<string | null>('blob:foto'), initialize: vi.fn() },
        },
      ],
    });
  });

  it('abre Configuración y cierra el menú de la cuenta', () => {
    const fixture = TestBed.createComponent(UserProfileMenuComponent);
    const hide = vi.fn();
    expect(fixture.componentInstance.settingsVisible()).toBe(false);
    fixture.componentInstance.openSettings({ hide } as unknown as Popover);
    expect(hide).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.settingsVisible()).toBe(true);
  });

  it('el botón Configuración queda debajo de "Eliminar foto" y encima de "Cerrar sesión"', async () => {
    const fixture = TestBed.createComponent(UserProfileMenuComponent);
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')
      ?.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const labels = Array.from(document.body.querySelectorAll('button'), (button) =>
      button.textContent?.replace(/\s+/gu, ' ').trim(),
    );
    const position = (label: string) => labels.findIndex((text) => text?.includes(label));
    expect(position('Eliminar foto')).toBeGreaterThan(-1);
    expect(position('Configuración')).toBeGreaterThan(position('Eliminar foto'));
    expect(position('Cerrar sesión')).toBeGreaterThan(position('Configuración'));
  });
});
