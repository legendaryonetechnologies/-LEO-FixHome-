import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Archive,
  Copy,
  Download,
  Eye,
  LayoutGrid,
  List,
  Plus,
  RotateCcw,
  Search,
} from 'lucide-react';
import { useFixHomeStore } from '../store/useFixHomeStore';
import type {
  BranchCode,
  ServiceTicketRecord,
  TicketPriority,
  TicketStatus,
} from '../types/domain';
import { can } from '../utils/permissions';
import { formatDate, formatTime12h, todayISO } from '../utils/format';
import { exportRowsToCSV, exportRowsToExcel } from '../utils/export';
import { hasErrors, validateTicket, type FieldErrors } from '../utils/validation';
import { PageHeader } from '../components/ui/PageHeader';
import { Button } from '../components/ui/Button';
import { StatusChip } from '../components/ui/StatusChip';
import { DataTable, type ColumnDef } from '../components/shared/DataTable';
import { Field, Input, Select, Textarea } from '../components/ui/FormField';
import { Modal } from '../components/ui/Modal';

const BOARD_COLUMNS: { title: string; statuses: TicketStatus[] }[] = [
  { title: 'New & Scheduled', statuses: ['New', 'Scheduled', 'Reopened'] },
  { title: 'Assigned & Diagnosing', statuses: ['Assigned', 'Diagnosing'] },
  { title: 'Approval & Parts Wait', statuses: ['Awaiting Approval', 'Approved', 'Awaiting Parts'] },
  { title: 'In Progress', statuses: ['In Progress'] },
  { title: 'Completed & Invoiced', statuses: ['Completed', 'Invoiced'] },
];

