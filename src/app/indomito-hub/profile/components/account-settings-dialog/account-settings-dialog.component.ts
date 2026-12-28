import { ChangeDetectionStrategy, Component, model, signal } from '@angular/core';
import { Dialog } from 'primeng/dialog';
import { Tab, TabList, TabPanel, TabPanels, Tabs } from 'primeng/tabs';
import type { SettingsTab } from '../../types/settings-tab.type';
import { SecuritySettingsComponent } from '../security-settings/security-settings.component';

/**
 * Diálogo "Configuración" de la cuenta con sesión iniciada, organizado en pestañas. Hoy tiene "Seguridad";
 * las próximas opciones de la cuenta se agregan como pestañas nuevas (ver {@link SettingsTab}).
 */
@Component({
  selector: 'app-account-settings-dialog',
  imports: [Dialog, SecuritySettingsComponent, Tab, TabList, TabPanel, TabPanels, Tabs],
  templateUrl: './account-settings-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountSettingsDialogComponent {
  readonly visible = model(false);
  protected readonly activeTab = signal<SettingsTab | string | number | undefined>('security');
}
