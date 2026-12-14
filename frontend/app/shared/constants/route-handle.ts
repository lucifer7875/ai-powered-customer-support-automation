import type { PermissionKey } from '~/shared/lib/api-types';

/** Route `handle` contract, read by the breadcrumb and the shell from every matched route. */
export interface RouteHandle {
  /** Label, or a label from route params (one page serving `new` and `:id`). */
  breadcrumb?: string | ((params: Record<string, string | undefined>) => string);
  /** Crumb shown before this one: flat routes don't nest, so detail pages name their list. */
  parent?: { label: string; to: string };
  /** Right needed to open the page; without it the shell shows "No access" (the API answers 403 too). */
  permission?: PermissionKey;
}

export function isRouteHandle(value: unknown): value is RouteHandle {
  return typeof value === 'object' && value !== null && 'breadcrumb' in value;
}
