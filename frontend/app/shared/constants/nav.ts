import { BookOpen, LayoutDashboard, type LucideIcon, Ticket, TicketPlus } from 'lucide-react';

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
export const NAV_ITEMS: NavItem[] = [
  { label: 'Tickets', to: '/tickets', icon: Ticket },
  { label: 'New ticket', to: '/tickets/new', icon: TicketPlus },
  { label: 'Knowledge base', to: '/kb', icon: BookOpen },
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
];

/** Sidebar footer links, below the divider (e.g. Settings). */
export const FOOTER_NAV_ITEMS: NavItem[] = [];
