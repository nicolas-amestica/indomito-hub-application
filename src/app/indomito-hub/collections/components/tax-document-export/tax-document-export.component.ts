import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import type { TreeNode } from 'primeng/api';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { Select } from 'primeng/select';
import { TreeSelect } from 'primeng/treeselect';
import { firstValueFrom } from 'rxjs';
import { exportTaxDocuments } from '../../fn/export-tax-documents';
import {
  taxDocumentExportPeriod,
  taxDocumentIssueDate,
  taxExportToday,
} from '../../fn/tax-document-export-period';
import type { TaxDocumentRequest } from '../../interfaces/tax-document.interface';
import { CollectionTaxDocuments } from '../../services/collection-tax-documents';

@Component({
  selector: 'app-tax-document-export',
  imports: [ButtonDirective, Dialog, FormsModule, Select, TreeSelect],
  templateUrl: './tax-document-export.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TaxDocumentExportComponent {
  private readonly api = inject(CollectionTaxDocuments);
  private readonly destroyRef = inject(DestroyRef);
  readonly documents = input.required<TaxDocumentRequest[]>();
  readonly page = input.required<number>();
  readonly disabled = input(false);
  protected readonly busy = signal(false);
  protected readonly message = signal('');
  protected readonly history = signal<TaxDocumentRequest[] | null>(null);
  protected readonly years = signal<string[]>([]);
  protected readonly year = signal<string | null>(null);
  protected readonly options: TreeNode<() => void>[] = [
    { label: 'Vista', data: () => this.downloadView() },
    { label: 'Mes Actual', data: () => this.downloadPeriod('month') },
    { label: 'Últimos 30 Días', data: () => this.downloadPeriod(30) },
    { label: 'Últimos 60 Días', data: () => this.downloadPeriod(60) },
    { label: 'Últimos 180 Días', data: () => this.downloadPeriod(180) },
    { label: 'Anual', data: () => this.downloadPeriod('year') },
    { label: 'Años anteriores', data: () => this.openHistory() },
  ];

  protected selectOption(node: TreeNode<() => void>): void {
    node.data?.();
  }

  private downloadView(): void {
    void this.run(() => this.download(this.documents(), `vista-${this.page()}`));
  }

  private downloadPeriod(period: 'month' | 'year' | 30 | 60 | 180): void {
    void this.run(async () => {
      const today = taxExportToday();
      const documents = await this.loadAll();
      const suffix =
        typeof period === 'number'
          ? `ultimos-${period}-dias-${today}`
          : today.slice(0, period === 'month' ? 7 : 4);
      await this.download(taxDocumentExportPeriod(documents, period, today), suffix);
    });
  }

  private openHistory(): void {
    void this.run(async () => {
      const currentYear = taxExportToday().slice(0, 4);
      const documents = await this.loadAll();
      const years = [
        ...new Set(documents.map((document) => taxDocumentIssueDate(document).slice(0, 4))),
      ]
        .filter((year) => year && year < currentYear)
        .sort()
        .reverse();
      this.years.set(years);
      this.year.set(years[0] ?? null);
      this.history.set(documents);
    });
  }

  protected downloadYear(): void {
    const year = this.year();
    const documents = this.history();
    if (!year || !documents) return;
    void this.run(async () => {
      await this.download(taxDocumentExportPeriod(documents, 'year', `${year}-12-31`), year);
      this.history.set(null);
    });
  }

  private loadAll(): Promise<TaxDocumentRequest[]> {
    return firstValueFrom(this.api.listAll().pipe(takeUntilDestroyed(this.destroyRef)));
  }

  private async download(documents: TaxDocumentRequest[], suffix: string): Promise<void> {
    if (!documents.length) {
      this.message.set('No hay boletas para descargar en esta selección.');
      return;
    }
    await exportTaxDocuments(documents, suffix);
  }

  private async run(action: () => Promise<void>): Promise<void> {
    if (this.busy() || this.disabled()) return;
    this.busy.set(true);
    this.message.set('');
    try {
      await action();
    } catch {
      this.message.set('No fue posible descargar las boletas. Intenta nuevamente.');
    } finally {
      this.busy.set(false);
    }
  }
}
