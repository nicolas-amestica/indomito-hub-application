import { HttpErrorResponse } from '@angular/common/http';
import { MFA_ERROR_MESSAGES, MFA_FALLBACK_ERROR } from '../constants/mfa.constants';
import { formatManualKey } from './format-manual-key';
import { isCompleteCode } from './is-complete-code';
import { mfaErrorMessage } from './mfa-error-message';
import { normalizePastedCode } from './normalize-pasted-code';
import { recoveryCodesText } from './recovery-codes-text';

describe('mfaErrorMessage', () => {
  it('traduce el código del backend sin mostrar su mensaje', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: { error: { code: 'INVALID_MFA_CODE', message: 'detalle interno' } },
    });
    expect(mfaErrorMessage(error)).toBe(MFA_ERROR_MESSAGES['INVALID_MFA_CODE']);
    expect(mfaErrorMessage(error)).not.toContain('detalle interno');
  });

  it('usa el respaldo ante un código desconocido o un error sin envelope', () => {
    expect(mfaErrorMessage(new HttpErrorResponse({ status: 500 }))).toBe(MFA_FALLBACK_ERROR);
    expect(mfaErrorMessage(new Error('x'), 'propio')).toBe('propio');
  });
});

describe('isCompleteCode', () => {
  it.each(['000000', '123456'])('acepta %s', (code) => expect(isCompleteCode(code)).toBe(true));
  it.each(['', '12345', '1234567', '12345a', ' 12345', null, undefined])('rechaza %j', (code) =>
    expect(isCompleteCode(code)).toBe(false),
  );
});

describe('formatManualKey', () => {
  it('agrupa de a cuatro caracteres', () => {
    expect(formatManualKey('GEZDGNBVGY3TQOJQ')).toBe('GEZD GNBV GY3T QOJQ');
    expect(formatManualKey('ABCDEFG')).toBe('ABCD EFG');
    expect(formatManualKey('')).toBe('');
  });
});

describe('recoveryCodesText', () => {
  it('incluye cada código y la fecha', () => {
    const text = recoveryCodesText(
      ['AAAA-BBBB-CCCC', 'DDDD-EEEE-FFFF'],
      new Date('2026-02-03T10:00:00Z'),
    );
    expect(text).toContain('AAAA-BBBB-CCCC');
    expect(text).toContain('DDDD-EEEE-FFFF');
    expect(text).toContain('Generados: 2026-02-03');
  });
});

describe('normalizePastedCode', () => {
  it.each([
    ['123456', '123456'],
    ['123 456', '123456'],
    ['123\u00a0456', '123456'],
    ['123-456', '123456'],
    [' 123 456\n', '123456'],
    ['Código: 123456', '123456'],
    ['000 000', '000000'],
  ])('«%s» -> %s', (text, expected) => expect(normalizePastedCode(text, 6)).toBe(expected));

  it.each(['', '12345', '1234567', '12 34 5', 'abcdef', '123 456 789', null, undefined])(
    'rechaza %j por no tener exactamente 6 dígitos',
    (text) => expect(normalizePastedCode(text, 6)).toBeNull(),
  );
});
