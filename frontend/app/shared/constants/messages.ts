/**
 * User-facing validation and error copy shared by more than one screen. Use these instead of
 * repeating the string; keep a message inline only when its meaning is specific to one field.
 */
export const validationMessages = {
  required: (field: string) => `${field} is required`,
  maxLength: (max: number) => `Use at most ${max} characters`,
  lengthBetween: (min: number, max: number) => `Use ${min}-${max} characters`,
  emailInvalid: 'Enter a valid email address',
  emailTooLong: 'Email is too long',
  moneyInvalid: 'Use a number with up to 2 decimals',
  zeroOrMore: 'Use 0 or more',
} as const;

/** Copy for failed requests and loads. API errors are branched on `ParsedError.code`, never on text. */
export const errorMessages = {
  network: "Can't reach the server. Check your connection and try again.",
  generic: 'Something went wrong. Please try again.',
  tryAgain: 'Please try again.',
  couldNotLoad: (thing: string) => `Couldn't load ${thing}`,
  notFound: (thing: string) => `${thing} not found`,
} as const;
