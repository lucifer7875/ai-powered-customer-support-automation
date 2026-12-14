import { makeUser } from '~/shared/test/auth';

import { can, loginHref, safeRedirectPath } from './auth';

describe('auth › safeRedirectPath', () => {
  it.each([
    ['/tickets', '/tickets'],
    ['/tickets/42?tab=reply#notes', '/tickets/42?tab=reply#notes'],
    ['/kb', '/kb'],
  ])('should keep the internal path %s', (value, expected) => {
    expect(safeRedirectPath(value)).toBe(expected);
  });

  it.each([
    null,
    '',
    'tickets',
    'https://evil.example/phish',
    '//evil.example/phish',
    '/\\evil.example',
    'javascript:alert(1)',
    '/login',
    '/login?redirectTo=%2Fkb',
    '/reset-password?token=abc',
  ])('should fall back to the home page for %s', (value) => {
    expect(safeRedirectPath(value)).toBe('/dashboard');
  });
});

describe('auth › loginHref', () => {
  it('should carry the page to come back to', () => {
    expect(loginHref('/tickets?page=2')).toBe('/login?redirectTo=%2Ftickets%3Fpage%3D2');
  });

  it('should leave out redirectTo for the home page and unsafe paths', () => {
    expect(loginHref('/dashboard')).toBe('/login');
    expect(loginHref('//evil.example')).toBe('/login');
  });
});

describe('auth › can', () => {
  it('should check the permission list of the user', () => {
    const viewer = makeUser(['tickets.view']);

    expect(can(viewer, 'tickets.view')).toBe(true);
    expect(can(viewer, 'tickets.delete')).toBe(false);
    expect(can(undefined, 'tickets.view')).toBe(false);
  });
});
