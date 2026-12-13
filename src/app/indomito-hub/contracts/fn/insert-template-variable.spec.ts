import { insertTemplateVariable } from './insert-template-variable';

describe('insertTemplateVariable', () => {
  it('inserts at the cursor and replaces a selection', () => {
    expect(insertTemplateVariable('Saldo: .', 'payments.groupBalance', 7)).toEqual({
      content: 'Saldo: {{payments.groupBalance}}.',
      cursor: 32,
    });
    expect(insertTemplateVariable('abc DEF ghi', 'payments.totalGroup', 4, 7).content).toBe(
      'abc {{payments.totalGroup}} ghi',
    );
  });
});
