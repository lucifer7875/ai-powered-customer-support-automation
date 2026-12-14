/**
 * App identity and regional settings: the one place to rename / re-brand the app. Read by the
 * wordmark, sidebar, page titles, `lib/format.ts`, uploads and the dashboard.
 */
export const APP = {
  /** Wordmark and sidebar logo (first letter). */
  name: 'SupportDesk',
  /** Browser tab suffix: `Tickets · SupportDesk AI`. */
  title: 'SupportDesk AI',
  /** The landing page (sidebar logo link, `/` redirects here). */
  homePath: '/tickets',
  /** `Intl` locale for numbers, money and dates. */
  locale: 'en-US',
  /** ISO 4217 currency for `formatCurrency`. */
  currency: 'USD',
  /** IANA time zone every date is shown in (send UTC ISO strings from the server). */
  timeZone: 'UTC',
  /** Month (1-12) the "Yearly" dashboard range starts in: 1 = calendar year, 4 = April fiscal year. */
  fiscalYearStartMonth: 1,
  /** Largest image upload in MB (checked before uploading; enforce it on the server too). */
  uploadMaxSizeMb: 10,
} as const;

/** `Page · App title` for route `meta()`. */
export const pageTitle = (page: string): string => `${page} · ${APP.title}`;
