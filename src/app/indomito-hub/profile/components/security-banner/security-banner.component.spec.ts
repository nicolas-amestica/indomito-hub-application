import { computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AuthService } from '../../../../core/auth/auth.service';
import { SECURITY_BANNER_COPY } from '../../constants/security-banner.constants';
import { AccountSettingsService } from '../../services/account-settings.service';
import { SecurityBannerComponent } from './security-banner.component';

describe('SecurityBannerComponent', () => {
  let fixture: ComponentFixture<SecurityBannerComponent>;
  const authenticated = signal(true);
  const hasSecondFactor = signal(false);
  const settings = new AccountSettingsService();
  const element = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    authenticated.set(true);
    hasSecondFactor.set(false);
    settings.visible.set(false);
    TestBed.configureTestingModule({
      imports: [SecurityBannerComponent],
      providers: [
        {
          provide: AuthService,
          useValue: {
            authenticated: computed(() => authenticated()),
            hasSecondFactor: computed(() => hasSecondFactor()),
          },
        },
        { provide: AccountSettingsService, useValue: settings },
      ],
    });
    fixture = TestBed.createComponent(SecurityBannerComponent);
    fixture.detectChanges();
  });

  it('se muestra cuando la cuenta no tiene ningún segundo factor', () => {
    expect(element().textContent).toContain(SECURITY_BANNER_COPY.message);
    expect(element().querySelector('[role="region"]')?.getAttribute('aria-label')).toBe(
      'Seguridad de la cuenta',
    );
  });

  it('ocupa todo el ancho y usa el par de marca fondo amarillo con texto oscuro estable', () => {
    const region = element().querySelector('[role="region"]') as HTMLElement;
    expect(region.className).toContain('w-full');
    expect(region.className).toContain('bg-brand');
    expect(region.className).toContain('text-night');
    expect(region.className).not.toContain('text-ink');
  });

  it('no se muestra si la cuenta ya tiene un segundo factor', () => {
    hasSecondFactor.set(true);
    fixture.detectChanges();
    expect(element().querySelector('[role="region"]')).toBeNull();
  });

  it('no se muestra sin sesión iniciada', () => {
    authenticated.set(false);
    fixture.detectChanges();
    expect(element().querySelector('[role="region"]')).toBeNull();
  });

  it('desaparece sola al activar un segundo factor', () => {
    hasSecondFactor.set(true);
    fixture.detectChanges();
    expect(element().textContent).not.toContain(SECURITY_BANNER_COPY.message);
  });

  it('el botón abre Configuración', () => {
    const buttons = Array.from(element().querySelectorAll('button'));
    buttons.find((button) => button.textContent?.includes(SECURITY_BANNER_COPY.action))?.click();
    expect(settings.visible()).toBe(true);
  });

  it('se puede ocultar y el botón de cerrar tiene nombre accesible', () => {
    const close = element().querySelector(
      `button[aria-label="${SECURITY_BANNER_COPY.dismiss}"]`,
    ) as HTMLButtonElement;
    expect(close).not.toBeNull();
    close.click();
    fixture.detectChanges();
    expect(element().querySelector('[role="region"]')).toBeNull();
  });
});
