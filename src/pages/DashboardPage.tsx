import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  CalendarClock,
  ClipboardCheck,
  Clock,
  Plus,
  ReceiptIndianRupee,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useFixHomeStore } from '../store/useFixHomeStore';
import {
  calculateTurnaroundHours,
  getAvailableStock,
  isWarrantyActive,
} from '../utils/calculations';
import { formatDate, formatINRCompact, formatTime12h, todayISO } from '../utils/format';
import { Card, CardBody, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusChip } from '../components/ui/StatusChip';
import { ActivityFeed } from '../components/shared/ActivityFeed';
import { EmptyState } from '../components/ui/EmptyState';

const CLOSED_STATUSES = ['Completed', 'Invoiced', 'Cancelled'];

const CHART_COLORS = [
  '#1565D8',
  '#2563EB',
  '#4F46E5',
  '#D97706',
  '#0D9488',
  '#EA580C',
  '#059669',
  '#E11D48',
];

export function DashboardPage() {
  const navigate = useNavigate();
  const branch = useFixHomeStore((s) => s.selectedBranch);
  const tickets = useFixHomeStore((s) => s.tickets);
  const visits = useFixHomeStore((s) => s.visits);
  const estimates = useFixHomeStore((s) => s.estimates);
  const parts = useFixHomeStore((s) => s.parts);
  const invoices = useFixHomeStore((s) => s.invoices);
  const customers = useFixHomeStore((s) => s.customers);
  const appliances = useFixHomeStore((s) => s.appliances);
  const technicians = useFixHomeStore((s) => s.technicians);
  const activities = useFixHomeStore((s) => s.activities);
  const dateFormat = useFixHomeStore((s) => s.settings.dateFormat);

  const today = todayISO();

  const branchTickets = useMemo(
    () => tickets.filter((t) => !t.archived && (branch === 'ALL' || t.branch === branch)),
    [tickets, branch]
  );

  const branchParts = useMemo(
    () => parts.filter((p) => !p.archived && (branch === 'ALL' || p.branch === branch)),
    [parts, branch]
  );

  const branchInvoices = useMemo(
    () => invoices.filter((i) => !i.archived && (branch === 'ALL' || i.branch === branch)),
    [invoices, branch]
  );

  const openTickets = useMemo(
    () => branchTickets.filter((t) => !CLOSED_STATUSES.includes(t.status)),
    [branchTickets]
  );

  const upcomingVisits = useMemo(() => {
    const ticketIds = new Set(branchTickets.map((t) => t.id));
    return visits
      .filter(
        (v) =>
          ticketIds.has(v.ticketId) &&
          v.visitDate >= today &&
          v.status !== 'Cancelled' &&
          v.status !== 'Completed'
      )
      .sort((a, b) => `${a.visitDate} ${a.startTime}`.localeCompare(`${b.visitDate} ${b.startTime}`));
  }, [visits, branchTickets, today]);

  const avgTurnaroundHrs = useMemo(() => {
    const durations = branchTickets
      .map((t) => calculateTurnaroundHours(t.createdAt, t.completedAt))
      .filter((n): n is number => n !== null);
    if (!durations.length) return 0;
    return Math.round((durations.reduce((s, n) => s + n, 0) / durations.length) * 10) / 10;
  }, [branchTickets]);

  const partsRequests = useMemo(() => {
    const lowStock = branchParts.filter((p) => p.status === 'Low Stock' || p.status === 'Out of Stock').length;
    const awaitingPartsTickets = branchTickets.filter((t) => t.status === 'Awaiting Parts').length;
    return { lowStock, awaitingPartsTickets, reservedTotal: branchParts.reduce((s, p) => s + p.quantityReserved, 0) };
  }, [branchParts, branchTickets]);

  const activeWarranties = useMemo(
    () =>
      branchInvoices.filter(
        (i) => i.status !== 'Void' && i.status !== 'Draft' && isWarrantyActive(i.serviceWarrantyUntil, today)
      ),
    [branchInvoices, today]
  );

  const pendingApprovals = useMemo(() => {
    const ticketIds = new Set(branchTickets.map((t) => t.id));
    return estimates.filter(
      (e) => !e.archived && ticketIds.has(e.ticketId) && e.approvalStatus === 'Pending Approval'
    );
  }, [estimates, branchTickets]);

  const draftInvoices = useMemo(
    () => branchInvoices.filter((i) => i.status === 'Draft'),
    [branchInvoices]
  );

  const collectedRevenue = useMemo(
    () => branchInvoices.filter((i) => i.status !== 'Void').reduce((s, i) => s + i.paidAmount, 0),
    [branchInvoices]
  );

  const stageChartData = useMemo(() => {
    const stages = [
      'New',
      'Scheduled',
      'Assigned',
      'Diagnosing',
      'Awaiting Approval',
      'Approved',
      'Awaiting Parts',
      'In Progress',
      'Completed',
      'Invoiced',
      'Reopened',
    ];
    return stages
      .map((stage) => ({
        stage: stage.replace('Awaiting ', 'Wait '),
        fullStage: stage,
        count: branchTickets.filter((t) => t.status === stage).length,
      }))
      .filter((d) => d.count > 0);
  }, [branchTickets]);

  const customerMap = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);
  const applianceMap = useMemo(() => new Map(appliances.map((a) => [a.id, a])), [appliances]);
  const techMap = useMemo(() => new Map(technicians.map((t) => [t.id, t])), [technicians]);
  const ticketMap = useMemo(() => new Map(tickets.map((t) => [t.id, t])), [tickets]);

  const kpis = [
    {
      label: 'Open Tickets',
      value: openTickets.length,
      sub: `${branchTickets.filter((t) => t.priority === 'Urgent' || t.priority === 'High').length} high/urgent`,
      icon: Wrench,
      color: 'text-[#1565D8] bg-[#EAF2FE] dark:bg-blue-950/60 dark:text-blue-300',
      to: '/tickets',
    },
    {
      label: 'Next Visits',
      value: upcomingVisits.length,
      sub: `${upcomingVisits.filter((v) => v.visitDate === today).length} scheduled today`,
      icon: CalendarClock,
      color: 'text-indigo-700 bg-indigo-50 dark:bg-indigo-950/60 dark:text-indigo-300',
      to: '/technicians',
    },
    {
      label: 'Service Turnaround',
      value: avgTurnaroundHrs > 0 ? `${avgTurnaroundHrs}h` : '—',
      sub: 'Avg creation → completion',
      icon: Clock,
      color: 'text-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-300',
      to: '/reports',
    },
    {
      label: 'Parts Requests',
      value: partsRequests.reservedTotal,
      sub: `${partsRequests.lowStock} low/out • ${partsRequests.awaitingPartsTickets} tickets waiting`,
      icon: Boxes,
      color: 'text-amber-700 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-300',
      to: '/inventory',
    },
    {
      label: 'Active Warranties',
      value: activeWarranties.length,
      sub: `${branchInvoices.filter((i) => i.repeatComplaintFlag).length} repeat follow-up`,
      icon: ShieldCheck,
      color: 'text-teal-700 bg-teal-50 dark:bg-teal-950/60 dark:text-teal-300',
      to: '/billing',
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Operations Dashboard"
        subtitle={`Live snapshot across ${branch === 'ALL' ? 'all Tamil Nadu service hubs' : `${branch} hub`} • Collected: ${formatINRCompact(collectedRevenue)}`}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => navigate('/customers')}>
              <Plus className="h-3.5 w-3.5" />
              Customer / Appliance
            </Button>
            <Button variant="outline" size="sm" onClick={() => navigate('/technicians')}>
              <CalendarClock className="h-3.5 w-3.5" />
              Dispatch Timeline
            </Button>
            <Button size="sm" onClick={() => navigate('/tickets?new=1')}>
              <Plus className="h-3.5 w-3.5" />
              New Ticket
            </Button>
          </>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Link key={kpi.label} to={kpi.to} className="group block">
              <Card className="h-full transition-colors group-hover:border-[#1565D8]/60">
                <CardBody className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        {kpi.label}
                      </div>
                      <div className="mt-1.5 text-2xl font-bold tracking-tight text-[#1C232B] tabular-nums dark:text-white">
                        {kpi.value}
                      </div>
                    </div>
                    <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${kpi.color}`}>
                      <Icon className="h-4.5 w-4.5" />
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="truncate">{kpi.sub}</span>
                    <ArrowRight className="h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 text-[#1565D8]" />
                  </div>
                </CardBody>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Main row: Ticket Stage Chart + Upcoming Technician Timeline */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader
            title="Ticket Stage Distribution"
            description="Active and closed tickets grouped by workflow stage"
            actions={
              <Button variant="ghost" size="sm" onClick={() => navigate('/tickets')}>
                Open Board
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            }
          />
          <CardBody>
            {stageChartData.length === 0 ? (
              <EmptyState
                title="No tickets for selected hub"
                description="Switch hub filter or create a service ticket to view live stage metrics."
              />
            ) : (
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stageChartData} margin={{ top: 8, right: 8, left: -18, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                    <XAxis
                      dataKey="stage"
                      tick={{ fontSize: 10, fill: '#64748B' }}
                      angle={-20}
                      textAnchor="end"
                      interval={0}
                    />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '8px',
                        border: '1px solid #E1E6EC',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="count" name="Tickets" radius={[6, 6, 0, 0]} maxBarSize={42}>
                      {stageChartData.map((entry, idx) => (
                        <Cell key={entry.fullStage} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardBody>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader
            title="Upcoming Technician Visits"
            description="Next scheduled dispatch slots"
            actions={
              <Button variant="ghost" size="sm" onClick={() => navigate('/technicians')}>
                Timeline
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            }
          />
          <CardBody className="space-y-2.5 max-h-[300px] overflow-y-auto">
            {upcomingVisits.length === 0 ? (
              <EmptyState
                title="No upcoming visits"
                description="All scheduled visits are completed or none assigned for this hub."
              />
            ) : (
              upcomingVisits.slice(0, 6).map((v) => {
                const tech = techMap.get(v.technicianId);
                const ticket = ticketMap.get(v.ticketId);
                const cust = ticket ? customerMap.get(ticket.customerId) : undefined;
                const app = ticket ? applianceMap.get(ticket.applianceId) : undefined;
                return (
                  <Link
                    key={v.id}
                    to={ticket ? `/tickets/${ticket.id}` : '/technicians'}
                    className="flex items-start justify-between gap-3 rounded-lg border border-[#E9EDF2] p-2.5 transition-colors hover:border-[#1565D8]/50 hover:bg-[#F7FAFE] dark:border-[#27313D] dark:hover:bg-[#1E2833]"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[11px] font-semibold text-[#1565D8]">
                          {ticket?.refId ?? v.refId}
                        </span>
                        <span className="text-xs font-semibold text-[#1C232B] dark:text-white truncate">
                          {tech?.name ?? 'Unassigned'}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300 truncate">
                        {cust?.name ?? 'Customer'} • {app?.brand} {app?.applianceType}
                      </div>
                      <div className="mt-1 text-[10px] text-slate-500">
                        {v.visitDate === today ? 'Today' : formatDate(v.visitDate, dateFormat)} •{' '}
                        {formatTime12h(v.startTime)}–{formatTime12h(v.endTime)} • {v.zone}
                      </div>
                    </div>
                    <StatusChip status={v.status} />
                  </Link>
                );
              })
            )}
          </CardBody>
        </Card>
      </div>

      {/* Bottom row: Actionable Attention + Recent Activity */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader
            title="Action Required"
            description="Approvals, low stock alerts, and pending billing"
          />
          <CardBody className="space-y-2.5">
            {pendingApprovals.map((est) => (
              <Link
                key={est.id}
                to={`/estimates/${est.id}`}
                className="flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50/50 px-3 py-2 text-xs hover:bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/20"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <ClipboardCheck className="h-4 w-4 shrink-0 text-amber-600" />
                  <span className="truncate font-medium text-[#1C232B] dark:text-amber-100">
                    {est.refId} awaiting customer approval ({formatINRCompact(est.estimateTotal)})
                  </span>
                </div>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-amber-700" />
              </Link>
            ))}

            {branchParts
              .filter((p) => p.status === 'Out of Stock' || p.status === 'Low Stock')
              .slice(0, 4)
              .map((part) => (
                <Link
                  key={part.id}
                  to={`/inventory/${part.id}`}
                  className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50/40 px-3 py-2 text-xs hover:bg-rose-50 dark:border-rose-900/60 dark:bg-rose-950/20"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                    <span className="truncate font-medium text-[#1C232B] dark:text-rose-100">
                      {part.sku} — {part.name} (Avail: {getAvailableStock(part)})
                    </span>
                  </div>
                  <StatusChip status={part.status} />
                </Link>
              ))}

            {draftInvoices.map((inv) => (
              <Link
                key={inv.id}
                to={`/billing/${inv.id}`}
                className="flex items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50/40 px-3 py-2 text-xs hover:bg-blue-50 dark:border-blue-900/60 dark:bg-blue-950/20"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <ReceiptIndianRupee className="h-4 w-4 shrink-0 text-[#1565D8]" />
                  <span className="truncate font-medium text-[#1C232B] dark:text-blue-100">
                    Draft invoice {inv.refId} ready to post ({formatINRCompact(inv.grandTotal)})
                  </span>
                </div>
                <StatusChip status={inv.status} />
              </Link>
            ))}

            {pendingApprovals.length === 0 &&
              draftInvoices.length === 0 &&
              branchParts.every((p) => p.status === 'In Stock') && (
                <p className="py-6 text-center text-xs text-slate-500">
                  All clear! No pending approvals, stock alerts, or draft invoices.
                </p>
              )}
          </CardBody>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader
            title="Recent Activity Ledger"
            description="Append-only record of local operations"
          />
          <CardBody className="max-h-[300px] overflow-y-auto">
            <ActivityFeed entries={activities} maxItems={10} />
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
