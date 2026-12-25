import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Eye, Plus, Search, ShieldCheck } from 'lucide-react';
import { useFixHomeStore } from '../store/useFixHomeStore';
import type { InvoiceRecord } from '../types/domain';
import { isWarrantyActive } from '../utils/calculations';
import { can } from '../utils/permissions';
import { formatDate, formatINR, todayISO } from '../utils/format';
import { exportRowsToCSV, exportRowsToExcel } from '../utils/export';
import { PageHeader } from '../components/ui/PageHeader';
import { Button } from '../components/ui/Button';
import { StatusChip } from '../components/ui/StatusChip';
import { DataTable, type ColumnDef } from '../components/shared/DataTable';
import { Field, Input, Select, Textarea } from '../components/ui/FormField';
import { Modal } from '../components/ui/Modal';

export function BillingWarrantyPage() {
  const navigate = useNavigate();
  const activeRole = useFixHomeStore((s) => s.activeRole);
  const branch = useFixHomeStore((s) => s.selectedBranch);
  const settings = useFixHomeStore((s) => s.settings);
  const invoices = useFixHomeStore((s) => s.invoices);
  const tickets = useFixHomeStore((s) => s.tickets);
  const customers = useFixHomeStore((s) => s.customers);
  const createInvoiceFromTicket = useFixHomeStore((s) => s.createInvoiceFromTicket);
  const pushToast = useFixHomeStore((s) => s.pushToast);

  const canCreate = can(activeRole, 'billing', 'create');
  const canExport = can(activeRole, 'billing', 'export');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [ticketId, setTicketId] = useState('');
  const [summary, setSummary] = useState('');
  const [warrantyDays, setWarrantyDays] = useState(settings.defaultWarrantyDays);

  const customerMap = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);
  const ticketMap = useMemo(() => new Map(tickets.map((t) => [t.id, t])), [tickets]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((i) => {
      if (i.archived) return false;
      if (branch !== 'ALL' && i.branch !== branch) return false;
      if (statusFilter !== 'ALL' && i.status !== statusFilter) return false;
      if (!q) return true;
      const c = customerMap.get(i.customerId);
      const t = ticketMap.get(i.ticketId);
      return (
        i.refId.toLowerCase().includes(q) ||
        i.completedWorkSummary.toLowerCase().includes(q) ||
        (c?.name.toLowerCase().includes(q) ?? false) ||
        (t?.refId.toLowerCase().includes(q) ?? false)
      );
    });
  }, [invoices, branch, statusFilter, search, customerMap, ticketMap]);

  const invoiceableTickets = useMemo(
    () =>
      tickets.filter(
        (t) =>
          !t.archived &&
          !['Cancelled', 'New'].includes(t.status) &&
          !invoices.some((i) => i.ticketId === t.id && i.status !== 'Void' && !i.archived)
      ),
    [tickets, invoices]
  );

  const handleCreate = () => {
    if (!ticketId) {
      pushToast('Select a service ticket', undefined, 'warning');
      return;
    }
    const res = createInvoiceFromTicket({
      ticketId,
      completedWorkSummary: summary,
      serviceWarrantyDays: warrantyDays,
    });
    if (!res.ok) {
      pushToast('Cannot create invoice', res.error, 'error');
      return;
    }
    pushToast('Draft invoice created', `${res.data?.refId}`, 'success');
    setModalOpen(false);
    if (res.data) navigate(`/billing/${res.data.id}`);
  };

  const handleExport = (fmt: 'csv' | 'xlsx') => {
    const rows = filtered.map((i) => ({
      Invoice: i.refId,
      Ticket: ticketMap.get(i.ticketId)?.refId ?? '—',
      Customer: customerMap.get(i.customerId)?.name ?? '—',
      IssueDate: formatDate(i.issueDate, settings.dateFormat),
      GrandTotalINR: i.grandTotal,
      PaidINR: i.paidAmount,
      BalanceINR: i.balanceDue,
      Status: i.status,
      WarrantyUntil: formatDate(i.serviceWarrantyUntil, settings.dateFormat),
      RepeatComplaint: i.repeatComplaintFlag ? 'Yes' : 'No',
    }));
    if (!rows.length) return;
    if (fmt === 'csv') exportRowsToCSV(rows, 'leo-fixhome-invoices.csv');
    else exportRowsToExcel(rows, 'leo-fixhome-invoices.xlsx', 'Invoices');
    pushToast('Export downloaded', `${rows.length} invoice(s) exported.`, 'success');
  };

  const today = todayISO();

  const columns: ColumnDef<InvoiceRecord>[] = [
    {
      key: 'refId',
      header: 'Invoice',
      sortValue: (r) => r.refId,
      render: (r) => <span className="font-mono font-semibold text-[#1565D8]">{r.refId}</span>,
    },
    {
      key: 'ticket',
      header: 'Ticket & Customer',
      sortValue: (r) => customerMap.get(r.customerId)?.name ?? '',
      render: (r) => (
        <div>
          <div className="font-semibold">{customerMap.get(r.customerId)?.name ?? '—'}</div>
          <div className="font-mono text-[10px] text-slate-500">{ticketMap.get(r.ticketId)?.refId ?? '—'}</div>
        </div>
      ),
    },
    {
      key: 'work',
      header: 'Completed Work',
      render: (r) => (
        <span className="block max-w-[200px] truncate text-slate-600 dark:text-slate-300" title={r.completedWorkSummary}>
          {r.completedWorkSummary}
        </span>
      ),
    },
    {
      key: 'total',
      header: 'Total',
      align: 'right',
      sortValue: (r) => r.grandTotal,
      render: (r) => <span className="font-semibold">{formatINR(r.grandTotal)}</span>,
    },
    {
      key: 'paid',
      header: 'Paid',
      align: 'right',
      sortValue: (r) => r.paidAmount,
      render: (r) => <span className="text-emerald-700 dark:text-emerald-400">{formatINR(r.paidAmount)}</span>,
    },
    {
      key: 'balance',
      header: 'Balance',
      align: 'right',
      sortValue: (r) => r.balanceDue,
      render: (r) => (
        <span className={r.balanceDue > 0 ? 'font-semibold text-amber-700 dark:text-amber-400' : 'text-slate-400'}>
          {formatINR(r.balanceDue)}
        </span>
      ),
    },
    {
      key: 'warranty',
      header: 'Service Warranty',
      render: (r) => (
        <div className="whitespace-nowrap text-[11px]">
          <span className="inline-flex items-center gap-1 font-medium">
            <ShieldCheck
              className={`h-3.5 w-3.5 ${
                isWarrantyActive(r.serviceWarrantyUntil, today) ? 'text-emerald-600' : 'text-slate-400'
              }`}
            />
            {formatDate(r.serviceWarrantyUntil, settings.dateFormat)}
          </span>
          {r.repeatComplaintFlag && (
            <div className="text-[10px] font-semibold text-rose-600">Repeat Complaint</div>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (r) => r.status,
      render: (r) => <StatusChip status={r.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <Button
          variant="ghost"
          size="icon"
          title="Open invoice & warranty"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/billing/${r.id}`);
          }}
        >
          <Eye className="h-3.5 w-3.5" />
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Billing & Service Warranty"
        subtitle="Draft/posted invoices, partial payments, refunds, warranty tracking, and reopen ticket workflow"
        actions={
          <>
            {canExport && (
              <>
                <Button variant="outline" size="sm" onClick={() => handleExport('csv')}>
                  <Download className="h-3.5 w-3.5" /> CSV
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleExport('xlsx')}>
                  <Download className="h-3.5 w-3.5" /> Excel
                </Button>
              </>
            )}
            {canCreate && (
              <Button size="sm" onClick={() => setModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> Create Invoice
              </Button>
            )}
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice, ticket, customer..."
            className="h-8 w-60 pl-8 text-xs"
          />
        </div>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-8 w-40 text-xs">
          <option value="ALL">All Statuses</option>
          <option value="Draft">Draft</option>
          <option value="Posted">Posted</option>
          <option value="Partially Paid">Partially Paid</option>
          <option value="Paid">Paid</option>
          <option value="Void">Void</option>
        </Select>
      </div>

      <DataTable
        rows={filtered}
        columns={columns}
        onRowClick={(r) => navigate(`/billing/${r.id}`)}
        emptyTitle="No invoices match"
        emptyDescription="Create a draft invoice from a completed service ticket."
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create Draft Invoice from Ticket"
        subtitle="Line items and prices are automatically pulled from the approved estimate if available."
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate}>Create Draft Invoice</Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Service Ticket" required>
            <Select
              value={ticketId}
              onChange={(e) => {
                setTicketId(e.target.value);
                const t = ticketMap.get(e.target.value);
                if (t && !summary) setSummary(t.completionNote || t.issueDescription);
              }}
            >
              <option value="">Select ticket...</option>
              {invoiceableTickets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.refId} — {customerMap.get(t.customerId)?.name} ({t.status})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Service Warranty Period (days)">
            <Input
              type="number"
              min="0"
              value={warrantyDays}
              onChange={(e) => setWarrantyDays(Math.max(0, Number(e.target.value) || 0))}
            />
          </Field>
          <Field label="Completed Work Summary">
            <Textarea value={summary} onChange={(e) => setSummary(e.target.value)} />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
