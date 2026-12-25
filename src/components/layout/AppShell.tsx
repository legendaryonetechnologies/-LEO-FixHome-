import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Boxes,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileText,
  LayoutDashboard,
  Menu,
  Moon,
  ReceiptIndianRupee,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useFixHomeStore } from '../../store/useFixHomeStore';
import { cn } from '../../utils/cn';
import { formatDateTime } from '../../utils/format';
import {
  canAccessModule,
  ROLE_DEFINITIONS,
  ROLE_LIST,
  type ModuleKey,
} from '../../utils/permissions';
import type { BranchCode } from '../../types/domain';
import { BrandLogo } from '../ui/BrandLogo';
import { ToastContainer } from '../ui/ToastContainer';

interface NavItem {
  to: string;
  label: string;
  module: ModuleKey;
  icon: typeof LayoutDashboard;
}

const NAV_GROUPS: { heading: string; items: NavItem[] }[] = [
  {
    heading: 'Overview',
    items: [
      { to: '/', label: 'Dashboard', module: 'dashboard', icon: LayoutDashboard },
      { to: '/reports', label: 'Reports', module: 'reports', icon: BarChart3 },
    ],
  },
  {
    heading: 'Service Operations',
    items: [
      { to: '/customers', label: 'Customers & Appliances', module: 'customers', icon: Users },
      { to: '/tickets', label: 'Service Tickets', module: 'tickets', icon: Wrench },
      { to: '/estimates', label: 'Visit & Estimate', module: 'estimates', icon: ClipboardCheck },
    ],
  },
  {
    heading: 'Dispatch & Stock',
    items: [
      { to: '/technicians', label: 'Technicians & Visits', module: 'technicians', icon: CalendarClock },
      { to: '/inventory', label: 'Parts Inventory', module: 'inventory', icon: Boxes },
    ],
  },
  {
    heading: 'Finance & Admin',
    items: [
      { to: '/billing', label: 'Billing & Warranty', module: 'billing', icon: ReceiptIndianRupee },
      { to: '/settings', label: 'Settings', module: 'settings', icon: Settings },
    ],
  },
];

const ROUTE_LABELS: Record<string, string> = {
  '': 'Dashboard',
  customers: 'Customers & Appliances',
  tickets: 'Service Tickets',
  estimates: 'Visit & Estimate',
  inventory: 'Parts Inventory',
  technicians: 'Technicians & Visits',
  billing: 'Billing & Warranty',
  reports: 'Reports & Analytics',
  settings: 'Settings',
};

