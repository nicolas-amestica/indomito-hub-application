import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  untracked,
} from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonDirective } from 'primeng/button';
import { InputNumber } from 'primeng/inputnumber';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { Panel } from 'primeng/panel';
import { Textarea } from 'primeng/textarea';
import { DateOnlyPickerComponent } from '../../../../shared/date-only/date-only-picker.component';
import { todayDateOnly } from '../../../../shared/date-only/date-only';
import { cashReferenceValidator } from '../../fn/cash-reference';
import { emailListMessage, emailListValidator, parseEmailList } from '../../fn/email-list';
import type {
  CashRecordOperation,
  CollectionAccount,
} from '../../interfaces/collection-account.interface';
import type {
  ManualCashDepositDraft,
  ManualCashPaymentDraft,
} from '../../interfaces/manual-cash.interface';

/**
 * Panel de cobranza manual (efectivo) para cuentas de pago `MANUAL`.
 * Presentacional: valida y emite los datos; la página ejecuta la operación.
 */
@Component({
  selector: 'app-manual-cash-panel',
  imports: [
    CurrencyPipe,
    ReactiveFormsModule,
    ButtonDirective,
    InputNumber,
    InputText,
    Message,
    Panel,
    Textarea,
    DateOnlyPickerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './manual-cash-panel.component.html',
})
export class ManualCashPanelComponent {
  /** Cuenta MANUAL a mostrar. */
  readonly account = input.required<CollectionAccount>();
  /** Operación en curso. */
  readonly busy = input(false);
  /** Operación fallida pendiente de reintento idempotente; bloquea la edición. */
  readonly pendingOperation = input<CashRecordOperation | null>(null);

  readonly recordInstallment = output<ManualCashPaymentDraft>();
  readonly recordDeposit = output<ManualCashDepositDraft>();

  protected readonly today = new Date();

  protected readonly nextInstallment = computed(() => {
    const items = this.account().installments;
    const index = items.findIndex((q) => q.original - q.discount - q.cancelled - q.paid > 0);
    if (index < 0) return null;
    const q = items[index];
    return {
      number: index + 1,
      dueDate: q.dueDate,
      amount: q.original - q.discount - q.cancelled - q.paid,
    };
  });
  protected readonly installmentsOutstanding = computed(() =>
    this.account().installments.reduce(
      (sum, q) => sum + Math.max(0, q.original - q.discount - q.cancelled - q.paid),
      0,
    ),
  );
  protected readonly depositPending = computed(() =>
    Math.max(0, this.account().depositAgreed - this.account().depositReceived),
  );
  protected readonly total = computed(
    () =>
      this.account().depositAgreed +
      this.account().installments.reduce(
        (sum, q) => sum + q.original - q.discount - q.cancelled,
        0,
      ),
  );
  protected readonly balance = computed(
    () => this.depositPending() + this.installmentsOutstanding(),
  );

  protected readonly installmentForm = this.buildForm();
  protected readonly depositForm = this.buildForm(true);

  constructor() {
    effect(() => {
      void this.account().version;
      untracked(() => {
        if (this.pendingOperation()) return;
        this.resetForm(this.installmentForm);
        this.resetForm(this.depositForm);
      });
    });
    effect(() => {
      const pending = this.pendingOperation();
      untracked(() => {
        for (const form of [this.installmentForm, this.depositForm]) {
          if (pending) form.disable({ emitEvent: false });
          else form.enable({ emitEvent: false });
        }
      });
    });
  }

  /** Mensaje de error de correos, visible solo tras tocar el campo. */
  protected emailsError(form: FormGroup): string {
    const control = form.controls['emails'];
    return control.touched && control.invalid
      ? emailListMessage(parseEmailList(control.value).issue)
      : '';
  }

  protected invalid(form: FormGroup, name: string): boolean {
    const control = form.controls[name];
    return control.touched && control.invalid;
  }

  protected submitInstallment(): void {
    if (this.busy()) return;
    const form = this.installmentForm;
    form.markAllAsTouched();
    if (form.invalid || !this.nextInstallment()) return;
    this.recordInstallment.emit(this.draft(form));
  }

  protected submitDeposit(): void {
    if (this.busy()) return;
    const form = this.depositForm;
    form.markAllAsTouched();
    if (form.invalid || this.depositPending() <= 0) return;
    const amount = Number(form.getRawValue()['amount']);
    if (!Number.isSafeInteger(amount) || amount <= 0 || amount > this.depositPending()) {
      form.controls['amount'].setErrors({ amountRange: true });
      return;
    }
    this.recordDeposit.emit({ ...this.draft(form), amount });
  }

  private draft(form: FormGroup): ManualCashPaymentDraft {
    const raw = form.getRawValue() as Record<string, string>;
    return {
      effectiveDate: raw['effectiveDate'],
      reference: raw['reference'].trim(),
      reason: raw['reason'].trim(),
      emails: parseEmailList(raw['emails']).emails,
    };
  }

  private resetForm(form: FormGroup): void {
    form.reset({
      effectiveDate: todayDateOnly(),
      reference: '',
      reason: '',
      emails: '',
      amount: null,
    });
  }

  private buildForm(withAmount = false): FormGroup {
    const controls: Record<string, FormControl> = {
      effectiveDate: new FormControl(todayDateOnly(), {
        nonNullable: true,
        validators: [Validators.required, Validators.pattern(/^\d{4}-\d{2}-\d{2}$/)],
      }),
      reference: new FormControl('', { nonNullable: true, validators: [cashReferenceValidator] }),
      reason: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.minLength(5), Validators.maxLength(500)],
      }),
      emails: new FormControl('', { nonNullable: true, validators: [emailListValidator()] }),
    };
    if (withAmount) {
      controls['amount'] = new FormControl<number | null>(null, {
        validators: [Validators.required, Validators.min(1)],
      });
    }
    return new FormGroup(controls);
  }
}
