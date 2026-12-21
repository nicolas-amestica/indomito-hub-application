import type { AbstractControl, ValidationErrors } from '@angular/forms';

/**
 * Valida el N.º de recibo físico: es opcional, pero si se informa debe tener entre 5 y 150
 * caracteres sin espacios al inicio ni al final (regla del backend).
 */
export function cashReferenceValidator(control: AbstractControl): ValidationErrors | null {
  const value = String(control.value ?? '');
  if (value === '') return null;
  if (value.trim() !== value || value.length < 5 || value.length > 150) {
    return { cashReference: true };
  }
  return null;
}