export function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);

  const activeRole = useFixHomeStore((s) => s.activeRole);
  const setActiveRole = useFixHomeStore((s) => s.setActiveRole);
  const theme = useFixHomeStore((s) => s.theme);
  const toggleTheme = useFixHomeStore((s) => s.toggleTheme);
  const selectedBranch = useFixHomeStore((s) => s.selectedBranch);
  const setSelectedBranch = useFixHomeStore((s) => s.setSelectedBranch);
  const notifications = useFixHomeStore((s) => s.notifications);
  const markNotificationRead = useFixHomeStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useFixHomeStore((s) => s.markAllNotificationsRead);
  const settings = useFixHomeStore((s) => s.settings);

  const customers = useFixHomeStore((s) => s.customers);
  const appliances = useFixHomeStore((s) => s.appliances);
  const tickets = useFixHomeStore((s) => s.tickets);
  const estimates = useFixHomeStore((s) => s.estimates);
  const parts = useFixHomeStore((s) => s.parts);
  const technicians = useFixHomeStore((s) => s.technicians);
  const invoices = useFixHomeStore((s) => s.invoices);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  // Sync dark class on html element
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [theme]);

  // Keyboard shortcut Ctrl+K / Cmd+K for global search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setNotifOpen(false);
        setRoleMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Close mobile nav on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const segments = location.pathname.split('/').filter(Boolean);
  const roleInfo = ROLE_DEFINITIONS[activeRole];

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const out: { id: string; type: string; ref: string; title: string; subtitle: string; to: string }[] = [];

    for (const c of customers) {
      if (
        c.name.toLowerCase().includes(q) ||
        c.refId.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q)
      ) {
        out.push({
          id: c.id,
          type: 'Customer',
          ref: c.refId,
          title: c.name,
          subtitle: `${c.area}, ${c.city} • ${c.phone}`,
          to: `/customers/${c.id}`,
        });
      }
    }
    for (const a of appliances) {
      if (
        a.serial.toLowerCase().includes(q) ||
        a.brand.toLowerCase().includes(q) ||
        a.model.toLowerCase().includes(q) ||
        a.refId.toLowerCase().includes(q)
      ) {
        out.push({
          id: a.id,
          type: 'Appliance',
          ref: a.refId,
          title: `${a.brand} ${a.model}`,
          subtitle: `${a.applianceType} • S/N ${a.serial}`,
          to: `/customers/${a.customerId}`,
        });
      }
    }
    for (const t of tickets) {
      if (
        t.refId.toLowerCase().includes(q) ||
        t.issueDescription.toLowerCase().includes(q) ||
        t.status.toLowerCase().includes(q)
      ) {
        out.push({
          id: t.id,
          type: 'Ticket',
          ref: t.refId,
          title: `${t.refId} — ${t.status}`,
          subtitle: t.issueDescription.slice(0, 72),
          to: `/tickets/${t.id}`,
        });
      }
    }
    for (const e of estimates) {
      if (e.refId.toLowerCase().includes(q) || e.recommendedService.toLowerCase().includes(q)) {
        out.push({
          id: e.id,
          type: 'Estimate',
          ref: e.refId,
          title: `${e.refId} (${e.approvalStatus})`,
          subtitle: e.recommendedService,
          to: `/estimates/${e.id}`,
        });
      }
    }
    for (const p of parts) {
      if (p.sku.toLowerCase().includes(q) || p.name.toLowerCase().includes(q) || p.refId.toLowerCase().includes(q)) {
        out.push({
          id: p.id,
          type: 'Part',
          ref: p.sku,
          title: p.name,
          subtitle: `${p.status} • Qty ${p.quantityOnHand}`,
          to: `/inventory/${p.id}`,
        });
      }
    }
    for (const tech of technicians) {
      if (tech.name.toLowerCase().includes(q) || tech.refId.toLowerCase().includes(q)) {
        out.push({
          id: tech.id,
          type: 'Technician',
          ref: tech.refId,
          title: tech.name,
          subtitle: `${tech.branch} • ${tech.status}`,
          to: `/technicians/${tech.id}`,
        });
      }
    }
    for (const inv of invoices) {
      if (inv.refId.toLowerCase().includes(q) || inv.status.toLowerCase().includes(q)) {
        out.push({
          id: inv.id,
          type: 'Invoice',
          ref: inv.refId,
          title: `${inv.refId} — ${inv.status}`,
          subtitle: inv.completedWorkSummary.slice(0, 72),
          to: `/billing/${inv.id}`,
        });
      }
    }
    return out.slice(0, 14);
  }, [searchQuery, customers, appliances, tickets, estimates, parts, technicians, invoices]);

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-[#1C232B] text-slate-200">
      <div className="flex h-14 items-center justify-between border-b border-white/10 px-3.5">
        <Link to="/" className="min-w-0">
          <BrandLogo compact={!isMobile && collapsed} inverted />
        </Link>
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white lg:inline-flex cursor-pointer"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4" aria-label="Main navigation">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter((item) => canAccessModule(activeRole, item.module));
          if (!visibleItems.length) return null;
          return (
            <div key={group.heading}>
              {(!collapsed || isMobile) && (
                <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {group.heading}
                </div>
              )}
              <ul className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.to === '/'}
                        title={collapsed && !isMobile ? item.label : undefined}
                        className={({ isActive }) =>
                          cn(
                            'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors',
                            isActive
                              ? 'bg-[#1565D8] text-white shadow-xs'
                              : 'text-slate-300 hover:bg-white/8 hover:text-white',
                            collapsed && !isMobile && 'justify-center px-2'
                          )
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-3">
        {(!collapsed || isMobile) ? (
          <div className="rounded-lg bg-white/5 p-2.5">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-blue-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Frontend Demo Mode
            </div>
            <p className="mt-1 text-[10px] leading-relaxed text-slate-400">
              Local browser storage only. No external backend or live SMS/payments.
            </p>
            <div className="mt-2 text-[10px] text-slate-500">
              {settings.tagline}
            </div>
          </div>
        ) : (
          <div className="flex justify-center" title="Frontend Demo Mode">
            <ShieldCheck className="h-4 w-4 text-blue-400" />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F4F6F9] text-[#1E242B] dark:bg-[#0F141A] dark:text-slate-100">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 transition-all duration-200 lg:block no-print sticky top-0 h-screen',
          collapsed ? 'w-[68px]' : 'w-[248px]'
        )}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile sidebar drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-[264px] max-w-[82vw] h-full shadow-2xl">
            {renderSidebarContent(true)}
          </div>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[#E1E6EC] bg-white/95 px-4 backdrop-blur-xs dark:border-[#27313D] dark:bg-[#171E26]/95 no-print">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            <nav aria-label="Breadcrumb" className="hidden items-center gap-1.5 text-xs sm:flex">
              <Link to="/" className="font-medium text-slate-500 hover:text-[#1565D8] dark:text-slate-400">
                LEO FixHome
              </Link>
              {segments.length === 0 ? (
                <>
                  <span className="text-slate-300">/</span>
                  <span className="font-semibold text-[#1C232B] dark:text-white">Dashboard</span>
                </>
              ) : (
                segments.map((seg, idx) => {
                  const isLast = idx === segments.length - 1;
                  const label = ROUTE_LABELS[seg] ?? (seg.length > 14 ? 'Detail' : seg);
                  const to = '/' + segments.slice(0, idx + 1).join('/');
                  return (
                    <span key={to} className="flex items-center gap-1.5">
                      <span className="text-slate-300 dark:text-slate-600">/</span>
                      {isLast ? (
                        <span className="font-semibold text-[#1C232B] dark:text-white">
                          {label}
                        </span>
                      ) : (
                        <Link
                          to={to}
                          className="font-medium text-slate-500 hover:text-[#1565D8] dark:text-slate-400"
                        >
                          {label}
                        </Link>
                      )}
                    </span>
                  );
                })
              )}
            </nav>
            <span className="text-sm font-bold text-[#1C232B] dark:text-white sm:hidden">
              {ROUTE_LABELS[segments[0] ?? ''] ?? 'LEO FixHome'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Search trigger */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Global search"
              className="flex h-8 items-center gap-2 rounded-lg border border-[#D4DCE6] bg-slate-50 px-2.5 text-xs text-slate-500 transition-colors hover:border-[#1565D8]/50 hover:text-slate-800 dark:border-[#32404F] dark:bg-[#10161D] dark:text-slate-400 cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Search tickets, parts, customers...</span>
              <kbd className="hidden rounded border border-slate-300 bg-white px-1 text-[10px] font-medium text-slate-400 md:inline dark:border-slate-700 dark:bg-slate-800">
                Ctrl K
              </kbd>
            </button>

            {/* Branch filter */}
            <select
              aria-label="Active branch filter"
              value={selectedBranch}
              onChange={(e) => setSelectedBranch(e.target.value as BranchCode | 'ALL')}
              className="hidden h-8 rounded-lg border border-[#D4DCE6] bg-white px-2 text-xs font-medium text-slate-700 focus:border-[#1565D8] focus:outline-none sm:block dark:border-[#32404F] dark:bg-[#10161D] dark:text-slate-200"
            >
              <option value="ALL">All Hubs</option>
              {settings.branches.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.code} — {b.city}
                </option>
              ))}
            </select>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D4DCE6] bg-white text-slate-600 hover:bg-slate-50 dark:border-[#32404F] dark:bg-[#10161D] dark:text-slate-300 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setRoleMenuOpen(false);
                }}
                aria-label="Notifications"
                className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-[#D4DCE6] bg-white text-slate-600 hover:bg-slate-50 dark:border-[#32404F] dark:bg-[#10161D] dark:text-slate-300 cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-bold text-white tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] overflow-hidden rounded-xl border border-[#E1E6EC] bg-white shadow-xl dark:border-[#2C3745] dark:bg-[#171E26] z-50">
                  <div className="flex items-center justify-between border-b border-[#E1E6EC] px-3 py-2.5 dark:border-[#2C3745]">
                    <span className="text-xs font-semibold">Notifications</span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-[11px] font-medium text-[#1565D8] hover:underline cursor-pointer"
                    >
                      Mark all read
                    </button>
                  </div>
                  <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto dark:divide-[#232D38]">
                    {notifications.length === 0 ? (
                      <li className="p-4 text-center text-xs text-slate-500">No notifications.</li>
                    ) : (
                      notifications.slice(0, 12).map((n) => (
                        <li
                          key={n.id}
                          className={cn(
                            'p-3 text-xs transition-colors hover:bg-slate-50 dark:hover:bg-[#1E2833] cursor-pointer',
                            !n.read && 'bg-[#EAF2FE]/50 dark:bg-blue-950/25'
                          )}
                          onClick={() => {
                            markNotificationRead(n.id);
                            if (n.linkTo) navigate(n.linkTo);
                            setNotifOpen(false);
                          }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#1C232B] dark:text-white">
                              {n.title}
                            </span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              {n.channel}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                            {n.message}
                          </p>
                          <div className="mt-1 text-[10px] text-slate-400">
                            {formatDateTime(n.timestamp, settings.dateFormat)}
                          </div>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              )}
            </div>

            {/* Role switcher */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setRoleMenuOpen((o) => !o);
                  setNotifOpen(false);
                }}
                aria-label="Switch demo role"
                className="flex h-8 items-center gap-2 rounded-lg border border-[#D4DCE6] bg-white px-2 text-xs hover:bg-slate-50 dark:border-[#32404F] dark:bg-[#10161D] cursor-pointer"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#1565D8] text-[10px] font-bold text-white">
                  {roleInfo.actorName.slice(0, 1)}
                </span>
                <span className="hidden font-medium text-[#1C232B] md:inline dark:text-slate-100">
                  {roleInfo.label}
                </span>
              </button>

              {roleMenuOpen && (
                <div className="absolute right-0 mt-2 w-72 overflow-hidden rounded-xl border border-[#E1E6EC] bg-white shadow-xl dark:border-[#2C3745] dark:bg-[#171E26] z-50">
                  <div className="border-b border-[#E1E6EC] px-3 py-2.5 dark:border-[#2C3745]">
                    <div className="text-xs font-semibold">Demo Persona Switcher</div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      Frontend visibility controls only — not production security.
                    </p>
                  </div>
                  <div className="p-1.5">
                    {ROLE_LIST.map((r) => (
                      <button
                        key={r.key}
                        type="button"
                        onClick={() => {
                          setActiveRole(r.key);
                          setRoleMenuOpen(false);
                        }}
                        className={cn(
                          'flex w-full flex-col rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer',
                          activeRole === r.key
                            ? 'bg-[#EAF2FE] dark:bg-blue-950/40'
                            : 'hover:bg-slate-50 dark:hover:bg-[#1E2833]'
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-[#1C232B] dark:text-white">
                            {r.label}
                          </span>
                          <span className="text-[10px] text-slate-500">{r.actorName}</span>
                        </div>
                        <span className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                          {r.description}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page body */}
        <main className="flex-1 p-4 md:p-5 lg:p-6">
          <div className="mx-auto w-full max-w-[1440px]">{children}</div>
        </main>

        <footer className="border-t border-[#E1E6EC] bg-white px-5 py-2.5 text-[11px] text-slate-500 dark:border-[#27313D] dark:bg-[#171E26] dark:text-slate-400 no-print">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2">
            <span>
              <strong>LEO FixHome</strong> — Powered by{' '}
              <a
                href="https://www.legendaryone.in"
                target="_blank"
                rel="noreferrer"
                className="font-medium text-[#1565D8] hover:underline"
              >
                Legendary One
              </a>
            </span>
            <span>Fictional local demo data • Notes are record-only, not expert repair advice.</span>
          </div>
        </footer>
      </div>

      {/* Global Search Modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 p-4 pt-16 backdrop-blur-[1px] no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Global search"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSearchOpen(false);
          }}
        >
          <div className="w-full max-w-xl overflow-hidden rounded-xl border border-[#E1E6EC] bg-white shadow-2xl dark:border-[#2C3745] dark:bg-[#171E26]">
            <div className="flex items-center gap-2.5 border-b border-[#E1E6EC] px-3.5 py-2.5 dark:border-[#2C3745]">
              <Search className="h-4 w-4 text-slate-400" />
              <input
                autoFocus
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search customer, serial, ticket ref, SKU, technician, or invoice..."
                className="w-full bg-transparent text-sm text-[#1E242B] placeholder:text-slate-400 focus:outline-none dark:text-white"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2">
              {!searchQuery.trim() ? (
                <div className="px-3 py-6 text-center text-xs text-slate-500">
                  Type to search across all linked records in LEO FixHome.
                </div>
              ) : searchResults.length === 0 ? (
                <div className="px-3 py-6 text-center text-xs text-slate-500">
                  No records match &ldquo;{searchQuery}&rdquo;.
                </div>
              ) : (
                <ul className="space-y-1">
                  {searchResults.map((res) => (
                    <li key={`${res.type}-${res.id}`}>
                      <button
                        type="button"
                        onClick={() => {
                          navigate(res.to);
                          setSearchOpen(false);
                          setSearchQuery('');
                        }}
                        className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-[#EAF2FE]/70 dark:hover:bg-[#1E2833] cursor-pointer"
                      >
                        <FileText className="h-4 w-4 shrink-0 text-[#1565D8]" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-[#1C232B] dark:text-white">
                              {res.title}
                            </span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              {res.type}
                            </span>
                          </div>
                          <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {res.subtitle}
                          </div>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      <ToastContainer />
    </div>
  );
}
