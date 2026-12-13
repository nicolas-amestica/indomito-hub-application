import type { Routes } from '@angular/router';
import { moduleGuard } from '../../core/auth/auth.guard';

export const CONTRACT_MANAGEMENT_ROUTES: Routes = [
  {
    path: '',
    title: 'Gestión de contrato',
    canActivate: [moduleGuard('CONTRACT_MANAGEMENT')],
    loadComponent: () =>
      import('./pages/contract-template-management/contract-template-management.page').then(
        (module) => module.ContractTemplateManagementPage,
      ),
  },
];