export function ServiceTicketsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const activeRole = useFixHomeStore((s) => s.activeRole);
  const branch = useFixHomeStore((s) => s.selectedBranch);
  const settings = useFixHomeStore((s) => s.settings);
  const customers = useFixHomeStore((s) => s.customers);
  const appliances = useFixHomeStore((s) => s.appliances);
  const technicians = useFixHomeStore((s) => s.technicians);
  const tickets = useFixHomeStore((s) => s.tickets);
  const createTicket = useFixHomeStore((s) => s.createTicket);
  const duplicateTicket = useFixHomeStore((s) => s.duplicateTicket);
  const toggleArchiveTicket = useFixHomeStore((s) => s.toggleArchiveTicket);
  const transitionTicketStatus = useFixHomeStore((s) => s.transitionTicketStatus);
  const pushToast = useFixHomeStore((s) => s.pushToast);

  const canCreate = can(activeRole, 'tickets', 'create');
  const canArchive = can(activeRole, 'tickets', 'archive');
  const canExport = can(activeRole, 'tickets', 'export');

  const [viewMode, setViewMode] = useState<'table' | 'board'>('table');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [techFilter, setTechFilter] = useState('ALL');
  const [showArchived, setShowArchived] = useState(false);

  // Create Ticket modal
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    customerId: '',
    applianceId: '',
    branch: settings.defaultBranch as BranchCode,
    symptomCategory: settings.symptomCategories[0] ?? 'Not Cooling / Heating',
    issueDescription: '',
    priority: 'Normal' as TicketPriority,
    bookingDate: todayISO(),
    bookingSlotStart: '10:00',
    bookingSlotEnd: '12:00',
    assignedTechnicianId: '',
    source: 'Phone Call' as ServiceTicketRecord['source'],
  });
  const [errors, setErrors] = useState<FieldErrors>({});

  useEffect(() => {
    if (searchParams.get('new') === '1' && canCreate) {
      const presetCust = searchParams.get('customerId') ?? '';
      const presetApp = searchParams.get('applianceId') ?? '';
      const cust = customers.find((c) => c.id === presetCust);
      setForm((prev) => ({
        ...prev,
        customerId: presetCust || customers.find((c) => !c.archived)?.id || '',
        applianceId: presetApp || '',
        branch: cust?.branch ?? (branch === 'ALL' ? settings.defaultBranch : branch),
      }));
      setModalOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, canCreate, customers, branch, settings.defaultBranch]);

  const customerMap = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);
  const applianceMap = useMemo(() => new Map(appliances.map((a) => [a.id, a])), [appliances]);
  const techMap = useMemo(() => new Map(technicians.map((t) => [t.id, t])), [technicians]);

  const customerAppliances = useMemo(
    () => appliances.filter((a) => a.customerId === form.customerId && !a.archived),
    [appliances, form.customerId]
  );

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (t.archived !== showArchived) return false;
      if (branch !== 'ALL' && t.branch !== branch) return false;
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
      if (priorityFilter !== 'ALL' && t.priority !== priorityFilter) return false;
      if (techFilter !== 'ALL' && t.assignedTechnicianId !== techFilter) return false;
      if (!q) return true;
      const cust = customerMap.get(t.customerId);
      const app = applianceMap.get(t.applianceId);
      return (
        t.refId.toLowerCase().includes(q) ||
        t.issueDescription.toLowerCase().includes(q) ||
        (cust?.name.toLowerCase().includes(q) ?? false) ||
        (app?.brand.toLowerCase().includes(q) ?? false) ||
        (app?.serial.toLowerCase().includes(q) ?? false)
      );
    });
  }, [tickets, branch, statusFilter, priorityFilter, techFilter, showArchived, search, customerMap, applianceMap]);

  const openNew = () => {
    setErrors({});
    const firstCust = customers.find((c) => !c.archived && (branch === 'ALL' || c.branch === branch)) ?? customers[0];
    setForm({
      customerId: firstCust?.id ?? '',
      applianceId: '',
      branch: firstCust?.branch ?? settings.defaultBranch,
      symptomCategory: settings.symptomCategories[0] ?? 'Not Cooling / Heating',
      issueDescription: '',
      priority: 'Normal',
      bookingDate: todayISO(),
      bookingSlotStart: '10:00',
      bookingSlotEnd: '12:00',
      assignedTechnicianId: '',
      source: 'Phone Call',
    });
    setModalOpen(true);
  };

  const handleCreate = () => {
    const errs = validateTicket(form);
    if (hasErrors(errs)) {
      setErrors(errs);
      return;
    }
    const res = createTicket({
      ...form,
      assignedTechnicianId: form.assignedTechnicianId || undefined,
      status: form.assignedTechnicianId ? 'Assigned' : 'New',
      attachments: [],
    });
    if (!res.ok) {
      pushToast('Cannot create ticket', res.error, 'error');
      return;
    }
    pushToast('Ticket created', `${res.data?.refId} logged successfully.`, 'success');
    setModalOpen(false);
    if (res.data) navigate(`/tickets/${res.data.id}`);
  };

  const handleExport = (fmt: 'csv' | 'xlsx') => {
    const rows = filteredTickets.map((t) => {
      const cust = customerMap.get(t.customerId);
      const app = applianceMap.get(t.applianceId);
      const tech = t.assignedTechnicianId ? techMap.get(t.assignedTechnicianId) : undefined;
      return {
        RefID: t.refId,
        Branch: t.branch,
        Customer: cust?.name ?? '—',
        Appliance: app ? `${app.brand} ${app.model} (${app.applianceType})` : '—',
        Issue: t.issueDescription,
        Priority: t.priority,
        BookingDate: formatDate(t.bookingDate, settings.dateFormat),
        Slot: `${t.bookingSlotStart}-${t.bookingSlotEnd}`,
        Technician: tech?.name ?? 'Unassigned',
        Status: t.status,
        Updated: formatDate(t.updatedAt, settings.dateFormat),
      };
    });
    if (!rows.length) {
      pushToast('Nothing to export', 'No tickets match current filters.', 'warning');
      return;
    }
    if (fmt === 'csv') exportRowsToCSV(rows, 'leo-fixhome-tickets.csv');
    else exportRowsToExcel(rows, 'leo-fixhome-tickets.xlsx', 'Tickets');
    pushToast('Export downloaded', `${rows.length} ticket(s) exported.`, 'success');
  };

  const columns: ColumnDef<ServiceTicketRecord>[] = [
    {
      key: 'refId',
      header: 'Ref ID',
      sortValue: (r) => r.refId,
      render: (r) => <span className="font-mono font-semibold text-[#1565D8]">{r.refId}</span>,
    },
    {
      key: 'appliance',
      header: 'Appliance & Customer',
      sortValue: (r) => customerMap.get(r.customerId)?.name ?? '',
      render: (r) => {
        const cust = customerMap.get(r.customerId);
        const app = applianceMap.get(r.applianceId);
        return (
          <div className="min-w-[160px]">
            <div className="font-semibold text-[#1C232B] dark:text-white">
              {app ? `${app.brand} ${app.applianceType}` : '—'}
            </div>
            <div className="text-[10px] text-slate-500">
              {cust?.name ?? '—'} • {cust?.area ?? r.branch}
            </div>
          </div>
        );
      },
    },
    {
      key: 'issue',
      header: 'Issue Description',
      render: (r) => (
        <span className="block max-w-[230px] truncate text-slate-600 dark:text-slate-300" title={r.issueDescription}>
          {r.issueDescription}
        </span>
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      sortValue: (r) => ['Low', 'Normal', 'High', 'Urgent'].indexOf(r.priority),
      render: (r) => <StatusChip status={r.priority} />,
    },
    {
      key: 'slot',
      header: 'Booking Slot',
      sortValue: (r) => `${r.bookingDate} ${r.bookingSlotStart}`,
      render: (r) => (
        <div className="whitespace-nowrap text-[11px]">
          <div className="font-medium">{formatDate(r.bookingDate, settings.dateFormat)}</div>
          <div className="text-slate-500">
            {formatTime12h(r.bookingSlotStart)}–{formatTime12h(r.bookingSlotEnd)}
          </div>
        </div>
      ),
    },
    {
      key: 'technician',
      header: 'Assigned Tech',
      sortValue: (r) => (r.assignedTechnicianId ? techMap.get(r.assignedTechnicianId)?.name ?? '' : 'zzz'),
      render: (r) =>
        r.assignedTechnicianId ? (
          <span className="font-medium">{techMap.get(r.assignedTechnicianId)?.name ?? '—'}</span>
        ) : (
          <span className="text-slate-400 italic">Unassigned</span>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (r) => r.status,
      render: (r) => <StatusChip status={r.status} />,
    },
    {
      key: 'updated',
      header: 'Updated',
      sortValue: (r) => r.updatedAt,
      render: (r) => (
        <span className="text-[11px] text-slate-500 whitespace-nowrap">
          {formatDate(r.updatedAt, settings.dateFormat)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button variant="ghost" size="icon" title="Open ticket" onClick={() => navigate(`/tickets/${r.id}`)}>
            <Eye className="h-3.5 w-3.5" />
          </Button>
          {canCreate && (
            <Button
              variant="ghost"
              size="icon"
              title="Duplicate ticket"
              onClick={() => {
                const res = duplicateTicket(r.id);
                if (res.ok && res.data) {
                  pushToast('Ticket duplicated', `Created ${res.data.refId}`, 'success');
                }
              }}
            >
              <Copy className="h-3.5 w-3.5" />
            </Button>
          )}
          {canArchive && (
            <Button
              variant="ghost"
              size="icon"
              title={r.archived ? 'Restore' : 'Archive'}
              onClick={() => {
                const res = toggleArchiveTicket(r.id, !r.archived);
                if (!res.ok) pushToast('Action blocked', res.error, 'error');
                else pushToast(r.archived ? 'Ticket restored' : 'Ticket archived', r.refId, 'success');
              }}
            >
              {r.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Service Tickets"
        subtitle="Raise tickets, schedule visit slots, assign technicians, and monitor workflow stage board"
        actions={
          <>
            {canExport && (
              <>
                <Button variant="outline" size="sm" onClick={() => handleExport('csv')}>
                  <Download className="h-3.5 w-3.5" />
                  CSV
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleExport('xlsx')}>
                  <Download className="h-3.5 w-3.5" />
                  Excel
                </Button>
              </>
            )}
            {canCreate && (
              <Button size="sm" onClick={openNew}>
                <Plus className="h-3.5 w-3.5" />
                New Ticket
              </Button>
            )}
          </>
        }
      />

      {/* Filter bar + view switch */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ref, customer, serial, issue..."
              className="h-8 w-56 pl-8 text-xs"
            />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-8 w-36 text-xs">
            <option value="ALL">All Statuses</option>
            {['New', 'Scheduled', 'Assigned', 'Diagnosing', 'Awaiting Approval', 'Approved', 'Awaiting Parts', 'In Progress', 'Completed', 'Invoiced', 'Reopened', 'Cancelled'].map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </Select>
          <Select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="h-8 w-32 text-xs">
            <option value="ALL">All Priorities</option>
            {['Low', 'Normal', 'High', 'Urgent'].map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </Select>
          <Select value={techFilter} onChange={(e) => setTechFilter(e.target.value)} className="h-8 w-36 text-xs">
            <option value="ALL">All Technicians</option>
            {technicians.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </Select>
          <Button variant={showArchived ? 'secondary' : 'outline'} size="sm" onClick={() => setShowArchived((v) => !v)}>
            <Archive className="h-3.5 w-3.5" />
            {showArchived ? 'Archived' : 'Active'}
          </Button>
        </div>

        <div className="inline-flex rounded-lg border border-[#E1E6EC] bg-slate-100 p-0.5 dark:border-[#27313D] dark:bg-[#121820]">
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
              viewMode === 'table'
                ? 'bg-white text-[#1565D8] shadow-xs dark:bg-[#1E2833] dark:text-blue-300'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            Table
          </button>
          <button
            type="button"
            onClick={() => setViewMode('board')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
              viewMode === 'board'
                ? 'bg-white text-[#1565D8] shadow-xs dark:bg-[#1E2833] dark:text-blue-300'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Ticket Board
          </button>
        </div>
      </div>

      {viewMode === 'table' ? (
        <DataTable
          rows={filteredTickets}
          columns={columns}
          onRowClick={(r) => navigate(`/tickets/${r.id}`)}
          emptyTitle="No service tickets match"
          emptyDescription="Adjust filters or create a new service ticket."
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
          {BOARD_COLUMNS.map((col) => {
            const colTickets = filteredTickets.filter((t) => col.statuses.includes(t.status));
            return (
              <div
                key={col.title}
                className="flex flex-col rounded-xl border border-[#E1E6EC] bg-slate-50/70 p-2.5 dark:border-[#27313D] dark:bg-[#121820]"
              >
                <div className="mb-2.5 flex items-center justify-between px-1">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                    {col.title}
                  </span>
                  <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#1565D8] shadow-2xs dark:bg-[#1E2833] dark:text-blue-300">
                    {colTickets.length}
                  </span>
                </div>
                <div className="space-y-2">
                  {colTickets.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-[11px] text-slate-400 dark:border-slate-700">
                      Empty
                    </div>
                  ) : (
                    colTickets.map((t) => {
                      const cust = customerMap.get(t.customerId);
                      const app = applianceMap.get(t.applianceId);
                      const tech = t.assignedTechnicianId ? techMap.get(t.assignedTechnicianId) : undefined;
                      return (
                        <div
                          key={t.id}
                          className="rounded-lg border border-[#E1E6EC] bg-white p-2.5 shadow-2xs transition-colors hover:border-[#1565D8]/60 dark:border-[#2A3441] dark:bg-[#171E26]"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <Link
                              to={`/tickets/${t.id}`}
                              className="font-mono text-[11px] font-bold text-[#1565D8] hover:underline"
                            >
                              {t.refId}
                            </Link>
                            <StatusChip status={t.priority} />
                          </div>
                          <div className="mt-1 text-xs font-semibold text-[#1C232B] dark:text-white">
                            {app?.brand} {app?.applianceType}
                          </div>
                          <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500 dark:text-slate-400">
                            {t.issueDescription}
                          </p>
                          <div className="mt-2 flex items-center justify-between text-[10px] text-slate-500">
                            <span className="truncate">{cust?.name}</span>
                            <span className="shrink-0">{formatDate(t.bookingDate, settings.dateFormat)}</span>
                          </div>
                          <div className="mt-1.5 flex items-center justify-between gap-1 border-t border-slate-100 pt-1.5 dark:border-slate-800">
                            <span className="truncate text-[10px] font-medium text-slate-600 dark:text-slate-300">
                              {tech?.name ?? 'Unassigned'}
                            </span>
                            <StatusChip status={t.status} />
                          </div>
                          {t.status === 'New' && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="mt-2 h-6 w-full text-[10px]"
                              onClick={() => {
                                const res = transitionTicketStatus(t.id, 'Scheduled');
                                if (res.ok) pushToast('Scheduled', `${t.refId} moved to Scheduled`, 'success');
                              }}
                            >
                              Mark Scheduled
                            </Button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Ticket Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create Service Ticket"
        subtitle="Conflicts are checked automatically if a technician is assigned."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate}>Create Ticket</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Customer" required error={errors.customerId}>
            <Select
              value={form.customerId}
              hasError={Boolean(errors.customerId)}
              onChange={(e) => {
                const c = customerMap.get(e.target.value);
                setForm({
                  ...form,
                  customerId: e.target.value,
                  applianceId: '',
                  branch: c?.branch ?? form.branch,
                });
              }}
            >
              <option value="">Select customer...</option>
              {customers.filter((c) => !c.archived).map((c) => (
                <option key={c.id} value={c.id}>{c.name} ({c.area}, {c.city})</option>
              ))}
            </Select>
          </Field>
          <Field label="Appliance" required error={errors.applianceId}>
            <Select
              value={form.applianceId}
              hasError={Boolean(errors.applianceId)}
              onChange={(e) => setForm({ ...form, applianceId: e.target.value })}
            >
              <option value="">Select appliance...</option>
              {customerAppliances.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.brand} {a.model} ({a.applianceType} • {a.serial})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Issue Description" required error={errors.issueDescription} className="sm:col-span-2">
            <Textarea
              value={form.issueDescription}
              hasError={Boolean(errors.issueDescription)}
              onChange={(e) => setForm({ ...form, issueDescription: e.target.value })}
              placeholder="Customer-reported symptom and observations..."
            />
          </Field>
          <Field label="Symptom Category">
            <Select
              value={form.symptomCategory}
              onChange={(e) => setForm({ ...form, symptomCategory: e.target.value })}
            >
              {settings.symptomCategories.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </Select>
          </Field>
          <Field label="Priority">
            <Select
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value as TicketPriority })}
            >
              <option value="Low">Low</option>
              <option value="Normal">Normal</option>
              <option value="High">High</option>
              <option value="Urgent">Urgent</option>
            </Select>
          </Field>
          <Field label="Booking Date" required error={errors.bookingDate}>
            <Input
              type="date"
              value={form.bookingDate}
              onChange={(e) => setForm({ ...form, bookingDate: e.target.value })}
            />
          </Field>
          <Field label="Slot Time" required error={errors.bookingSlotEnd}>
            <div className="flex items-center gap-2">
              <Input
                type="time"
                value={form.bookingSlotStart}
                onChange={(e) => setForm({ ...form, bookingSlotStart: e.target.value })}
              />
              <span className="text-xs text-slate-400">to</span>
              <Input
                type="time"
                value={form.bookingSlotEnd}
                hasError={Boolean(errors.bookingSlotEnd)}
                onChange={(e) => setForm({ ...form, bookingSlotEnd: e.target.value })}
              />
            </div>
          </Field>
          <Field label="Assign Technician (optional)">
            <Select
              value={form.assignedTechnicianId}
              onChange={(e) => setForm({ ...form, assignedTechnicianId: e.target.value })}
            >
              <option value="">Assign later</option>
              {technicians
                .filter((t) => !t.archived && t.status !== 'On Leave')
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.branch} • {t.shiftName})
                  </option>
                ))}
            </Select>
          </Field>
          <Field label="Intake Source">
            <Select
              value={form.source}
              onChange={(e) => setForm({ ...form, source: e.target.value as ServiceTicketRecord['source'] })}
            >
              <option value="Phone Call">Phone Call</option>
              <option value="Walk-in">Walk-in</option>
              <option value="WhatsApp (Demo)">WhatsApp (Demo)</option>
              <option value="Web Form (Demo)">Web Form (Demo)</option>
              <option value="Repeat Warranty">Repeat Warranty</option>
            </Select>
          </Field>
        </div>
      </Modal>
    </div>
  );
}
