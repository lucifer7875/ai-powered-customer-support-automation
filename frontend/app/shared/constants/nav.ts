import { LayoutDashboard, type LucideIcon } from 'lucide-react';

export interface NavLeaf {
  label: string;
  to: string;
}

export interface NavItem extends NavLeaf {
  icon: LucideIcon;
  children?: NavLeaf[];
}

/**
 * Sidebar navigation. A group opens a collapsible sub-menu, e.g.
 * `{ label: 'Users', to: '/users', icon: Users,
 *    children: [{ label: 'All users', to: '/users' }, { label: 'Roles', to: '/users/roles' }] }`.
 */
export const NAV_ITEMS: NavItem[] = [{ label: 'Dashboard', to: '/', icon: LayoutDashboard }];

/** Sidebar footer links, below the divider (e.g. Settings). */
export const FOOTER_NAV_ITEMS: NavItem[] = [];
