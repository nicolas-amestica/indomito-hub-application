import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  effect,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ConfirmationService } from 'primeng/api';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Panel } from 'primeng/panel';
import { Select } from 'primeng/select';
import { Tag } from 'primeng/tag';
import { Textarea } from 'primeng/textarea';
import { finalize } from 'rxjs';
import { AuthService } from '../../../../core/auth/auth.service';
import { DocumentPreviewService } from '../../../../shared/documents/services/document-preview.service';
import { insertTemplateVariable } from '../../fn/insert-template-variable';
import type { ContractPaymentMode } from '../../interfaces/contract.interface';
import type {
  ContractTemplateClause,
  ContractTemplateRevision,
  ContractTemplateVariable,
} from '../../interfaces/service-contract-template.interface';
import { ServiceContractTemplateApiService } from '../../services/service-contract-template-api.service';

const TEMPLATE_ID = 'service-contract';

@Component({
  selector: 'app-contract-template-editor',
  imports: [ButtonDirective, DatePipe, FormsModule, InputText, Panel, Select, Tag, Textarea],
  templateUrl: './contract-template-editor.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContractTemplateEditorComponent {
  readonly paymentMode = input.required<ContractPaymentMode>();
  /** Se incrementa cuando otra pestaña cargó plantillas y esta debe releerlas. */
  readonly reloadKey = input(0);
  readonly migrated = output<void>();
  private readonly api = inject(ServiceContractTemplateApiService);
  private readonly auth = inject(AuthService);
  private readonly documentPreview = inject(DocumentPreviewService);
  private readonly confirmations = inject(ConfirmationService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly revisions = signal<ContractTemplateRevision[]>([]);
  protected readonly variables = signal<ContractTemplateVariable[]>([]);
  protected readonly selectedRevisionId = signal('');
  protected readonly clauses = signal<ContractTemplateClause[]>([]);
  protected readonly preamble = signal('');
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly previewing = signal(false);
  protected readonly previewContractId = signal('');
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly canCreate = computed(() => this.auth.canPerform('CONTRACT_MANAGEMENT', 'c'));
  protected readonly canPreview = computed(() => this.auth.canPerform('CONTRACT_MANAGEMENT', 'c'));
  protected readonly canUpdate = computed(() => this.auth.canPerform('CONTRACT_MANAGEMENT', 'u'));
  protected readonly canDelete = computed(() => this.auth.canPerform('CONTRACT_MANAGEMENT', 'd'));
  protected readonly selectedRevision = computed(() =>
    this.revisions().find((item) => item.id === this.selectedRevisionId()),
  );
  protected readonly headVersion = computed(() =>
    Math.max(0, ...this.revisions().map((item) => item.version)),
  );
  protected readonly editable = computed(
    () => this.selectedRevision()?.status !== 'APPROVED' && this.canUpdate(),
  );
  protected readonly revisionOptions = computed(() =>
    this.revisions().map((revision) => ({
      label: `Revisión ${revision.version} · ${revision.status === 'APPROVED' ? 'Publicada' : 'Borrador'}`,
      value: revision.id,
    })),
  );
  protected readonly variableOptions = computed(() => {
    const groups = new Map<string, { label: string; value: string }[]>();
    for (const variable of this.variables()) {
      const items = groups.get(variable.group) ?? [];
      items.push({ label: `${variable.description} · {{${variable.key}}}`, value: variable.key });
      groups.set(variable.group, items);
    }
    return [...groups].map(([label, items]) => ({ label, items }));
  });
  constructor() {
    this.load();
    effect(() => {
      if (this.reloadKey() > 0) untracked(() => this.load());
    });
  }

  protected loadCurrentContent(): void {
    if (!this.canCreate()) {
      this.error.set('No tienes permiso para cargar el contenido vigente.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    this.api
      .migrate()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busy.set(false)),
      )
      .subscribe({
        next: () => {
          this.notice.set('Se cargó el contenido vigente del contrato en todas las modalidades.');
          this.load();
          this.migrated.emit();
        },
        error: (error: unknown) => this.showError(error),
      });
  }

  protected selectRevision(revisionId: string): void {
    this.selectedRevisionId.set(revisionId);
    const revision = this.revisions().find((item) => item.id === revisionId);
    this.clauses.set(this.copyClauses(revision?.clauses ?? []));
    this.preamble.set(revision?.preamble ?? '');
    this.error.set('');
    this.notice.set('');
  }

  protected newDraft(): void {
    this.selectedRevisionId.set('');
    const source = this.revisions()[0];
    this.clauses.set(this.copyClauses(source?.clauses ?? []));
    this.preamble.set(source?.preamble ?? '');
    this.error.set('');
    this.notice.set('Nuevo borrador preparado. Guarda para crear la primera revisión.');
  }

  protected updateClause(index: number, field: 'title' | 'content', value: string): void {
    this.clauses.update((clauses) =>
      clauses.map((clause, clauseIndex) =>
        clauseIndex === index ? { ...clause, [field]: value } : clause,
      ),
    );
  }

  protected addClause(): void {
    const order = this.clauses().length + 1;
    this.clauses.update((clauses) => [
      ...clauses,
      { id: `clause-${String(order).padStart(2, '0')}`, order, title: '', content: '' },
    ]);
  }

  protected removeClause(index: number): void {
    this.clauses.update((clauses) =>
      clauses
        .filter((_, clauseIndex) => clauseIndex !== index)
        .map((clause, clauseIndex) => ({ ...clause, order: clauseIndex + 1 })),
    );
  }

  protected insertVariable(index: number, variableKey: string, textarea: HTMLTextAreaElement): void {
    if (!variableKey) return;
    const clause = this.clauses()[index];
    const result = insertTemplateVariable(
      clause.content,
      variableKey,
      textarea.selectionStart,
      textarea.selectionEnd,
    );
    this.updateClause(index, 'content', result.content);
    queueMicrotask(() => {
      textarea.focus();
      textarea.setSelectionRange(result.cursor, result.cursor);
    });
  }

  protected insertPreambleVariable(variableKey: string, textarea: HTMLTextAreaElement): void {
    if (!variableKey) return;
    const result = insertTemplateVariable(
      this.preamble(),
      variableKey,
      textarea.selectionStart,
      textarea.selectionEnd,
    );
    this.preamble.set(result.content);
    queueMicrotask(() => {
      textarea.focus();
      textarea.setSelectionRange(result.cursor, result.cursor);
    });
  }

  protected save(): void {
    const validationError = this.validate();
    if (validationError) {
      this.error.set(validationError);
      return;
    }
    const request = {
      templateId: TEMPLATE_ID,
      paymentMode: this.paymentMode(),
      preamble: this.preamble(),
      clauses: this.clauses().map((clause, index) => ({ ...clause, order: index + 1 })),
      headVersion: this.headVersion(),
    };
    const operation = this.revisions().length === 0 ? this.api.create(request) : this.api.update(request);
    this.run(operation, 'La revisión se guardó como borrador.');
  }

  protected preview(): void {
    if (!this.canPreview()) {
      this.error.set('No tienes permiso para generar vistas previas.');
      return;
    }
    const revision = this.selectedRevision();
    const contractId = this.previewContractId().trim();
    if (!revision) {
      this.error.set('Selecciona una revisión para previsualizar.');
      return;
    }
    if (!contractId) {
      this.error.set('Ingresa el código de un contrato existente para generar la vista previa.');
      return;
    }
    this.previewing.set(true);
    this.error.set('');
    this.api
      .preview(TEMPLATE_ID, revision.id, { contractId })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.previewing.set(false)),
      )
      .subscribe({
        next: (pdf) => {
          this.documentPreview.open({
            title: `Vista previa · Revisión ${revision.version}`,
            description: `Contrato ${contractId}`,
            documents: [
              {
                name: 'plantilla-contrato-borrador.pdf',
                mimeType: 'application/pdf',
                source: pdf,
              },
            ],
          });
        },
        error: (error: unknown) => this.showError(error),
      });
  }

  protected publish(): void {
    const revision = this.selectedRevision();
    if (!revision || revision.status !== 'DRAFT') return;
    this.confirmations.confirm({
      header: 'Publicar revisión',
      message: 'La revisión quedará disponible para nuevos contratos y no podrá editarse.',
      icon: 'icon-[tabler--alert-triangle] size-5',
      acceptLabel: 'Publicar',
      rejectLabel: 'Cancelar',
      accept: () => this.run(this.api.approve(TEMPLATE_ID, revision.id), 'Revisión publicada.'),
    });
  }

  protected deleteDraft(): void {
    const revision = this.selectedRevision();
    if (!revision || revision.status !== 'DRAFT') return;
    this.confirmations.confirm({
      header: 'Eliminar borrador',
      message: 'Esta acción no se puede deshacer.',
      icon: 'icon-[tabler--trash] size-5',
      acceptLabel: 'Eliminar',
      rejectLabel: 'Cancelar',
      acceptButtonProps: { severity: 'danger' },
      accept: () => {
        this.busy.set(true);
        this.api
          .delete(TEMPLATE_ID, revision.id)
          .pipe(
            takeUntilDestroyed(this.destroyRef),
            finalize(() => this.busy.set(false)),
          )
          .subscribe({
            next: () => {
              this.notice.set('Borrador eliminado.');
              this.load();
            },
            error: (error: unknown) => this.showError(error),
          });
      },
    });
  }

  private load(): void {
    this.loading.set(true);
    this.error.set('');
    this.api
      .list(TEMPLATE_ID)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (revisions) => {
          const scoped = revisions
            .filter((revision) => revision.paymentMode === this.paymentMode())
            .sort((a, b) => b.version - a.version);
          this.revisions.set(scoped);
          const selected = scoped.find((item) => item.id === this.selectedRevisionId()) ?? scoped[0];
          this.selectedRevisionId.set(selected?.id ?? '');
          this.clauses.set(this.copyClauses(selected?.clauses ?? []));
          this.preamble.set(selected?.preamble ?? '');
        },
        error: (error: unknown) => this.showError(error),
      });
    if (this.variables().length === 0) {
      this.api
        .variables()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: ({ variables }) => this.variables.set(variables),
          error: (error: unknown) => this.showError(error),
        });
    }
  }

  private run(
    operation: ReturnType<ServiceContractTemplateApiService['create']>,
    successMessage: string,
  ): void {
    this.busy.set(true);
    this.error.set('');
    operation
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busy.set(false)),
      )
      .subscribe({
        next: (revision) => {
          this.selectedRevisionId.set(revision.id);
          this.notice.set(successMessage);
          this.load();
        },
        error: (error: unknown) => this.showError(error),
      });
  }

  private validate(): string {
    if (this.clauses().length === 0) return 'Agrega al menos una cláusula.';
    if (this.clauses().some((clause) => !clause.id.trim() || !clause.content.trim())) {
      return 'Cada cláusula requiere identificador y contenido.';
    }
    return '';
  }

  private showError(error: unknown): void {
    if (error instanceof HttpErrorResponse && error.status === 409) {
      this.error.set('Conflicto de concurrencia: otra persona modificó esta plantilla. Recarga la modalidad antes de guardar.');
      return;
    }
    const backendMessage =
      error instanceof HttpErrorResponse && typeof error.error?.message === 'string'
        ? error.error.message
        : '';
    this.error.set(backendMessage || 'No se pudo completar la operación. Revisa los datos e inténtalo nuevamente.');
  }

  private copyClauses(clauses: readonly ContractTemplateClause[]): ContractTemplateClause[] {
    return [...clauses].sort((a, b) => a.order - b.order).map((clause) => ({ ...clause }));
  }
}
