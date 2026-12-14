import type { FieldErrors } from 'react-hook-form';

import { errorMessages, validationMessages } from '~/shared/constants/messages';
import {
  matchesField,
  maxChars,
  PASSWORD_POLICY_MESSAGE,
  PASSWORD_RULES,
  rules,
  showFirstError,
} from '~/shared/lib/validation';

describe('validation › rules.email', () => {
  it.each(['asha@example.com', 'a.b+c@sub.example.co'])('should accept %s', (email) => {
    expect(rules.email.pattern.value.test(email)).toBe(true);
  });

  it.each(['asha', 'asha@', '@example.com', 'a b@example.com'])('should reject %s', (email) => {
    expect(rules.email.pattern.value.test(email)).toBe(false);
  });
});

describe('validation › admin password policy', () => {
  const { policy } = rules.password.validate;

  it.each(['Passw0rd!', 'Acme@2026', 'aB3#aB3#'])('should accept %s', (pw) => {
    expect(policy(pw)).toBe(true);
  });

  it.each([
    ['too short', 'aB3#'],
    ['more than 15 characters', 'Passw0rd!Passw0rd'], // pragma: allowlist secret
    ['no uppercase', 'passw0rd!'],
    ['no lowercase', 'PASSW0RD!'],
    ['no number', 'Password!'],
    ['no special character', 'Passw0rd1'],
  ])('should reject a password with %s', (_case, pw) => {
    expect(policy(pw)).toBe(PASSWORD_POLICY_MESSAGE);
  });

  it('should report each rule separately for the checklist', () => {
    const met = PASSWORD_RULES.filter((rule) => rule.test('acme@Adm')).map((rule) => rule.key);
    expect(met).toEqual(['length', 'upper', 'lower', 'special']);
  });
});

describe('validation › matchesField', () => {
  const confirm = matchesField<{ password: string; confirm: string }>('password', 'No match');

  it('should pass when values are equal and fail otherwise', () => {
    expect(confirm('Passw0rd', { password: 'Passw0rd', confirm: 'Passw0rd' })).toBe(true);
    expect(confirm('Passw0rd!', { password: 'Passw0rd', confirm: 'Passw0rd!' })).toBe('No match');
  });
});

describe('validation › showFirstError', () => {
  interface V {
    a: string;
    b: string;
    c: string;
  }
  const error = { type: 'required', message: 'x' };

  it('should keep only the first invalid field in form order', () => {
    const clearErrors = vi.fn();
    const errors: FieldErrors<V> = { c: error, b: error };
    void showFirstError<V>({ clearErrors }, ['a', 'b', 'c'])(errors);
    expect(clearErrors).toHaveBeenCalledWith(['a', 'c']);
  });

  it('should do nothing when no listed field has an error', () => {
    const clearErrors = vi.fn();
    void showFirstError<V>({ clearErrors }, ['a', 'b'])({});
    expect(clearErrors).not.toHaveBeenCalled();
  });
});

describe('messages', () => {
  it('should build the shared dynamic messages', () => {
    expect(validationMessages.required('Name')).toBe('Name is required');
    expect(validationMessages.lengthBetween(2, 80)).toBe('Use 2-80 characters');
    expect(maxChars(40)).toEqual({ value: 40, message: 'Use at most 40 characters' });
    expect(errorMessages.couldNotLoad('banners')).toBe("Couldn't load banners");
    expect(errorMessages.notFound('Product')).toBe('Product not found');
  });
});
