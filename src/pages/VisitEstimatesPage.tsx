import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Download, Eye, Plus, Search, Trash2 } from 'lucide-react';
import { useFixHomeStore } from '../store/useFixHomeStore';
import type { EstimateLabourLine, EstimatePartLine, VisitEstimateRecord } from '../types/domain';
import { calculateEstimateTotals } from '../utils/calculations';
import { can } from '../utils/permissions';
import { formatDate, formatINR, todayISO } from '../utils/format';
import { exportRowsToCSV, exportRowsToExcel } from '../utils/export';
import { hasErrors, validateEstimate, type FieldErrors } from '../utils/validation';
import { PageHeader } from '../components/ui/PageHeader';
import { Button } from '../components/ui/Button';
import { StatusChip } from '../components/ui/StatusChip';
import { DataTable, type ColumnDef } from '../components/shared/DataTable';
import { Field, Input, Select, Textarea } from '../components/ui/FormField';
import { Modal } from '../components/ui/Modal';

export function VisitEstimatesPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const activeRole = useFixHomeStore((s) => s.activeRole);
  const settings = useFixHomeStore((s) => s.settings);
  const estimates = useFixHomeStore((s) => s.estimates);
  const tickets = useFixHomeStore((s) => s.tickets);
  const customers = useFixHomeStore((s) => s.customers);
  const technicians = useFixHomeStore((s) => s.technicians);
  const parts = useFixHomeStore((s) => s.parts);
  const createEstimate = useFixHomeStore((s) => s.createEstimate);
  const pushToast = useFixHomeStore((s) => s.pushToast);

  const canCreate = can(activeRole, 'estimates', 'create');
  const canExport = can(activeRole, 'estimates', 'export');

  const [search, setSearch] = useState('');
  const [approvalFilter, setApprovalFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);

  const [ticketId, setTicketId] = useState('');
  const [technicianId, setTechnicianId] = useState('');
  const [visitDate, setVisitDate] = useState(todayISO());
  const [visitTime, setVisitTime] = useState('10:30');
  const [findingsNote, setFindingsNote] = useState('');
  const [recommendedService, setRecommendedService] = useState('');
  const [labourLines, setLabourLines] = useState<EstimateLabourLine[]>([
    { id: 'l-1', description: 'Diagnostic & Standard Service', hours: 1, rate: 500, lineTotal: 500 },
  ]);
  const [partLines, setPartLines] = useState<EstimatePartLine[]>([]);
  const [discount, setDiscount] = useState(0);
  const [taxRate, setTaxRate] = useState(settings.defaultTaxRate);
  const [safetyAck, setSafetyAck] = useState(true);
  const [errors, setErrors] = useState<FieldErrors>({});

  useEffect(() => {
    if (searchParams.get('new') === '1' && canCreate) {
      const presetTicket = searchParams.get('ticketId') ?? '';
      const t = tickets.find((x) => x.id === presetTicket);
      setTicketId(presetTicket);
      setTechnicianId(t?.assignedTechnicianId ?? technicians[0]?.id ?? '');
      setModalOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, canCreate, tickets, technicians]);

  const ticketMap = useMemo(() => new Map(tickets.map((t) => [t.id, t])), [tickets]);
  const customerMap = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);
  const techMap = useMemo(() => new Map(technicians.map((t) => [t.id, t])), [technicians]);

  const previewTotals = useMemo(
    () => calculateEstimateTotals(labourLines, partLines, discount, taxRate),
    [labourLines, partLines, discount, taxRate]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return estimates.filter((e) => {
      if (e.archived) return false;
      if (approvalFilter !== 'ALL' && e.approvalStatus !== approvalFilter) return false;
      if (!q) return true;
      const t = ticketMap.get(e.ticketId);
      const c = t ? customerMap.get(t.customerId) : undefined;
      return (
        e.refId.toLowerCase().includes(q) ||
        e.recommendedService.toLowerCase().includes(q) ||
        e.findingsNote.toLowerCase().includes(q) ||
        (t?.refId.toLowerCase().includes(q) ?? false) ||
        (c?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [estimates, approvalFilter, search, ticketMap, customerMap]);

  const addPartLine = (partId: string) => {
    const part = parts.find((p) => p.id === partId);
    if (!part) return;
    setPartLines((prev) => [
      ...prev,
      {
        id: `pl-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        partId: part.id,
        skuSnapshot: part.sku,
        nameSnapshot: part.name,
        quantity: 1,
        unitPrice: part.retailPrice,
        lineTotal: part.retailPrice,
        reserved: false,
        issued: false,
        returnedQty: 0,
      },
    ]);
  };

  const handleSave = () => {
    const errs = validateEstimate({
      ticketId,
      technicianId,
      visitDate,
      findingsNote,
      recommendedService,
      safetyDisclaimerAcknowledged: safetyAck,
    });
    if (hasErrors(errs)) {
      setErrors(errs);
      return;
    }
    const res = createEstimate({
      ticketId,
      technicianId,
      visitDate,
      visitTime,
      findingsNote,
      recommendedService,
      labourLines,
      partLines,
      discount,
      taxRate,
      safetyDisclaimerAcknowledged: safetyAck,
    });
    if (!res.ok) {
      pushToast('Unable to save estimate', res.error, 'error');
      return;
    }
    pushToast('Estimate created', `${res.data?.refId} saved as draft.`, 'success');
    setModalOpen(false);
    if (res.data) navigate(`/estimates/${res.data.id}`);
  };

  const handleExport = (fmt: 'csv' | 'xlsx') => {
    const rows = filtered.map((e) => ({
      RefID: e.refId,
      Ticket: ticketMap.get(e.ticketId)?.refId ?? '—',
      VisitDate: formatDate(e.visitDate, settings.dateFormat),
      Technician: techMap.get(e.technicianId)?.name ?? '—',
      RecommendedService: e.recommendedService,
      LabourINR: e.labourTotal,
      PartsINR: e.partsTotal,
      TaxINR: e.taxAmount,
      TotalINR: e.estimateTotal,
      ApprovalStatus: e.approvalStatus,
    }));
    if (!rows.length) return;
    if (fmt === 'csv') exportRowsToCSV(rows, 'leo-fixhome-estimates.csv');
    else exportRowsToExcel(rows, 'leo-fixhome-estimates.xlsx', 'Estimates');
    pushToast('Export downloaded', `${rows.length} estimate(s) exported.`, 'success');
  };

  const columns: ColumnDef<VisitEstimateRecord>[] = [
    {
      key: 'refId',
      header: 'Ref ID',
      sortValue: (r) => r.refId,
      render: (r) => <span className="font-mono font-semibold text-[#1565D8]">{r.refId}</span>,
    },
    {
      key: 'ticket',
      header: 'Ticket',
      sortValue: (r) => ticketMap.get(r.ticketId)?.refId ?? '',
      render: (r) => {
        const t = ticketMap.get(r.ticketId);
        const c = t ? customerMap.get(t.customerId) : undefined;
        return (
          <div>
            <div className="font-mono font-semibold">{t?.refId ?? '—'}</div>
            <div className="text-[10px] text-slate-500">{c?.name}</div>
          </div>
        );
      },
    },
    {
      key: 'visitDate',
      header: 'Visit Date',
      sortValue: (r) => r.visitDate,
      render: (r) => formatDate(r.visitDate, settings.dateFormat),
    },
    {
      key: 'findings',
      header: 'Findings Note',
      render: (r) => (
        <span className="block max-w-[200px] truncate text-slate-600 dark:text-slate-300" title={r.findingsNote}>
          {r.findingsNote}
        </span>
      ),
    },
    {
      key: 'recommended',
      header: 'Recommended Service',
      render: (r) => (
        <span className="block max-w-[180px] truncate" title={r.recommendedService}>
          {r.recommendedService}
        </span>
      ),
    },
    {
      key: 'labour',
      header: 'Labour',
      align: 'right',
      sortValue: (r) => r.labourTotal,
      render: (r) => formatINR(r.labourTotal),
    },
    {
      key: 'parts',
      header: 'Parts',
      align: 'right',
      sortValue: (r) => r.partsTotal,
      render: (r) => formatINR(r.partsTotal),
    },
    {
      key: 'total',
      header: 'Total',
      align: 'right',
      sortValue: (r) => r.estimateTotal,
      render: (r) => <span className="font-semibold">{formatINR(r.estimateTotal)}</span>,
    },
    {
      key: 'approval',
      header: 'Approval',
      sortValue: (r) => r.approvalStatus,
      render: (r) => <StatusChip status={r.approvalStatus} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <Button variant="ghost" size="icon" title="Open estimate" onClick={(e) => { e.stopPropagation(); navigate(`/estimates/${r.id}`); }}>
          <Eye className="h-3.5 w-3.5" />
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Visit & Estimate"
        subtitle="Record-only technician inspection findings, labour & parts quotes, and customer approval gate"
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
                <Plus className="h-3.5 w-3.5" /> New Visit Estimate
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
            placeholder="Search estimate, ticket, customer..."
            className="h-8 w-60 pl-8 text-xs"
          />
        </div>
        <Select value={approvalFilter} onChange={(e) => setApprovalFilter(e.target.value)} className="h-8 w-44 text-xs">
          <option value="ALL">All Approval States</option>
          <option value="Draft">Draft</option>
          <option value="Pending Approval">Pending Approval</option>
          <option value="Approved">Approved</option>
          <option value="Rejected">Rejected</option>
        </Select>
      </div>

      <DataTable
        rows={filtered}
        columns={columns}
        onRowClick={(r) => navigate(`/estimates/${r.id}`)}
        emptyTitle="No estimates recorded"
        emptyDescription="Create a visit estimate from an active service ticket."
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="New Visit & Estimate"
        subtitle="Notes are fictional record-only inspection summaries — no hazardous repair instructions."
        size="xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={handleSave}>Save Draft Estimate</Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Service Ticket" required error={errors.ticketId}>
              <Select value={ticketId} onChange={(e) => setTicketId(e.target.value)}>
                <option value="">Select ticket...</option>
                {tickets.filter((t) => !t.archived && t.status !== 'Cancelled').map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.refId} — {customerMap.get(t.customerId)?.name} ({t.status})
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Inspecting Technician" required error={errors.technicianId}>
              <Select value={technicianId} onChange={(e) => setTechnicianId(e.target.value)}>
                <option value="">Select technician...</option>
                {technicians.map((t) => (
                  <option key={t.id} value={t.id}>{t.name} ({t.branch})</option>
                ))}
              </Select>
            </Field>
            <Field label="Visit Date" required error={errors.visitDate}>
              <Input type="date" value={visitDate} onChange={(e) => setVisitDate(e.target.value)} />
            </Field>
            <Field label="Visit Time">
              <Input type="time" value={visitTime} onChange={(e) => setVisitTime(e.target.value)} />
            </Field>
            <Field label="Findings Note (Record-only)" required error={errors.findingsNote} className="sm:col-span-2">
              <Textarea
                value={findingsNote}
                onChange={(e) => setFindingsNote(e.target.value)}
                placeholder="Observed symptom summary only (no hazardous DIY or live electrical instructions)."
              />
            </Field>
            <Field label="Recommended Service" required error={errors.recommendedService} className="sm:col-span-2">
              <Input
                value={recommendedService}
                onChange={(e) => setRecommendedService(e.target.value)}
                placeholder="e.g. Standard part replacement and functional check"
              />
            </Field>
          </div>

          {/* Labour Lines */}
          <div className="space-y-2 rounded-lg border border-[#E1E6EC] p-3 dark:border-[#27313D]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Labour Charges</span>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setLabourLines((prev) => [
                    ...prev,
                    { id: `l-${Date.now()}`, description: '', hours: 1, rate: 450, lineTotal: 450 },
                  ])
                }
              >
                <Plus className="h-3 w-3" /> Add Labour
              </Button>
            </div>
            {labourLines.map((l, idx) => (
              <div key={l.id} className="grid grid-cols-12 gap-2 items-center">
                <Input
                  className="col-span-6 h-8 text-xs"
                  placeholder="Service description"
                  value={l.description}
                  onChange={(e) => {
                    const copy = [...labourLines];
                    copy[idx] = { ...l, description: e.target.value };
                    setLabourLines(copy);
                  }}
                />
                <Input
                  className="col-span-2 h-8 text-xs"
                  type="number"
                  min="0"
                  step="0.5"
                  value={l.hours}
                  onChange={(e) => {
                    const h = Math.max(0, Number(e.target.value) || 0);
                    const copy = [...labourLines];
                    copy[idx] = { ...l, hours: h, lineTotal: h * l.rate };
                    setLabourLines(copy);
                  }}
                />
                <Input
                  className="col-span-3 h-8 text-xs"
                  type="number"
                  min="0"
                  value={l.rate}
                  onChange={(e) => {
                    const r = Math.max(0, Number(e.target.value) || 0);
                    const copy = [...labourLines];
                    copy[idx] = { ...l, rate: r, lineTotal: l.hours * r };
                    setLabourLines(copy);
                  }}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  className="col-span-1"
                  onClick={() => setLabourLines((prev) => prev.filter((x) => x.id !== l.id))}
                >
                  <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                </Button>
              </div>
            ))}
          </div>

          {/* Part Lines */}
          <div className="space-y-2 rounded-lg border border-[#E1E6EC] p-3 dark:border-[#27313D]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold">Spare Parts</span>
              <Select
                className="h-8 w-64 text-xs"
                value=""
                onChange={(e) => {
                  if (e.target.value) addPartLine(e.target.value);
                }}
              >
                <option value="">+ Add part from inventory...</option>
                {parts.filter((p) => !p.archived).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.sku} — {p.name} ({formatINR(p.retailPrice)})
                  </option>
                ))}
              </Select>
            </div>
            {partLines.length === 0 ? (
              <p className="text-[11px] text-slate-400">No spare parts added (labour-only quote).</p>
            ) : (
              partLines.map((pl, idx) => (
                <div key={pl.id} className="grid grid-cols-12 gap-2 items-center text-xs">
                  <div className="col-span-6 truncate font-medium">
                    <span className="font-mono text-[#1565D8]">{pl.skuSnapshot}</span> — {pl.nameSnapshot}
                  </div>
                  <Input
                    className="col-span-2 h-8 text-xs"
                    type="number"
                    min="1"
                    value={pl.quantity}
                    onChange={(e) => {
                      const q = Math.max(1, Number(e.target.value) || 1);
                      const copy = [...partLines];
                      copy[idx] = { ...pl, quantity: q, lineTotal: q * pl.unitPrice };
                      setPartLines(copy);
                    }}
                  />
                  <div className="col-span-3 text-right font-semibold tabular-nums">
                    {formatINR(pl.quantity * pl.unitPrice)}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="col-span-1"
                    onClick={() => setPartLines((prev) => prev.filter((x) => x.id !== pl.id))}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                  </Button>
                </div>
              ))
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 items-end">
            <Field label="Discount (₹)">
              <Input type="number" min="0" value={discount} onChange={(e) => setDiscount(Math.max(0, Number(e.target.value) || 0))} />
            </Field>
            <Field label="Demo GST Rate (%)">
              <Input type="number" min="0" max="100" value={taxRate} onChange={(e) => setTaxRate(Math.max(0, Number(e.target.value) || 0))} />
            </Field>
            <div className="rounded-lg bg-[#EAF2FE] p-2.5 text-right dark:bg-blue-950/40">
              <div className="text-[10px] font-semibold uppercase text-[#1565D8]">Estimated Total</div>
              <div className="text-lg font-bold tabular-nums text-[#1C232B] dark:text-white">
                {formatINR(previewTotals.estimateTotal)}
              </div>
            </div>
          </div>

          <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={safetyAck}
              onChange={(e) => setSafetyAck(e.target.checked)}
              className="mt-0.5 rounded border-slate-300"
            />
            <span>I confirm these notes are record-only fictional inspection summaries and contain no hazardous repair instructions.</span>
          </label>
          {errors.safetyDisclaimerAcknowledged && (
            <p className="text-[11px] text-rose-600">{errors.safetyDisclaimerAcknowledged}</p>
          )}
        </div>
      </Modal>
    </div>
  );
}
