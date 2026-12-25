import type { RoleKey } from '../types/domain';

export type ModuleKey =
  | 'dashboard'
  | 'customers'
  | 'tickets'
  | 'estimates'
  | 'inventory'
  | 'technicians'
  | 'billing'
  | 'reports'
  | 'settings';

export type PermissionAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'approve'
  | 'archive'
  | 'export';

export interface RoleDefinition {
  key: RoleKey;
  label: string;
  actorName: string;
  description: string;
  badgeColor: string;
}

export const ROLE_DEFINITIONS: Record<RoleKey, RoleDefinition> = {
  owner: {
    key: 'owner',
    label: 'Service Owner',
    actorName: 'Karthikeyan Sundaram',
    description: 'Full access across dispatch, estimates, parts, billing, reports, and settings.',
    badgeColor: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300',
  },
  dispatcher: {
    key: 'dispatcher',
    label: 'Dispatcher',
    actorName: 'Priya Dharshini',
    description: 'Manages customers, service tickets, technician schedules, and visit assignments.',
    badgeColor: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300',
  },
  technician: {
    key: 'technician',
    label: 'Field Technician',
    actorName: 'Murugesan Palani',
    description: 'Updates assigned visits, logs diagnostic findings, requests parts, and completes jobs.',
    badgeColor: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  storekeeper: {
    key: 'storekeeper',
    label: 'Storekeeper',
    actorName: 'Senthil Nathan',
    description: 'Maintains spare parts inventory, reserves/issues stock per ticket, and logs returns.',
    badgeColor: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  },
  cashier: {
    key: 'cashier',
    label: 'Cashier',
    actorName: 'Anitha Rajendran',
    description: 'Posts invoices, records payments/refunds, tracks warranties, and exports billing reports.',
    badgeColor: 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200',
  },
};

export const ROLE_LIST: RoleDefinition[] = Object.values(ROLE_DEFINITIONS);

type Matrix = Record<RoleKey, Record<ModuleKey, PermissionAction[]>>;

const ALL: PermissionAction[] = ['view', 'create', 'edit', 'approve', 'archive', 'export'];

export const PERMISSIONS_MATRIX: Matrix = {
  owner: {
    dashboard: ALL,
    customers: ALL,
    tickets: ALL,
    estimates: ALL,
    inventory: ALL,
    technicians: ALL,
    billing: ALL,
    reports: ['view', 'export'],
    settings: ALL,
  },
  dispatcher: {
    dashboard: ['view', 'export'],
    customers: ['view', 'create', 'edit', 'export'],
    tickets: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    estimates: ['view', 'create', 'edit', 'approve', 'export'],
    inventory: ['view'],
    technicians: ['view', 'create', 'edit', 'approve', 'export'],
    billing: ['view', 'export'],
    reports: ['view', 'export'],
    settings: ['view'],
  },
  technician: {
    dashboard: ['view'],
    customers: ['view'],
    tickets: ['view', 'edit'],
    estimates: ['view', 'create', 'edit'],
    inventory: ['view'],
    technicians: ['view', 'edit'],
    billing: ['view'],
    reports: [],
    settings: [],
  },
  storekeeper: {
    dashboard: ['view'],
    customers: ['view'],
    tickets: ['view'],
    estimates: ['view'],
    inventory: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    technicians: ['view'],
    billing: [],
    reports: ['view', 'export'],
    settings: ['view'],
  },
  cashier: {
    dashboard: ['view'],
    customers: ['view', 'export'],
    tickets: ['view', 'create', 'export'],
    estimates: ['view', 'approve', 'export'],
    inventory: ['view'],
    technicians: ['view'],
    billing: ['view', 'create', 'edit', 'approve', 'export'],
    reports: ['view', 'export'],
    settings: ['view'],
  },
};

export function can(
  role: RoleKey,
  module: ModuleKey,
  action: PermissionAction
): boolean {
  return PERMISSIONS_MATRIX[role]?.[module]?.includes(action) ?? false;
}

export function canAccessModule(role: RoleKey, module: ModuleKey): boolean {
  return can(role, module, 'view');
}
