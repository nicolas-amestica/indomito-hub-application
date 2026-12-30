import { Tag } from 'primeng/tag';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import type { MenuItem } from 'primeng/api';
import { OverlayBadge } from 'primeng/overlaybadge';
import { Menu } from 'primeng/menu';
import { Select } from 'primeng/select';
import { ButtonDirective } from 'primeng/button';
import { ColumnFilter, Table } from 'primeng/table';
import { Tooltip } from 'primeng/tooltip';
import { finalize } from 'rxjs';
import type {
  ContractSignatureStatus,
  ContractStatus,
  ContractSummary,
} from '../../interfaces/contract.interface';
import { ContractsService } from '../../services/contracts.service';
import { DocumentPreviewService } from '../../../../shared/documents/services/document-preview.service';
import { NotificationService } from '../../../../core/notifications/notification.service';

@Component({
  selector: 'app-contract-list-page',
  imports: [
    Tag,
    OverlayBadge,
    ButtonDirective,
    ColumnFilter,
    DatePipe,
    FormsModule,
    Menu,
    RouterLink,
    Select,
    Table,
    Tooltip,
  ],
  templateUrl: './contract-list.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContractListPage {
  private readonly api = inject(ContractsService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly documentPreview = inject(DocumentPreviewService);
  private readonly notifications = inject(NotificationService);
  private readonly currentYear = new Date().getFullYear();
  protected readonly years = Array.from(
    { length: this.currentYear + 5 - 2025 + 1 },
    (_, index) => ({ label: String(2025 + index), value: 2025 + index }),
  );
  protected readonly selectedYear = signal(this.currentYear);
  protected readonly contracts = signal<ContractSummary[]>([]);
  protected readonly loading = signal(false);
  protected readonly pdfLoadingId = signal<string | null>(null);
  protected readonly actionItems = computed<ReadonlyMap<string, MenuItem[]>>(() => {
    const loadingId = this.pdfLoadingId();
    return new Map(
      this.contracts()
        .filter((contract) => contract.status === 'APPROVED')
        .map((contract) => [
          contract.id,
          [
            {
              label: loadingId === contract.id ? 'Abriendo PDF…' : 'Ver PDF aprobado',
              icon: 'icon-[tabler--file-type-pdf] size-4',
              disabled: loadingId !== null,
              command: () => this.viewPdf(contract),
            },
            {
              label: 'Ver anexos',
              icon: 'icon-[tabler--files] size-4',
              routerLink: ['/contratos', contract.id, 'anexos'],
            },
          ],
        ]),
    );
  });
  protected readonly statusOptions: { label: string; value: ContractStatus }[] = [
    { label: 'Borrador', value: 'DRAFT' },
    { label: 'Pendiente de aprobación', value: 'PENDING_APPROVAL' },
    { label: 'Aprobado', value: 'APPROVED' },
    { label: 'Rechazado', value: 'REJECTED' },
    { label: 'Cancelado', value: 'CANCELLED' },
  ];
  protected readonly signatureOptions: { label: string; value: ContractSignatureStatus }[] = [
    { label: 'No aplica', value: 'NOT_REQUIRED' },
    { label: 'Firma pendiente', value: 'PENDING_SIGNED_UPLOAD' },
    { label: 'Firmado cargado', value: 'SIGNED_UPLOADED' },
  ];

  constructor() {
    this.load(this.currentYear);
  }

  protected changeYear(year: number): void {
    this.selectedYear.set(year);
    this.load(year);
  }
  protected statusLabel(status: ContractStatus): string {
    return {
      DRAFT: 'Borrador',
      PENDING_APPROVAL: 'Pendiente de aprobación',
      APPROVED: 'Aprobado',
      REJECTED: 'Rechazado',
      CANCELLED: 'Cancelado',
    }[status];
  }
  protected statusClass(status: ContractStatus): string {
    return {
      DRAFT: 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100',
      PENDING_APPROVAL: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100',
      APPROVED: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100',
      REJECTED: 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-100',
      CANCELLED: 'bg-zinc-200 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-100',
    }[status];
  }
  protected signatureLabel(status: ContractSignatureStatus): string {
    return {
      NOT_REQUIRED: 'No aplica',
      PENDING_SIGNED_UPLOAD: 'Firma pendiente',
      SIGNED_UPLOADED: 'Firmado cargado',
    }[status];
  }
  protected shortContractId(contractId: string): string {
    return `...${contractId.slice(-8)}`;
  }
  protected async copyContractId(contractId: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(contractId);
      this.notifications.success('Código de contrato copiado al portapapeles.');
    } catch {
      this.notifications.error('No fue posible copiar el código de contrato automáticamente.');
    }
  }
  protected viewPdf(contract: ContractSummary): void {
    if (this.pdfLoadingId() !== null) return;
    this.pdfLoadingId.set(contract.id);
    this.api
      .getApprovedPdf(contract.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.pdfLoadingId.set(null)),
      )
      .subscribe(({ url }) =>
        this.documentPreview.open({
          title: 'Contrato aprobado',
          description: `${contract.institutionName} · ${contract.destination}`,
          documents: [
            { name: 'contrato-prestacion-servicios.pdf', mimeType: 'application/pdf', source: url },
          ],
        }),
      );
  }
  private load(year: number): void {
    this.loading.set(true);
    this.api
      .list(year)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (contracts) => this.contracts.set(contracts),
        error: () => this.contracts.set([]),
      });
  }
}
