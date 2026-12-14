/** Route `handle` contract, read by the breadcrumb from every matched route. */
export interface RouteHandle {
  /** Label, or a label from route params (one page serving `new` and `:id`). */
  breadcrumb?: string | ((params: Record<string, string | undefined>) => string);
  /** Crumb shown before this one: flat routes don't nest, so detail pages name their list. */
  parent?: { label: string; to: string };
}

export function isRouteHandle(value: unknown): value is RouteHandle {
  return typeof value === 'object' && value !== null && 'breadcrumb' in value;
}
