import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ButtonDirective } from 'primeng/button';
import { AuthService } from '../../../../core/auth/auth.service';
import { SECURITY_BANNER_COPY } from '../../constants/security-banner.constants';
import { AccountSettingsService } from '../../services/account-settings.service';

/**
 * Aviso de ancho completo bajo el header cuando la cuenta no tiene ningún segundo factor (TOTP ni llave de
 * acceso). Se oculta solo al activar uno; también se puede cerrar y reaparece en el siguiente inicio de sesión.
 */
@Component({
  selector: 'app-security-banner',
  imports: [ButtonDirective],
  templateUrl: './security-banner.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SecurityBannerComponent {
  private readonly auth = inject(AuthService);
  private readonly settings = inject(AccountSettingsService);
  private readonly dismissed = signal(false);

  protected readonly copy = SECURITY_BANNER_COPY;
  protected readonly visible = computed(
    () => this.auth.authenticated() && !this.auth.hasSecondFactor() && !this.dismissed(),
  );

  protected configure(): void {
    this.settings.open();
  }

  protected dismiss(): void {
    this.dismissed.set(true);
  }
}
