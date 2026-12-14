import { ChevronRight } from 'lucide-react';
import { Link, useLocation } from 'react-router';

import { BrandWordmark } from '~/shared/components/brand-wordmark';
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
import { FOOTER_NAV_ITEMS, NAV_ITEMS, type NavItem, type NavLeaf } from '~/shared/constants/nav';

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
 * App sidebar from `NAV_ITEMS` / `FOOTER_NAV_ITEMS`; collapses to icons.
 *
 * @author
 * @maintainer Hardiksinh Rajput
 * @since
 * @updated 2026-12-14
 * @description Sidebar nav; only the most specific matching link is active
 * (`/tickets/new` lights up "New ticket", not also "Tickets").
 */
export function AppSidebar() {
  const { pathname } = useLocation();
  // One active link across the menu and the footer.
  const activeTo = activeChild(pathname, [...NAV_ITEMS, ...FOOTER_NAV_ITEMS])?.to;

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <Link
          to={APP.homePath}
          aria-label={`${APP.name} home`}
          className="flex h-10 items-center gap-2 rounded-lg px-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary font-heading text-sm font-bold text-primary-foreground">
            {APP.name.charAt(0)}
          </span>
          <BrandWordmark className="text-lg group-data-[collapsible=icon]:hidden" />
        </Link>
      </SidebarHeader>
      <SidebarContent className="[scrollbar-gutter:stable] [scrollbar-width:thin]">
        <SidebarGroup>
          <SidebarGroupLabel>Menu</SidebarGroupLabel>
          <SidebarMenu>
            {NAV_ITEMS.map((item) =>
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
      {FOOTER_NAV_ITEMS.length > 0 && (
        <SidebarFooter>
          <SidebarSeparator className="mx-0" />
          <SidebarMenu>
            {FOOTER_NAV_ITEMS.map((item) => (
              <NavLink key={item.to} item={item} isActive={item.to === activeTo} />
            ))}
          </SidebarMenu>
        </SidebarFooter>
      )}
      <SidebarRail />
    </Sidebar>
  );
}
