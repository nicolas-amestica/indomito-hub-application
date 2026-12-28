import { HttpErrorResponse } from '@angular/common/http';
import { apiErrorCode } from './api-error-code';

describe('apiErrorCode', () => {
  it('lee el código del envelope anidado de identidad', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: { error: { code: 'INVALID_MFA_CODE', message: 'x' } },
    });
    expect(apiErrorCode(error)).toBe('INVALID_MFA_CODE');
  });

  it('lee el código del envelope plano del resto de servicios', () => {
    const error = new HttpErrorResponse({ status: 400, error: { code: 'VALIDATION_ERROR' } });
    expect(apiErrorCode(error)).toBe('VALIDATION_ERROR');
  });

  it.each([null, undefined, 'texto', 42, {}, { error: null }, { error: { code: 7 } }])(
    'devuelve undefined para %j',
    (error) => {
      expect(apiErrorCode(error)).toBeUndefined();
      expect(apiErrorCode({ error })).toBeUndefined();
    },
  );
});
