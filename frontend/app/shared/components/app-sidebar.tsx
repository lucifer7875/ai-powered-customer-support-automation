import { ChevronRight } from 'lucide-react';
import { Link, useLocation } from 'react-router';

import { BrandLogo } from '~/shared/components/brand-logo';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '~/shared/components/ui/collapsible';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  SidebarSeparator,
  useSidebar,
} from '~/shared/components/ui/sidebar';
import { APP } from '~/shared/constants/app';
import { useAuth } from '~/shared/hooks/use-auth';
import { FOOTER_NAV_ITEMS, NAV_ITEMS, type NavItem, type NavLeaf } from '~/shared/constants/nav';
import type { PermissionKey } from '~/shared/lib/api-types';

const matches = (pathname: string, to: string) =>
  pathname === to || (to !== '/' && pathname.startsWith(`${to}/`));

/** Most specific item for the path (so `/users/roles` doesn't also light up `/users`). */
function activeChild(pathname: string, children: NavLeaf[]): NavLeaf | undefined {
  return children
    .filter((child) => matches(pathname, child.to))
    .sort((a, b) => b.to.length - a.to.length)[0];
}

function NavGroup({
  item,
  pathname,
}: {
  item: NavItem & { children: NavLeaf[] };
  pathname: string;
}) {
  const { state, setOpen } = useSidebar();
  const current = activeChild(pathname, item.children);

  return (
    <Collapsible asChild defaultOpen={!!current} className="group/collapsible">
      <SidebarMenuItem>
        <CollapsibleTrigger asChild>
          <SidebarMenuButton
            tooltip={item.label}
            isActive={!!current && state === 'collapsed'}
            onClick={() => state === 'collapsed' && setOpen(true)}
          >
            <item.icon aria-hidden />
            <span>{item.label}</span>
            <ChevronRight
              aria-hidden
              className="ml-auto transition-transform duration-200 ease-soft group-data-[state=open]/collapsible:rotate-90"
            />
          </SidebarMenuButton>
        </CollapsibleTrigger>
        <CollapsibleContent className="overflow-hidden duration-300 ease-in-out data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down">
          <SidebarMenuSub>
            {item.children.map((child) => (
              <SidebarMenuSubItem key={child.to}>
                <SidebarMenuSubButton asChild isActive={child === current}>
                  <Link to={child.to} viewTransition>
                    {child.label}
                  </Link>
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
            ))}
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  );
}

function NavLink({ item, isActive }: { item: NavItem; isActive: boolean }) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild tooltip={item.label} isActive={isActive}>
        <Link to={item.to} viewTransition>
          <item.icon aria-hidden />
          <span>{item.label}</span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

/**
 * Items the user may see: each item and each child needs its right; a parent menu stays only while
 * at least one of its children is left.
 */
function visibleItems(items: NavItem[], can: (permission: PermissionKey) => boolean): NavItem[] {
  const allowed = (leaf: NavLeaf) => !leaf.permission || can(leaf.permission);
  const visible: NavItem[] = [];
  for (const item of items) {
    if (!allowed(item)) continue;
    if (!item.children) {
      visible.push(item);
      continue;
    }
    const children = item.children.filter(allowed);
    if (children.length > 0) visible.push({ ...item, children });
  }
  return visible;
}

/**
 * App sidebar from `NAV_ITEMS` / `FOOTER_NAV_ITEMS`; collapses to icons.
 *
 * @author
 * @maintainer Hardiksinh Rajput
 * @since
 * @updated 2026-12-14
 * @description Sidebar nav; only the most specific matching link is active
 * (`/tickets/new` lights up "New ticket", not also "Tickets"). Items and parent-menu children whose
 * right the user lacks are hidden; a parent menu with no visible child is hidden too.
 */
export function AppSidebar() {
  const { pathname } = useLocation();
  const { can } = useAuth();
  const navItems = visibleItems(NAV_ITEMS, can);
  const footerItems = visibleItems(FOOTER_NAV_ITEMS, can);
  // One active link across the menu and the footer.
  const activeTo = activeChild(pathname, [...navItems, ...footerItems])?.to;

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <Link
          to={APP.homePath}
          aria-label={`${APP.name} home`}
          className="flex h-10 items-center gap-2 rounded-lg px-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <BrandLogo
            markClassName="size-7"
            wordmarkClassName="text-lg group-data-[collapsible=icon]:hidden"
          />
        </Link>
      </SidebarHeader>
      <SidebarContent className="[scrollbar-gutter:stable] [scrollbar-width:thin]">
        <SidebarGroup>
          <SidebarGroupLabel>Menu</SidebarGroupLabel>
          <SidebarMenu>
            {navItems.map((item) =>
              item.children?.length ? (
                <NavGroup
                  key={item.to}
                  item={{ ...item, children: item.children }}
                  pathname={pathname}
                />
              ) : (
                <NavLink key={item.to} item={item} isActive={item.to === activeTo} />
              ),
            )}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
      {footerItems.length > 0 && (
        <SidebarFooter>
          <SidebarSeparator className="mx-0" />
          <SidebarMenu>
            {footerItems.map((item) => (
              <NavLink key={item.to} item={item} isActive={item.to === activeTo} />
            ))}
          </SidebarMenu>
        </SidebarFooter>
      )}
      <SidebarRail />
    </Sidebar>
  );
}
