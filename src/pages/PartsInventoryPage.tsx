import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeftRight, Download, Eye, Plus, Search } from 'lucide-react';
import { useFixHomeStore } from '../store/useFixHomeStore';
import type { ApplianceType, BranchCode, SparePartRecord, StockMovementType } from '../types/domain';
import { getAvailableStock } from '../utils/calculations';
import { can } from '../utils/permissions';
import { formatDate, formatINR } from '../utils/format';
import { exportRowsToCSV, exportRowsToExcel } from '../utils/export';
import { hasErrors, validatePart, type FieldErrors } from '../utils/validation';
import { PageHeader } from '../components/ui/PageHeader';
import { Button } from '../components/ui/Button';
import { StatusChip } from '../components/ui/StatusChip';
import { DataTable, type ColumnDef } from '../components/shared/DataTable';
import { Field, Input, Select, Textarea } from '../components/ui/FormField';
import { Modal } from '../components/ui/Modal';

export function PartsInventoryPage() {
  const navigate = useNavigate();
  const activeRole = useFixHomeStore((s) => s.activeRole);
  const branch = useFixHomeStore((s) => s.selectedBranch);
  const settings = useFixHomeStore((s) => s.settings);
  const parts = useFixHomeStore((s) => s.parts);
  const tickets = useFixHomeStore((s) => s.tickets);
  const createPart = useFixHomeStore((s) => s.createPart);
  const recordStockMovement = useFixHomeStore((s) => s.recordStockMovement);
  const pushToast = useFixHomeStore((s) => s.pushToast);

  const canCreate = can(activeRole, 'inventory', 'create');
  const canEdit = can(activeRole, 'inventory', 'edit');
  const canExport = can(activeRole, 'inventory', 'export');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [movOpen, setMovOpen] = useState(false);

  const [form, setForm] = useState({
    sku: '',
    name: '',
    category: 'AC Electrical',
    applianceCompatibility: ['Split AC'] as ApplianceType[],
    supplier: '',
    supplierPhone: '',
    locationBin: 'A1-01',
    branch: settings.defaultBranch as BranchCode,
    quantityOnHand: 0,
    unitCost: 0,
    retailPrice: 0,
    reorderLevel: 3,
    unit: 'pcs' as SparePartRecord['unit'],
  });
  const [errors, setErrors] = useState<FieldErrors>({});

  const [movForm, setMovForm] = useState({
    partId: '',
    type: 'Receipt' as StockMovementType,
    quantity: 1,
    ticketId: '',
    note: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return parts.filter((p) => {
      if (p.archived) return false;
      if (branch !== 'ALL' && p.branch !== branch) return false;
      if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.sku.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.supplier.toLowerCase().includes(q) ||
        p.refId.toLowerCase().includes(q)
      );
    });
  }, [parts, branch, statusFilter, search]);

  const handleSavePart = () => {
    const errs = validatePart(form);
    if (hasErrors(errs)) {
      setErrors(errs);
      return;
    }
    const res = createPart(form);
    if (!res.ok) {
      pushToast('Cannot add part', res.error, 'error');
      return;
    }
    pushToast('Spare part added', `${res.data?.sku} created.`, 'success');
    setModalOpen(false);
  };

  const handleSaveMovement = () => {
    if (!movForm.partId) {
      pushToast('Select a spare part', undefined, 'warning');
      return;
    }
    const res = recordStockMovement({
      partId: movForm.partId,
      type: movForm.type,
      quantity: Number(movForm.quantity),
      ticketId: movForm.ticketId || undefined,
      note: movForm.note,
    });
    if (!res.ok) {
      pushToast('Stock movement blocked', res.error, 'error');
      return;
    }
    pushToast('Stock updated', `${movForm.type} logged (${res.data?.refId}).`, 'success');
    setMovOpen(false);
  };

  const handleExport = (fmt: 'csv' | 'xlsx') => {
    const rows = filtered.map((p) => ({
      RefID: p.refId,
      SKU: p.sku,
      Name: p.name,
      Compatibility: p.applianceCompatibility.join(', '),
      OnHand: p.quantityOnHand,
      Reserved: p.quantityReserved,
      Available: getAvailableStock(p),
      Supplier: p.supplier,
      CostINR: p.unitCost,
      RetailINR: p.retailPrice,
      ReorderLevel: p.reorderLevel,
      Status: p.status,
    }));
    if (!rows.length) return;
    if (fmt === 'csv') exportRowsToCSV(rows, 'leo-fixhome-parts.csv');
    else exportRowsToExcel(rows, 'leo-fixhome-parts.xlsx', 'Parts');
    pushToast('Export downloaded', `${rows.length} SKU(s) exported.`, 'success');
  };

  const columns: ColumnDef<SparePartRecord>[] = [
    {
      key: 'refId',
      header: 'Ref ID',
      sortValue: (r) => r.refId,
      render: (r) => <span className="font-mono text-[11px] font-semibold text-slate-500">{r.refId}</span>,
    },
    {
      key: 'sku',
      header: 'SKU & Part',
      sortValue: (r) => r.sku,
      render: (r) => (
        <div className="min-w-[170px]">
          <div className="font-mono font-semibold text-[#1565D8]">{r.sku}</div>
          <div className="text-[11px] text-[#1C232B] dark:text-white">{r.name}</div>
        </div>
      ),
    },
    {
      key: 'compat',
      header: 'Compatibility',
      render: (r) => (
        <span className="text-[11px] text-slate-600 dark:text-slate-300">
          {r.applianceCompatibility.join(', ')}
        </span>
      ),
    },
    {
      key: 'qty',
      header: 'On Hand / Res / Avail',
      align: 'center',
      sortValue: (r) => getAvailableStock(r),
      render: (r) => (
        <div className="font-mono text-[11px] tabular-nums whitespace-nowrap">
          <span className="font-semibold">{r.quantityOnHand}</span>
          <span className="text-slate-400"> / </span>
          <span className="text-amber-700 dark:text-amber-400">{r.quantityReserved}</span>
          <span className="text-slate-400"> / </span>
          <span className="font-bold text-emerald-700 dark:text-emerald-400">{getAvailableStock(r)}</span>
        </div>
      ),
    },
    {
      key: 'supplier',
      header: 'Supplier',
      sortValue: (r) => r.supplier,
      render: (r) => <span className="block max-w-[140px] truncate">{r.supplier}</span>,
    },
    {
      key: 'cost',
      header: 'Cost',
      align: 'right',
      sortValue: (r) => r.unitCost,
      render: (r) => formatINR(r.unitCost),
    },
    {
      key: 'retail',
      header: 'Retail',
      align: 'right',
      sortValue: (r) => r.retailPrice,
      render: (r) => <span className="font-semibold">{formatINR(r.retailPrice)}</span>,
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
          <Button variant="ghost" size="icon" title="Open part & ledger" onClick={() => navigate(`/inventory/${r.id}`)}>
            <Eye className="h-3.5 w-3.5" />
          </Button>
          {canEdit && (
            <Button
              variant="ghost"
              size="icon"
              title="Record stock movement"
              onClick={() => {
                setMovForm({ partId: r.id, type: 'Receipt', quantity: 1, ticketId: '', note: '' });
                setMovOpen(true);
              }}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Parts Inventory"
        subtitle="Track spare SKUs, appliance compatibility, reservations, issues, returns, and reorder alerts"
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
            {canEdit && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setMovForm({ partId: parts[0]?.id ?? '', type: 'Receipt', quantity: 1, ticketId: '', note: '' });
                  setMovOpen(true);
                }}
              >
                <ArrowLeftRight className="h-3.5 w-3.5" /> Record Movement
              </Button>
            )}
            {canCreate && (
              <Button size="sm" onClick={() => setModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> Add Spare Part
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
            placeholder="Search SKU, name, supplier..."
            className="h-8 w-60 pl-8 text-xs"
          />
        </div>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-8 w-40 text-xs">
          <option value="ALL">All Stock States</option>
          <option value="In Stock">In Stock</option>
          <option value="Low Stock">Low Stock</option>
          <option value="Out of Stock">Out of Stock</option>
          <option value="Discontinued">Discontinued</option>
        </Select>
      </div>

      <DataTable
        rows={filtered}
        columns={columns}
        onRowClick={(r) => navigate(`/inventory/${r.id}`)}
        emptyTitle="No spare parts match"
        emptyDescription="Add a spare part SKU or adjust filters."
      />

      {/* Add Part Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Spare Part SKU"
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={handleSavePart}>Save Part</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="SKU" required error={errors.sku}>
            <Input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} placeholder="AC-FAN-MTR01" />
          </Field>
          <Field label="Part Name" required error={errors.name}>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Indoor Blower Motor" />
          </Field>
          <Field label="Supplier" required error={errors.supplier}>
            <Input value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })} />
          </Field>
          <Field label="Hub / Branch">
            <Select value={form.branch} onChange={(e) => setForm({ ...form, branch: e.target.value as BranchCode })}>
              {settings.branches.map((b) => (
                <option key={b.code} value={b.code}>{b.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Opening Quantity" required error={errors.quantityOnHand}>
            <Input type="number" min="0" value={form.quantityOnHand} onChange={(e) => setForm({ ...form, quantityOnHand: Number(e.target.value) || 0 })} />
          </Field>
          <Field label="Reorder Level" required error={errors.reorderLevel}>
            <Input type="number" min="0" value={form.reorderLevel} onChange={(e) => setForm({ ...form, reorderLevel: Number(e.target.value) || 0 })} />
          </Field>
          <Field label="Unit Cost (₹)" required error={errors.unitCost}>
            <Input type="number" min="0" value={form.unitCost} onChange={(e) => setForm({ ...form, unitCost: Number(e.target.value) || 0 })} />
          </Field>
          <Field label="Retail Price (₹)" required error={errors.retailPrice}>
            <Input type="number" min="0" value={form.retailPrice} onChange={(e) => setForm({ ...form, retailPrice: Number(e.target.value) || 0 })} />
          </Field>
          <Field label="Primary Compatibility" className="sm:col-span-2">
            <Select
              value={form.applianceCompatibility[0]}
              onChange={(e) => setForm({ ...form, applianceCompatibility: [e.target.value as ApplianceType] })}
            >
              {settings.applianceTypes.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </Select>
          </Field>
        </div>
      </Modal>

      {/* Stock Movement Modal */}
      <Modal
        open={movOpen}
        onClose={() => setMovOpen(false)}
        title="Record Stock Movement"
        subtitle="All movements are appended to the immutable inventory ledger."
        footer={
          <>
            <Button variant="outline" onClick={() => setMovOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveMovement}>Post Movement</Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Spare Part" required>
            <Select value={movForm.partId} onChange={(e) => setMovForm({ ...movForm, partId: e.target.value })}>
              {parts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} — {p.name} (Avail: {getAvailableStock(p)})
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Movement Type" required>
              <Select value={movForm.type} onChange={(e) => setMovForm({ ...movForm, type: e.target.value as StockMovementType })}>
                <option value="Receipt">Receipt (+ stock)</option>
                <option value="Reserve">Reserve for ticket</option>
                <option value="Issue">Issue (- stock)</option>
                <option value="Return">Return (+ stock)</option>
                <option value="Adjustment">Adjustment (+/-)</option>
              </Select>
            </Field>
            <Field label={movForm.type === 'Adjustment' ? 'Signed Quantity' : 'Quantity'} required>
              <Input
                type="number"
                value={movForm.quantity}
                onChange={(e) => setMovForm({ ...movForm, quantity: Number(e.target.value) })}
              />
            </Field>
          </div>
          <Field label="Linked Ticket (optional)">
            <Select value={movForm.ticketId} onChange={(e) => setMovForm({ ...movForm, ticketId: e.target.value })}>
              <option value="">None</option>
              {tickets.filter((t) => !t.archived).map((t) => (
                <option key={t.id} value={t.id}>{t.refId} — {t.status}</option>
              ))}
            </Select>
          </Field>
          <Field label="Note">
            <Textarea value={movForm.note} onChange={(e) => setMovForm({ ...movForm, note: e.target.value })} placeholder="Supplier invoice ref or audit note..." />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
