import type { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Cantidad máxima de destinatarios aceptada por el backend. */
export const MAX_RECEIPT_EMAILS = 5;

/** Motivo por el que una lista de correos no es válida. */
export type EmailListIssue = 'required' | 'tooMany' | 'invalid' | 'duplicate';

/** Resultado de interpretar una lista de correos escrita por el usuario. */
export interface EmailListResult {
  /** Correos normalizados (recortados y en minúsculas). */
  emails: string[];
  /** Primer problema detectado, o `null` si la lista es válida. */
  issue: EmailListIssue | null;
}

const EMAIL_PATTERN = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;

/**
 * Interpreta correos separados por coma, punto y coma o salto de línea.
 * Valida de 1 a 5 correos con formato válido y sin duplicados.
 */
export function parseEmailList(raw: string | null | undefined): EmailListResult {
  const emails = (raw ?? '')
    .split(/[,;\n]/)
    .map((value) => value.trim().toLowerCase())
    .filter((value) => value.length > 0);
  if (emails.length === 0) return { emails, issue: 'required' };
  if (emails.length > MAX_RECEIPT_EMAILS) return { emails, issue: 'tooMany' };
  if (emails.some((email) => email.length > 254 || !EMAIL_PATTERN.test(email))) {
    return { emails, issue: 'invalid' };
  }
  if (new Set(emails).size !== emails.length) return { emails, issue: 'duplicate' };
  return { emails, issue: null };
}

/** Mensaje accesible, en español, para cada problema de la lista de correos. */
export function emailListMessage(issue: EmailListIssue | null): string {
  switch (issue) {
    case 'required':
      return 'Ingresa al menos un correo.';
    case 'tooMany':
      return `Ingresa como máximo ${MAX_RECEIPT_EMAILS} correos.`;
    case 'invalid':
      return 'Revisa el formato: hay un correo inválido.';
    case 'duplicate':
      return 'Hay correos repetidos. Deja cada uno una sola vez.';
    default:
      return '';
  }
}

/** Validador de formularios reactivos para un campo de correos separados por coma. */
export function emailListValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const { issue } = parseEmailList(control.value as string | null);
    return issue ? { emailList: issue } : null;
  };
}
