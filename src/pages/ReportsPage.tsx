import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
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
import { formatDate, formatINR, formatINRCompact, todayISO } from '../utils/format';
import { exportRowsToCSV, exportRowsToExcel } from '../utils/export';
import { PageHeader } from '../components/ui/PageHeader';
import { Card, CardBody, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Select } from '../components/ui/FormField';
import { StatusChip } from '../components/ui/StatusChip';
import { PrintHeader } from '../components/shared/PrintHeader';

const COLORS = ['#1565D8', '#0D9488', '#D97706', '#6366F1', '#E11D48', '#475569'];

export function ReportsPage() {
  const branch = useFixHomeStore((s) => s.selectedBranch);
  const settings = useFixHomeStore((s) => s.settings);
  const tickets = useFixHomeStore((s) => s.tickets);
  const parts = useFixHomeStore((s) => s.parts);
  const technicians = useFixHomeStore((s) => s.technicians);
  const visits = useFixHomeStore((s) => s.visits);
  const invoices = useFixHomeStore((s) => s.invoices);
  const customers = useFixHomeStore((s) => s.customers);
  const pushToast = useFixHomeStore((s) => s.pushToast);

  const [reportType, setReportType] = useState<'tickets' | 'parts' | 'technicians' | 'warranties'>('tickets');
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

  const branchTechs = useMemo(
    () => technicians.filter((t) => !t.archived && (branch === 'ALL' || t.branch === branch)),
    [technicians, branch]
  );

  const customerMap = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);

  const statusDist = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of branchTickets) map.set(t.status, (map.get(t.status) ?? 0) + 1);
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [branchTickets]);

  const techUtil = useMemo(
    () =>
      branchTechs.map((tech) => {
        const assignedVisits = visits.filter((v) => v.technicianId === tech.id && v.status !== 'Cancelled').length;
        const completed = visits.filter((v) => v.technicianId === tech.id && v.status === 'Completed').length;
        return {
          name: tech.name.split(' ')[0],
          fullName: tech.name,
          assigned: assignedVisits,
          completed,
        };
      }),
    [branchTechs, visits]
  );

  const avgTurnaround = useMemo(() => {
    const vals = branchTickets
      .map((t) => calculateTurnaroundHours(t.createdAt, t.completedAt))
      .filter((n): n is number => n !== null);
    if (!vals.length) return 0;
    return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
  }, [branchTickets]);

  const totalBilled = useMemo(
    () => branchInvoices.filter((i) => i.status !== 'Void').reduce((s, i) => s + i.grandTotal, 0),
    [branchInvoices]
  );
  const totalPaid = useMemo(
    () => branchInvoices.filter((i) => i.status !== 'Void').reduce((s, i) => s + i.paidAmount, 0),
    [branchInvoices]
  );

  const exportCurrentReport = (fmt: 'csv' | 'xlsx') => {
    let rows: Record<string, unknown>[] = [];
    if (reportType === 'tickets') {
      rows = branchTickets.map((t) => ({
        RefID: t.refId,
        Branch: t.branch,
        Customer: customerMap.get(t.customerId)?.name ?? '—',
        Priority: t.priority,
        Status: t.status,
        BookingDate: formatDate(t.bookingDate, settings.dateFormat),
        TurnaroundHrs: calculateTurnaroundHours(t.createdAt, t.completedAt) ?? '',
      }));
    } else if (reportType === 'parts') {
      rows = branchParts.map((p) => ({
        SKU: p.sku,
        Name: p.name,
        OnHand: p.quantityOnHand,
        Reserved: p.quantityReserved,
        Available: getAvailableStock(p),
        ReorderLevel: p.reorderLevel,
        Status: p.status,
        StockValueINR: p.quantityOnHand * p.unitCost,
      }));
    } else if (reportType === 'technicians') {
      rows = techUtil.map((t) => ({
        Technician: t.fullName,
        AssignedVisits: t.assigned,
        CompletedVisits: t.completed,
      }));
    } else {
      rows = branchInvoices.map((i) => ({
        Invoice: i.refId,
        Customer: customerMap.get(i.customerId)?.name ?? '—',
        TotalINR: i.grandTotal,
        PaidINR: i.paidAmount,
        BalanceINR: i.balanceDue,
        WarrantyUntil: formatDate(i.serviceWarrantyUntil, settings.dateFormat),
        ActiveWarranty: isWarrantyActive(i.serviceWarrantyUntil, today) ? 'Yes' : 'No',
        RepeatComplaint: i.repeatComplaintFlag ? 'Yes' : 'No',
      }));
    }
    if (!rows.length) {
      pushToast('No rows to export', undefined, 'warning');
      return;
    }
    if (fmt === 'csv') exportRowsToCSV(rows, `leo-fixhome-report-${reportType}.csv`);
    else exportRowsToExcel(rows, `leo-fixhome-report-${reportType}.xlsx`, reportType);
    pushToast('Report exported', `${rows.length} row(s) downloaded.`, 'success');
  };

  return (
    <div className="space-y-4">
      <div className="print-only">
        <PrintHeader documentTitle={`Analytics Report — ${reportType.toUpperCase()}`} />
      </div>

      <PageHeader
        title="Reports & Analytics"
        subtitle="Real-time metrics computed directly from stored records — filtered by active service hub"
        actions={
          <>
            <Select
              value={reportType}
              onChange={(e) => setReportType(e.target.value as typeof reportType)}
              className="h-8 w-44 text-xs"
            >
              <option value="tickets">Tickets & Turnaround</option>
              <option value="parts">Parts & Stock Alerts</option>
              <option value="technicians">Technician Utilization</option>
              <option value="warranties">Billing & Warranties</option>
            </Select>
            <Button variant="outline" size="sm" onClick={() => exportCurrentReport('csv')}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => exportCurrentReport('xlsx')}>
              <Download className="h-3.5 w-3.5" /> Excel
            </Button>
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" /> Print / PDF
            </Button>
          </>
        }
      />

      {/* Summary strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardBody className="p-3.5">
            <div className="text-[10px] uppercase text-slate-400">Open Tickets</div>
            <div className="mt-1 text-2xl font-bold tabular-nums">
              {branchTickets.filter((t) => !['Completed', 'Invoiced', 'Cancelled'].includes(t.status)).length}
            </div>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="p-3.5">
            <div className="text-[10px] uppercase text-slate-400">Avg Turnaround</div>
            <div className="mt-1 text-2xl font-bold tabular-nums">{avgTurnaround ? `${avgTurnaround}h` : '—'}</div>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="p-3.5">
            <div className="text-[10px] uppercase text-slate-400">Billed (Demo INR)</div>
            <div className="mt-1 text-2xl font-bold tabular-nums">{formatINRCompact(totalBilled)}</div>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="p-3.5">
            <div className="text-[10px] uppercase text-slate-400">Collected</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-emerald-600">{formatINRCompact(totalPaid)}</div>
          </CardBody>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Ticket Status Mix" />
          <CardBody className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={statusDist} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={86} label>
                  {statusDist.map((entry, idx) => (
                    <Cell key={entry.name} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Technician Visit Load" />
          <CardBody className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={techUtil} margin={{ top: 8, right: 8, left: -16, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="assigned" name="Assigned" fill="#1565D8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="completed" name="Completed" fill="#059669" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>
      </div>

      {/* Drill-down table */}
      <Card>
        <CardHeader title={`Detailed ${reportType.toUpperCase()} Table`} />
        <CardBody className="overflow-x-auto">
          {reportType === 'tickets' && (
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E1E6EC] text-left text-[11px] text-slate-500">
                  <th className="py-2">Ref</th>
                  <th className="py-2">Customer</th>
                  <th className="py-2">Branch</th>
                  <th className="py-2">Priority</th>
                  <th className="py-2">Status</th>
                  <th className="py-2 text-right">Turnaround</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {branchTickets.map((t) => {
                  const hrs = calculateTurnaroundHours(t.createdAt, t.completedAt);
                  return (
                    <tr key={t.id}>
                      <td className="py-2 font-mono font-semibold text-[#1565D8]">{t.refId}</td>
                      <td className="py-2">{customerMap.get(t.customerId)?.name ?? '—'}</td>
                      <td className="py-2">{t.branch}</td>
                      <td className="py-2"><StatusChip status={t.priority} /></td>
                      <td className="py-2"><StatusChip status={t.status} /></td>
                      <td className="py-2 text-right tabular-nums">{hrs !== null ? `${hrs}h` : 'Open'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {reportType === 'parts' && (
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E1E6EC] text-left text-[11px] text-slate-500">
                  <th className="py-2">SKU</th>
                  <th className="py-2">Part Name</th>
                  <th className="py-2 text-right">On Hand</th>
                  <th className="py-2 text-right">Reserved</th>
                  <th className="py-2 text-right">Available</th>
                  <th className="py-2 text-right">Stock Value</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {branchParts.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 font-mono font-semibold text-[#1565D8]">{p.sku}</td>
                    <td className="py-2">{p.name}</td>
                    <td className="py-2 text-right tabular-nums">{p.quantityOnHand}</td>
                    <td className="py-2 text-right tabular-nums">{p.quantityReserved}</td>
                    <td className="py-2 text-right font-semibold tabular-nums">{getAvailableStock(p)}</td>
                    <td className="py-2 text-right tabular-nums">{formatINR(p.quantityOnHand * p.unitCost)}</td>
                    <td className="py-2"><StatusChip status={p.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportType === 'technicians' && (
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E1E6EC] text-left text-[11px] text-slate-500">
                  <th className="py-2">Technician</th>
                  <th className="py-2 text-right">Assigned Visits</th>
                  <th className="py-2 text-right">Completed Visits</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {techUtil.map((t) => (
                  <tr key={t.fullName}>
                    <td className="py-2 font-semibold">{t.fullName}</td>
                    <td className="py-2 text-right tabular-nums">{t.assigned}</td>
                    <td className="py-2 text-right tabular-nums text-emerald-700 font-semibold">{t.completed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportType === 'warranties' && (
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E1E6EC] text-left text-[11px] text-slate-500">
                  <th className="py-2">Invoice</th>
                  <th className="py-2">Customer</th>
                  <th className="py-2 text-right">Total</th>
                  <th className="py-2 text-right">Paid</th>
                  <th className="py-2">Warranty Until</th>
                  <th className="py-2">Repeat?</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {branchInvoices.map((i) => (
                  <tr key={i.id}>
                    <td className="py-2 font-mono font-semibold text-[#1565D8]">{i.refId}</td>
                    <td className="py-2">{customerMap.get(i.customerId)?.name ?? '—'}</td>
                    <td className="py-2 text-right tabular-nums">{formatINR(i.grandTotal)}</td>
                    <td className="py-2 text-right tabular-nums">{formatINR(i.paidAmount)}</td>
                    <td className="py-2">{formatDate(i.serviceWarrantyUntil, settings.dateFormat)}</td>
                    <td className="py-2">{i.repeatComplaintFlag ? 'Yes' : 'No'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
