import { http, HttpResponse } from 'msw';

import type { AnalyticsSummary, CurrentUser, PermissionKey } from '~/shared/lib/api-types';

/** Every right, like a Super Admin token. */
export const ALL_PERMISSIONS: PermissionKey[] = [
  'tickets.view',
  'tickets.create',
  'tickets.edit',
  'tickets.delete',
  'tickets.review',
  'kb.view',
  'kb.create',
  'kb.edit',
  'kb.delete',
  'dashboard.view',
  'users.view',
  'users.create',
  'users.edit',
  'users.delete',
  'roles.view',
  'roles.create',
  'roles.edit',
  'roles.delete',
];

/** The seeded "Viewer" role. */
export const VIEWER_PERMISSIONS: PermissionKey[] = ['tickets.view', 'kb.view', 'dashboard.view'];

export function makeUser(permissions: PermissionKey[] = ALL_PERMISSIONS): CurrentUser {
  return {
    id: 1,
    name: 'Asha Rao',
    email: 'asha.rao@example.com',
    role: { id: 1, name: 'Super Admin', is_system: true },
    permissions,
  };
}

/** `GET /api/auth/me` answers with `user`. */
export const meHandler = (user: CurrentUser = makeUser()) =>
  http.get('*/api/auth/me', () => HttpResponse.json(user));

const unauthenticated = () =>
  HttpResponse.json(
    { code: 'UNAUTHENTICATED', message: 'Please log in.', field_errors: {}, request_id: 'req-401' },
    { status: 401 },
  );

/** No session at all: `/me` and `/refresh` both answer 401. */
export const loggedOutHandlers = [
  http.get('*/api/auth/me', unauthenticated),
  http.post('*/api/auth/refresh', unauthenticated),
];

export const EMPTY_SUMMARY: AnalyticsSummary = {
  total_tickets: 0,
  by_category: { BILLING: 0, TECHNICAL: 0, ACCOUNT: 0, GENERAL: 0 },
  by_priority: { LOW: 0, MEDIUM: 0, HIGH: 0, URGENT: 0 },
  by_status: { NEW: 0, AI_DRAFTED: 0, ESCALATED: 0, APPROVED: 0, REJECTED: 0, RESOLVED: 0 },
  approved_without_edits_pct: 0,
  escalation_rate_pct: 0,
  avg_processing_seconds: 0,
  failed_runs: 0,
};

/** `GET /api/analytics/summary` answers with `summary`. */
export const summaryHandler = (summary: AnalyticsSummary = EMPTY_SUMMARY) =>
  http.get('*/api/analytics/summary', () => HttpResponse.json(summary));
