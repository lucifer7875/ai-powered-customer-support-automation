import { ApiError, applyFieldErrors, parseError } from './errors';

describe('errors › parseError', () => {
  it('should keep code, message, field errors and request ID from an ApiError', () => {
    const error = new ApiError('Email is taken', 'CONFLICT', { email: 'Email is taken' }, 'req-1');
    expect(parseError(error)).toEqual({
      code: 'CONFLICT',
      message: 'Email is taken',
      fieldErrors: { email: 'Email is taken' },
      requestId: 'req-1',
    });
  });

  it('should report a failed fetch as a network error', () => {
    expect(parseError(new TypeError('Failed to fetch'))).toMatchObject({
      code: 'NETWORK',
      message: "Can't reach the server. Check your connection and try again.",
    });
  });

  it('should fall back to the error message, then to the generic copy', () => {
    expect(parseError(new Error('Upload failed'))).toMatchObject({ message: 'Upload failed' });
    expect(parseError('boom')).toMatchObject({
      code: 'INTERNAL',
      message: 'Something went wrong. Please try again.',
    });
  });
});

describe('errors › applyFieldErrors', () => {
  it('should set only the listed fields that have a server message', () => {
    const setError = vi.fn();
    const applied = applyFieldErrors({ email: 'Taken', other: 'x' }, setError, ['name', 'email']);
    expect(applied).toBe(true);
    expect(setError).toHaveBeenCalledOnce();
    expect(setError).toHaveBeenCalledWith('email', { type: 'server', message: 'Taken' });
  });
});
