import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core';
import { Button, ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';

import { ClpAmountPipe } from '../../../../shared/formatting/clp-amount.pipe';
import { CHARGE_TYPE_LABELS } from '../../constants/charge-types';
import { exchangeRateSourceLabel } from '../../fn/fn-exchange-rate-source';
import type { EffectiveRates, Program } from '../../interfaces/program.interface';
import { FallbackRatesNoticeComponent } from '../fallback-rates-notice/fallback-rates-notice.component';

/** Previsualización presentacional construida exclusivamente desde el estado local. */
@Component({
  selector: 'app-preview-dialog',
  imports: [
    DatePipe,
    DecimalPipe,
    Button,
    ButtonDirective,
    Dialog,
    ClpAmountPipe,
    FallbackRatesNoticeComponent,
  ],
  templateUrl: './preview-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PreviewDialogComponent {
  readonly visible = model(false);
  readonly program = input.required<Program>();
  readonly effectiveRates = input.required<EffectiveRates>();
  readonly fallbackDate = input<string | null>(null);
  readonly excelLoading = input(false);
  readonly pdfLoading = input(false);
  readonly saveLoading = input(false);
  readonly favoriteAvailable = input(true);

  readonly excelRequested = output<void>();
  readonly pdfRequested = output<void>();
  readonly favoriteRequested = output<void>();

  protected readonly chargeTypeLabels = CHARGE_TYPE_LABELS;
  protected readonly exchangeRateSourceLabel = exchangeRateSourceLabel;
}
