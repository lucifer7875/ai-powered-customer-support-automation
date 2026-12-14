import { Fragment } from 'react';
import { Link, useMatches } from 'react-router';

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '~/shared/components/ui/breadcrumb';
import { isRouteHandle } from '~/shared/constants/route-handle';

/** Trail from `handle.parent` + `handle.breadcrumb` of the matched routes. */
export function AppBreadcrumb() {
  const crumbs = useMatches().flatMap((match) => {
    const handle = match.handle;
    if (!isRouteHandle(handle) || !handle.breadcrumb) return [];
    const label =
      typeof handle.breadcrumb === 'function' ? handle.breadcrumb(match.params) : handle.breadcrumb;
    const crumb = { id: match.id, label, to: match.pathname };
    return handle.parent
      ? [{ id: `${match.id}:parent`, label: handle.parent.label, to: handle.parent.to }, crumb]
      : [crumb];
  });
  if (crumbs.length === 0) return null;

  return (
    <Breadcrumb>
      <BreadcrumbList>
        {crumbs.map((crumb, i) => (
          <Fragment key={crumb.id}>
            {i > 0 && <BreadcrumbSeparator />}
            <BreadcrumbItem>
              {i === crumbs.length - 1 ? (
                <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
              ) : (
                <BreadcrumbLink asChild>
                  <Link to={crumb.to} viewTransition>
                    {crumb.label}
                  </Link>
                </BreadcrumbLink>
              )}
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
