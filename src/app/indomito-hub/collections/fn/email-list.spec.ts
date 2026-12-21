import { FormControl } from '@angular/forms';
import { describe, expect, it } from 'vitest';
import { emailListMessage, emailListValidator, parseEmailList } from './email-list';

describe('parseEmailList', () => {
  it('normaliza y acepta de uno a cinco correos', () => {
    expect(parseEmailList(' A@x.cl , b@x.cl;c@x.cl\nd@x.cl ')).toEqual({
      emails: ['a@x.cl', 'b@x.cl', 'c@x.cl', 'd@x.cl'],
      issue: null,
    });
    expect(parseEmailList('solo@x.cl').issue).toBeNull();
  });

  it('rechaza vacío, más de cinco, inválidos y duplicados', () => {
    expect(parseEmailList('').issue).toBe('required');
    expect(parseEmailList(' , ,').issue).toBe('required');
    expect(parseEmailList(null).issue).toBe('required');
    expect(parseEmailList('1@x.cl,2@x.cl,3@x.cl,4@x.cl,5@x.cl,6@x.cl').issue).toBe('tooMany');
    expect(parseEmailList('a@x.cl,malo').issue).toBe('invalid');
    expect(parseEmailList('a@x,b@x.cl').issue).toBe('invalid');
    expect(parseEmailList('a@x.cl, A@X.cl').issue).toBe('duplicate');
  });

  it('entrega mensajes accesibles por problema', () => {
    expect(emailListMessage(null)).toBe('');
    for (const issue of ['required', 'tooMany', 'invalid', 'duplicate'] as const) {
      expect(emailListMessage(issue)).not.toBe('');
    }
  });
});

describe('emailListValidator', () => {
  it('marca el control con el motivo', () => {
    const validator = emailListValidator();
    expect(validator(new FormControl('a@x.cl'))).toBeNull();
    expect(validator(new FormControl('a@x.cl,a@x.cl'))).toEqual({ emailList: 'duplicate' });
    expect(validator(new FormControl(''))).toEqual({ emailList: 'required' });
  });
});
