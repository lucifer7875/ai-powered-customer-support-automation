import { BookOpen, LayoutDashboard, type LucideIcon, Ticket, TicketPlus } from 'lucide-react';

import type { PermissionKey } from '~/shared/lib/api-types';

export interface NavLeaf {
  label: string;
  to: string;
}

export interface NavItem extends NavLeaf {
  icon: LucideIcon;
  /** Hidden from users whose role lacks this right. */
  permission?: PermissionKey;
  children?: NavLeaf[];
}

/**
 * Sidebar navigation. A group opens a collapsible sub-menu, e.g.
 * `{ label: 'Users', to: '/users', icon: Users,
 *    children: [{ label: 'All users', to: '/users' }, { label: 'Roles', to: '/users/roles' }] }`.
 */
export const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard, permission: 'dashboard.view' },
  { label: 'Tickets', to: '/tickets', icon: Ticket, permission: 'tickets.view' },
  { label: 'New ticket', to: '/tickets/new', icon: TicketPlus, permission: 'tickets.create' },
  { label: 'Knowledge base', to: '/kb', icon: BookOpen, permission: 'kb.view' },
];

/** Sidebar footer links, below the divider (e.g. Settings). */
export const FOOTER_NAV_ITEMS: NavItem[] = [];
