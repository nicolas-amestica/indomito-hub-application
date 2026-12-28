import { Injectable, signal } from '@angular/core';

/** Estado compartido del diálogo "Configuración", para abrirlo desde el menú de la cuenta o desde un aviso. */
@Injectable({ providedIn: 'root' })
export class AccountSettingsService {
  readonly visible = signal(false);

  open(): void {
    this.visible.set(true);
  }
}
