import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { Tab, TabList, TabPanel, TabPanels, Tabs } from 'primeng/tabs';
import { PageHeaderComponent } from '../../../../shared/ui/page-header.component';
import { ContractTemplateEditorComponent } from '../../components/contract-template-editor/contract-template-editor.component';

@Component({
  selector: 'app-contract-template-management-page',
  imports: [
    ConfirmDialog,
    ContractTemplateEditorComponent,
    PageHeaderComponent,
    Tab,
    TabList,
    TabPanel,
    TabPanels,
    Tabs,
  ],
  providers: [ConfirmationService],
  templateUrl: './contract-template-management.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContractTemplateManagementPage {
  /** Fuerza a ambos editores a releer las plantillas después de cargar el contenido vigente. */
  protected readonly reloadKey = signal(0);
}
