import { Pipe, type PipeTransform } from '@angular/core';
import { CHARGE_TYPE_LABELS } from '../constants/charge-types';
import type { ChargeType } from '../interfaces/program.interface';

/** Presenta el tipo de cobro con la etiqueta en español del formulario. */
@Pipe({ name: 'chargeTypeLabel' })
export class ChargeTypeLabelPipe implements PipeTransform {
  transform(chargeType: ChargeType): string {
    return CHARGE_TYPE_LABELS[chargeType];
  }
}
