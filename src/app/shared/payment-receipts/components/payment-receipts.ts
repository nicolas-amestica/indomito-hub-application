import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { InputText } from 'primeng/inputtext';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ButtonDirective } from 'primeng/button';
import { Panel } from 'primeng/panel';
import { Dialog } from 'primeng/dialog';
import { Tag } from 'primeng/tag';
import { Textarea } from 'primeng/textarea';
import { Message } from 'primeng/message';
import { ReceiptApi } from '../services/receipt-api';
import { safeReceiptUrl } from '../fn/safe-receipt-url';
import type {
  ReceiptDeliveryView,
  ReceiptMultiDeliveryRequest,
  ReceiptScope,
  ReceiptVoidRequest,
  ReceiptView,
} from '../interfaces/receipt.interface';
import { emailListMessage, emailListValidator, parseEmailList } from '../fn/email-list';
import { deliveryPresentation } from '../fn/receipt-delivery-label';
import { receiptEmailForm } from '../fn/receipt-email-form';
import { newUlid } from '../../fn/new-ulid';

@Component({
  selector: 'app-payment-receipts',
  imports: [
    CurrencyPipe,
    DatePipe,
    ButtonDirective,
    Panel,
    Message,
    ReactiveFormsModule,
    InputText,
    Dialog,
    Tag,
    Textarea,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './payment-receipts.html',
})
export class PaymentReceipts {
  readonly accountId = input('');
  readonly tripId = input('');
  /** Habilita la anulación de pagos en efectivo (solo cuentas de pago manual). */
  readonly allowVoid = input(false);
  /** Versión vigente de la cuenta; la anulación la exige para detectar cambios concurrentes. */
  readonly accountVersion = input(0);
  /** Se emite tras anular un pago, para que la página recargue la cuenta. */
  readonly voided = output<void>();
  private readonly api = inject(ReceiptApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly scopeKey = computed(() => `${this.accountId()}|${this.tripId()}`);
  protected readonly view = linkedSignal<string, ReceiptView>({
    source: this.scopeKey,
    computation: () => ({ items: [], cursor: '', loaded: false, busy: false, error: '', url: '' }),
  });
  protected readonly delivery = linkedSignal<string, ReceiptDeliveryView>({
    source: this.scopeKey,
    computation: () => ({ receiptId: '', request: null, busy: false, queued: false, error: '' }),
  });
  protected readonly emailForm = linkedSignal({
    source: this.scopeKey,
    computation: () => receiptEmailForm(),
  });
  /** Reenvío de comprobantes en efectivo a varios correos. */
  protected readonly cashResend = linkedSignal<
    string,
    {
      receiptId: string;
      request: ReceiptMultiDeliveryRequest | null;
      busy: boolean;
      result: string;
      error: string;
    }
  >({
    source: this.scopeKey,
    computation: () => ({ receiptId: '', request: null, busy: false, result: '', error: '' }),
  });
  protected readonly cashEmails = linkedSignal({
    source: this.scopeKey,
    computation: () =>
      new FormControl('', { nonNullable: true, validators: [emailListValidator()] }),
  });
  /** Anulación de un pago en efectivo con motivo obligatorio. */
  protected readonly voidFlow = linkedSignal<
    string,
    { receiptId: string; request: ReceiptVoidRequest | null; busy: boolean; error: string }
  >({
    source: this.scopeKey,
    computation: () => ({ receiptId: '', request: null, busy: false, error: '' }),
  });
  protected readonly voidReason = linkedSignal({
    source: this.scopeKey,
    computation: () =>
      new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.minLength(5), Validators.maxLength(500)],
      }),
  });
  protected readonly deliveryPresentation = deliveryPresentation;
  private expiryTimer?: ReturnType<typeof setTimeout>;
  constructor() {
    this.destroyRef.onDestroy(() => clearTimeout(this.expiryTimer));
  }
  protected selectResend(id: string): void {
    if (this.delivery().busy || this.delivery().request) return;
    this.emailForm().reset();
    this.delivery.set({ receiptId: id, request: null, busy: false, queued: false, error: '' });
  }
  /** Mensaje de error de la lista de correos, visible solo tras tocar el campo. */
  protected emailListIssue(): string {
    const control = this.cashEmails();
    return control.touched && control.invalid
      ? emailListMessage(parseEmailList(control.value).issue)
      : '';
  }

  protected openCashResend(id: string): void {
    if (this.cashResend().busy) return;
    this.cashEmails().reset('');
    this.cashEmails().enable();
    this.cashResend.set({ receiptId: id, request: null, busy: false, result: '', error: '' });
  }

  protected closeCashResend(): void {
    if (this.cashResend().busy) return;
    this.cashResend.set({ receiptId: '', request: null, busy: false, result: '', error: '' });
  }

  protected submitCashResend(): void {
    const state = this.cashResend();
    if (state.busy || !state.receiptId || state.result) return;
    const control = this.cashEmails();
    if (!state.request && control.invalid) {
      control.markAsTouched();
      return;
    }
    const scope = this.scope();
    if (!scope) return;
    const key = this.scopeKey();
    const request = state.request ?? {
      commandId: newUlid(),
      emails: parseEmailList(control.value).emails,
    };
    control.disable();
    this.cashResend.update((v) => ({ ...v, request, busy: true, error: '' }));
    this.api
      .resend(scope, state.receiptId, request)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          if (key !== this.scopeKey()) return;
          const count = result.deliveryIds?.length ?? request.emails.length;
          this.cashResend.update((v) => ({
            ...v,
            busy: false,
            request: null,
            result: `Reenvío solicitado a ${count} ${count === 1 ? 'destinatario' : 'destinatarios'}. Revisa el estado de entrega en la lista.`,
          }));
          this.load();
        },
        error: (error: { status?: number }) => {
          if (key !== this.scopeKey()) return;
          this.cashResend.update((v) => ({
            ...v,
            busy: false,
            error:
              error?.status === 409
                ? 'Este comprobante está anulado y no puede reenviarse.'
                : 'No pudimos confirmar el reenvío. Reintenta la misma solicitud.',
          }));
        },
      });
  }

  protected openVoid(id: string): void {
    if (this.voidFlow().busy) return;
    this.voidReason().reset('');
    this.voidReason().enable();
    this.voidFlow.set({ receiptId: id, request: null, busy: false, error: '' });
  }

  protected closeVoid(): void {
    if (this.voidFlow().busy) return;
    this.voidFlow.set({ receiptId: '', request: null, busy: false, error: '' });
  }

  protected confirmVoid(): void {
    const state = this.voidFlow();
    const accountId = this.accountId();
    if (state.busy || !state.receiptId || !accountId) return;
    const control = this.voidReason();
    if (!state.request && control.invalid) {
      control.markAsTouched();
      return;
    }
    const key = this.scopeKey();
    const request = state.request ?? {
      commandId: newUlid(),
      version: this.accountVersion(),
      operation: 'VOID_CASH_PAYMENT' as const,
      reason: control.value.trim(),
      receiptId: state.receiptId,
    };
    control.disable();
    this.voidFlow.update((v) => ({ ...v, request, busy: true, error: '' }));
    this.api
      .voidCash(accountId, request)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          if (key !== this.scopeKey()) return;
          this.voidFlow.set({ receiptId: '', request: null, busy: false, error: '' });
          this.voided.emit();
          this.load();
        },
        error: (error: { status?: number; error?: { message?: string } }) => {
          if (key !== this.scopeKey()) return;
          const detail = (error?.error?.message ?? '').toLowerCase();
          let message =
            'No pudimos confirmar la anulación. Reintenta la misma solicitud; si persiste, recarga la cuenta.';
          if (error?.status === 409) {
            message = detail.includes('boleta')
              ? 'No se puede anular: la boleta de este pago ya fue emitida o registrada.'
              : detail.includes('anulado')
                ? 'Este pago ya fue anulado.'
                : 'La cuenta cambió desde que la abriste. Recarga la página y vuelve a intentar.';
          } else if (error?.status === 400) {
            message = 'Revisa el motivo (mínimo 5 caracteres) e inténtalo nuevamente.';
          }
          this.voidFlow.update((v) => ({ ...v, busy: false, error: message }));
          if (error?.status === 409 || error?.status === 400) {
            control.enable();
            this.voidFlow.update((v) => ({ ...v, request: null }));
          }
        },
      });
  }

  protected resend(): void {
    if (this.delivery().busy || !this.delivery().receiptId || this.delivery().queued) return;
    const form = this.emailForm();
    if (!this.delivery().request && form.invalid) {
      form.markAllAsTouched();
      return;
    }
    const scope = this.scope();
    if (!scope) return;
    const key = this.scopeKey();
    const request = this.delivery().request ?? {
      commandId: newUlid(),
      email: form.controls.email.value.trim(),
    };
    const id = this.delivery().receiptId;
    form.disable();
    this.delivery.update((v) => ({ ...v, request, busy: true, error: '' }));
    this.api
      .resend(scope, id, request)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          if (key !== this.scopeKey()) return;
          this.delivery.update((v) => ({ ...v, busy: false, queued: true, request: null }));
          form.enable();
        },
        error: () => {
          if (key !== this.scopeKey()) return;
          this.delivery.update((v) => ({
            ...v,
            busy: false,
            error:
              'No pudimos confirmar el reenvío. Reintenta esta misma solicitud. El PDF debe estar disponible.',
          }));
        },
      });
  }
  protected load(more = false): void {
    if (this.view().busy) return;
    const scope = this.scope();
    if (!scope) return;
    const key = this.scopeKey();
    this.view.update((v) => ({ ...v, busy: true, error: '', url: '' }));
    this.api
      .list(scope, more ? this.view().cursor : '')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          if (key !== this.scopeKey()) return;
          this.view.update((v) => ({
            ...v,
            items: more ? [...v.items, ...page.items] : page.items,
            cursor: page.nextCursor ?? '',
            loaded: true,
            busy: false,
          }));
        },
        error: () => this.fail(key, 'No pudimos consultar los comprobantes. Intenta nuevamente.'),
      });
  }
  protected download(id: string): void {
    if (this.view().busy) return;
    const scope = this.scope();
    if (!scope) return;
    const key = this.scopeKey();
    this.view.update((v) => ({ ...v, busy: true, error: '', url: '' }));
    this.api
      .download(scope, id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          if (key !== this.scopeKey()) return;
          const url = safeReceiptUrl(result.url);
          if (!url || !Number.isFinite(result.expiresIn) || result.expiresIn <= 0) {
            this.fail(key, 'No pudimos preparar un enlace seguro. Intenta nuevamente.');
            return;
          }
          this.view.update((v) => ({ ...v, busy: false, url }));
          clearTimeout(this.expiryTimer);
          this.expiryTimer = setTimeout(
            () => {
              if (key === this.scopeKey()) this.view.update((v) => ({ ...v, url: '' }));
            },
            Math.min(120, result.expiresIn) * 1000,
          );
        },
        error: () =>
          this.fail(
            key,
            'El PDF todavía no está disponible o no pudo descargarse. Intenta nuevamente más tarde.',
          ),
      });
  }
  private scope(): ReceiptScope | null {
    if (this.tripId()) return { tripId: this.tripId() };
    if (this.accountId()) return { accountId: this.accountId() };
    this.view.update((v) => ({
      ...v,
      error: 'Selecciona una cuenta o gira para gestionar sus comprobantes.',
      url: '',
    }));
    return null;
  }
  private fail(key: string, error: string): void {
    if (key === this.scopeKey()) this.view.update((v) => ({ ...v, busy: false, error, url: '' }));
  }
}
