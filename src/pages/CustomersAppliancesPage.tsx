import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Archive, Download, Edit2, Eye, Plus, RotateCcw, Search, Wrench } from 'lucide-react';
import { useFixHomeStore } from '../store/useFixHomeStore';
import type { ApplianceRecord, ApplianceType, BranchCode, CustomerRecord } from '../types/domain';
import { can } from '../utils/permissions';
import { formatDate } from '../utils/format';
import { exportRowsToCSV, exportRowsToExcel } from '../utils/export';
import { hasErrors, validateAppliance, validateCustomer, type FieldErrors } from '../utils/validation';
import { PageHeader } from '../components/ui/PageHeader';
import { Button } from '../components/ui/Button';
import { Tabs } from '../components/ui/Tabs';
import { StatusChip } from '../components/ui/StatusChip';
import { DataTable, type ColumnDef } from '../components/shared/DataTable';
import { Field, Input, Select, Textarea } from '../components/ui/FormField';
import { Modal } from '../components/ui/Modal';

export function CustomersAppliancesPage() {
  const navigate = useNavigate();
  const activeRole = useFixHomeStore((s) => s.activeRole);
  const branch = useFixHomeStore((s) => s.selectedBranch);
  const settings = useFixHomeStore((s) => s.settings);
  const customers = useFixHomeStore((s) => s.customers);
  const appliances = useFixHomeStore((s) => s.appliances);
  const createCustomer = useFixHomeStore((s) => s.createCustomer);
  const updateCustomer = useFixHomeStore((s) => s.updateCustomer);
  const toggleArchiveCustomer = useFixHomeStore((s) => s.toggleArchiveCustomer);
  const createAppliance = useFixHomeStore((s) => s.createAppliance);
  const updateAppliance = useFixHomeStore((s) => s.updateAppliance);
  const toggleArchiveAppliance = useFixHomeStore((s) => s.toggleArchiveAppliance);
  const pushToast = useFixHomeStore((s) => s.pushToast);

  const canCreate = can(activeRole, 'customers', 'create');
  const canEdit = can(activeRole, 'customers', 'edit');
  const canArchive = can(activeRole, 'customers', 'archive');
  const canExport = can(activeRole, 'customers', 'export');

  const [tab, setTab] = useState<'appliances' | 'customers'>('appliances');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [showArchived, setShowArchived] = useState(false);

  // Customer modal
  const [custModalOpen, setCustModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerRecord | null>(null);
  const [custForm, setCustForm] = useState({
    name: '',
    phone: '',
    altPhone: '',
    email: '',
    address: '',
    area: '',
    city: 'Chennai',
    pincode: '',
    branch: settings.defaultBranch as BranchCode,
    customerType: 'Residential' as 'Residential' | 'Commercial',
    notes: '',
  });
  const [custErrors, setCustErrors] = useState<FieldErrors>({});

  // Appliance modal
  const [appModalOpen, setAppModalOpen] = useState(false);
  const [editingAppliance, setEditingAppliance] = useState<ApplianceRecord | null>(null);
  const [appForm, setAppForm] = useState({
    customerId: '',
    applianceType: 'Split AC' as ApplianceType,
    brand: '',
    model: '',
    serial: '',
    purchaseDate: '',
    warrantyUntil: '',
    warrantyNote: '',
    serviceAddress: '',
    status: 'Active' as ApplianceRecord['status'],
  });
  const [appErrors, setAppErrors] = useState<FieldErrors>({});

  const customerMap = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (c.archived !== showArchived) return false;
      if (branch !== 'ALL' && c.branch !== branch) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.refId.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.area.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q)
      );
    });
  }, [customers, search, branch, showArchived]);

  const filteredAppliances = useMemo(() => {
    const q = search.trim().toLowerCase();
    return appliances.filter((a) => {
      if (a.archived !== showArchived) return false;
      const cust = customerMap.get(a.customerId);
      if (branch !== 'ALL' && cust && cust.branch !== branch) return false;
      if (typeFilter !== 'ALL' && a.applianceType !== typeFilter) return false;
      if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        a.refId.toLowerCase().includes(q) ||
        a.brand.toLowerCase().includes(q) ||
        a.model.toLowerCase().includes(q) ||
        a.serial.toLowerCase().includes(q) ||
        a.serviceAddress.toLowerCase().includes(q) ||
        (cust?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [appliances, customerMap, search, branch, typeFilter, statusFilter, showArchived]);

  const openNewCustomer = () => {
    setEditingCustomer(null);
    setCustErrors({});
    setCustForm({
      name: '',
      phone: '',
      altPhone: '',
      email: '',
      address: '',
      area: '',
      city: 'Chennai',
      pincode: '',
      branch: branch === 'ALL' ? settings.defaultBranch : branch,
      customerType: 'Residential',
      notes: '',
    });
    setCustModalOpen(true);
  };

  const openEditCustomer = (c: CustomerRecord) => {
    setEditingCustomer(c);
    setCustErrors({});
    setCustForm({
      name: c.name,
      phone: c.phone,
      altPhone: c.altPhone ?? '',
      email: c.email ?? '',
      address: c.address,
      area: c.area,
      city: c.city,
      pincode: c.pincode,
      branch: c.branch,
      customerType: c.customerType,
      notes: c.notes ?? '',
    });
    setCustModalOpen(true);
  };

  const saveCustomer = () => {
    const errs = validateCustomer(custForm);
    if (hasErrors(errs)) {
      setCustErrors(errs);
      return;
    }
    const res = editingCustomer
      ? updateCustomer(editingCustomer.id, custForm)
      : createCustomer(custForm);
    if (!res.ok) {
      pushToast('Unable to save customer', res.error, 'error');
      return;
    }
    pushToast(
      editingCustomer ? 'Customer updated' : 'Customer created',
      `${res.data?.refId} — ${res.data?.name}`,
      'success'
    );
    setCustModalOpen(false);
  };

  const openNewAppliance = (presetCustomerId?: string) => {
    const cust = presetCustomerId ? customerMap.get(presetCustomerId) : undefined;
    setEditingAppliance(null);
    setAppErrors({});
    setAppForm({
      customerId: presetCustomerId ?? customers.find((c) => !c.archived)?.id ?? '',
      applianceType: 'Split AC',
      brand: '',
      model: '',
      serial: '',
      purchaseDate: '',
      warrantyUntil: '',
      warrantyNote: '',
      serviceAddress: cust?.address ?? '',
      status: 'Active',
    });
    setAppModalOpen(true);
  };

  const openEditAppliance = (a: ApplianceRecord) => {
    setEditingAppliance(a);
    setAppErrors({});
    setAppForm({
      customerId: a.customerId,
      applianceType: a.applianceType,
      brand: a.brand,
      model: a.model,
      serial: a.serial,
      purchaseDate: a.purchaseDate ?? '',
      warrantyUntil: a.warrantyUntil ?? '',
      warrantyNote: a.warrantyNote,
      serviceAddress: a.serviceAddress,
      status: a.status,
    });
    setAppModalOpen(true);
  };

  const saveAppliance = () => {
    const errs = validateAppliance(appForm);
    if (hasErrors(errs)) {
      setAppErrors(errs);
      return;
    }
    const res = editingAppliance
      ? updateAppliance(editingAppliance.id, appForm)
      : createAppliance({ ...appForm, attachments: [] });
    if (!res.ok) {
      pushToast('Unable to save appliance', res.error, 'error');
      return;
    }
    pushToast(
      editingAppliance ? 'Appliance updated' : 'Appliance registered',
      `${res.data?.refId} — ${res.data?.brand} ${res.data?.model}`,
      'success'
    );
    setAppModalOpen(false);
  };

  const handleExport = (format: 'csv' | 'xlsx') => {
    const rows =
      tab === 'appliances'
        ? filteredAppliances.map((a) => ({
            RefID: a.refId,
            Customer: customerMap.get(a.customerId)?.name ?? '—',
            Address: a.serviceAddress,
            ApplianceType: a.applianceType,
            Brand: a.brand,
            Model: a.model,
            Serial: a.serial,
            Status: a.status,
            WarrantyUntil: a.warrantyUntil ?? '',
            Updated: formatDate(a.updatedAt, settings.dateFormat),
          }))
        : filteredCustomers.map((c) => ({
            RefID: c.refId,
            Name: c.name,
            Phone: c.phone,
            Address: c.address,
            Area: c.area,
            City: c.city,
            Pincode: c.pincode,
            Branch: c.branch,
            Type: c.customerType,
            Updated: formatDate(c.updatedAt, settings.dateFormat),
          }));
    if (!rows.length) {
      pushToast('Nothing to export', 'No rows match the current filter.', 'warning');
      return;
    }
    if (format === 'csv') exportRowsToCSV(rows, `leo-fixhome-${tab}.csv`);
    else exportRowsToExcel(rows, `leo-fixhome-${tab}.xlsx`, tab);
    pushToast('Export downloaded', `${rows.length} record(s) exported as ${format.toUpperCase()}.`, 'success');
  };

  const applianceColumns: ColumnDef<ApplianceRecord>[] = [
    {
      key: 'refId',
      header: 'Ref ID',
      sortValue: (r) => r.refId,
      render: (r) => <span className="font-mono font-semibold text-[#1565D8]">{r.refId}</span>,
    },
    {
      key: 'customer',
      header: 'Customer',
      sortValue: (r) => customerMap.get(r.customerId)?.name ?? '',
      render: (r) => (
        <div className="min-w-[140px]">
          <div className="font-semibold text-[#1C232B] dark:text-white">
            {customerMap.get(r.customerId)?.name ?? '—'}
          </div>
          <div className="text-[10px] text-slate-500">
            {customerMap.get(r.customerId)?.phone}
          </div>
        </div>
      ),
    },
    {
      key: 'address',
      header: 'Address',
      render: (r) => (
        <span className="block max-w-[180px] truncate text-slate-600 dark:text-slate-300" title={r.serviceAddress}>
          {r.serviceAddress}
        </span>
      ),
    },
    {
      key: 'applianceType',
      header: 'Appliance Type',
      sortValue: (r) => r.applianceType,
      render: (r) => r.applianceType,
    },
    {
      key: 'brand',
      header: 'Brand',
      sortValue: (r) => r.brand,
      render: (r) => <span className="font-medium">{r.brand}</span>,
    },
    {
      key: 'model',
      header: 'Model',
      sortValue: (r) => r.model,
      render: (r) => r.model,
    },
    {
      key: 'serial',
      header: 'Serial',
      sortValue: (r) => r.serial,
      render: (r) => <span className="font-mono text-[11px]">{r.serial}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (r) => r.status,
      render: (r) => <StatusChip status={r.status} />,
    },
    {
      key: 'updatedAt',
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
          <Button
            variant="ghost"
            size="icon"
            title="View customer & appliance history"
            onClick={() => navigate(`/customers/${r.customerId}`)}
          >
            <Eye className="h-3.5 w-3.5" />
          </Button>
          {canEdit && (
            <Button variant="ghost" size="icon" title="Edit appliance" onClick={() => openEditAppliance(r)}>
              <Edit2 className="h-3.5 w-3.5" />
            </Button>
          )}
          {canArchive && (
            <Button
              variant="ghost"
              size="icon"
              title={r.archived ? 'Restore' : 'Archive'}
              onClick={() => {
                const res = toggleArchiveAppliance(r.id, !r.archived);
                if (!res.ok) pushToast('Action blocked', res.error, 'error');
                else pushToast(r.archived ? 'Appliance restored' : 'Appliance archived', r.refId, 'success');
              }}
            >
              {r.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
            </Button>
          )}
        </div>
      ),
    },
  ];

  const customerColumns: ColumnDef<CustomerRecord>[] = [
    {
      key: 'refId',
      header: 'Ref ID',
      sortValue: (r) => r.refId,
      render: (r) => <span className="font-mono font-semibold text-[#1565D8]">{r.refId}</span>,
    },
    {
      key: 'name',
      header: 'Customer',
      sortValue: (r) => r.name,
      render: (r) => (
        <div>
          <div className="font-semibold text-[#1C232B] dark:text-white">{r.name}</div>
          <div className="text-[10px] text-slate-500">{r.customerType} • {r.branch}</div>
        </div>
      ),
    },
    { key: 'phone', header: 'Mobile', render: (r) => <span className="whitespace-nowrap">{r.phone}</span> },
    {
      key: 'address',
      header: 'Address',
      render: (r) => (
        <span className="block max-w-[220px] truncate text-slate-600 dark:text-slate-300" title={r.address}>
          {r.address}
        </span>
      ),
    },
    {
      key: 'city',
      header: 'City',
      sortValue: (r) => r.city,
      render: (r) => `${r.area}, ${r.city}`,
    },
    {
      key: 'count',
      header: 'Appliances',
      align: 'center',
      sortValue: (r) => appliances.filter((a) => a.customerId === r.id && !a.archived).length,
      render: (r) => (
        <span className="rounded-full bg-[#EAF2FE] px-2 py-0.5 text-[11px] font-semibold text-[#1565D8]">
          {appliances.filter((a) => a.customerId === r.id && !a.archived).length}
        </span>
      ),
    },
    {
      key: 'updatedAt',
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
          <Button variant="ghost" size="icon" title="View history" onClick={() => navigate(`/customers/${r.id}`)}>
            <Eye className="h-3.5 w-3.5" />
          </Button>
          {canEdit && (
            <Button variant="ghost" size="icon" title="Edit customer" onClick={() => openEditCustomer(r)}>
              <Edit2 className="h-3.5 w-3.5" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            title="Raise ticket"
            onClick={() => navigate(`/tickets?new=1&customerId=${r.id}`)}
          >
            <Wrench className="h-3.5 w-3.5" />
          </Button>
          {canArchive && (
            <Button
              variant="ghost"
              size="icon"
              title={r.archived ? 'Restore' : 'Archive'}
              onClick={() => {
                const res = toggleArchiveCustomer(r.id, !r.archived);
                if (!res.ok) pushToast('Action blocked', res.error, 'error');
                else pushToast(r.archived ? 'Customer restored' : 'Customer archived', r.refId, 'success');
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
        title="Customer & Appliances"
        subtitle="Customer profiles, registered appliance serials, warranty notes, and linked service history"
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
              <>
                <Button variant="outline" size="sm" onClick={openNewCustomer}>
                  <Plus className="h-3.5 w-3.5" />
                  New Customer
                </Button>
                <Button size="sm" onClick={() => openNewAppliance()}>
                  <Plus className="h-3.5 w-3.5" />
                  Register Appliance
                </Button>
              </>
            )}
          </>
        }
      />

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          tabs={[
            { key: 'appliances', label: 'Appliance Registry', count: appliances.filter((a) => !a.archived).length },
            { key: 'customers', label: 'Customers', count: customers.filter((c) => !c.archived).length },
          ]}
          value={tab}
          onChange={setTab}
        />

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, serial, model, ref..."
              className="h-8 w-56 pl-8 text-xs"
            />
          </div>
          {tab === 'appliances' && (
            <>
              <Select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="h-8 w-36 text-xs"
                aria-label="Filter by appliance type"
              >
                <option value="ALL">All Types</option>
                {settings.applianceTypes.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </Select>
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-8 w-36 text-xs"
                aria-label="Filter by warranty status"
              >
                <option value="ALL">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Under Warranty">Under Warranty</option>
                <option value="Out of Warranty">Out of Warranty</option>
                <option value="Retired">Retired</option>
              </Select>
            </>
          )}
          <Button
            variant={showArchived ? 'secondary' : 'outline'}
            size="sm"
            onClick={() => setShowArchived((s) => !s)}
          >
            <Archive className="h-3.5 w-3.5" />
            {showArchived ? 'Viewing Archived' : 'Active'}
          </Button>
        </div>
      </div>

      {tab === 'appliances' ? (
        <DataTable
          rows={filteredAppliances}
          columns={applianceColumns}
          onRowClick={(r) => navigate(`/customers/${r.customerId}`)}
          emptyTitle="No appliances found"
          emptyDescription="Register a customer appliance or clear active filters."
        />
      ) : (
        <DataTable
          rows={filteredCustomers}
          columns={customerColumns}
          onRowClick={(r) => navigate(`/customers/${r.id}`)}
          emptyTitle="No customers found"
          emptyDescription="Add a customer profile or adjust search filters."
        />
      )}

      {/* Customer Modal */}
      <Modal
        open={custModalOpen}
        onClose={() => setCustModalOpen(false)}
        title={editingCustomer ? `Edit Customer (${editingCustomer.refId})` : 'New Customer'}
        subtitle="Indian mobile format and 6-digit pincode validated locally."
        footer={
          <>
            <Button variant="outline" onClick={() => setCustModalOpen(false)}>Cancel</Button>
            <Button onClick={saveCustomer}>{editingCustomer ? 'Save Changes' : 'Create Customer'}</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Customer Name" required error={custErrors.name} className="sm:col-span-2">
            <Input
              value={custForm.name}
              hasError={Boolean(custErrors.name)}
              onChange={(e) => setCustForm({ ...custForm, name: e.target.value })}
              placeholder="e.g. Anandhi Balasubramanian"
            />
          </Field>
          <Field label="Mobile Number" required error={custErrors.phone}>
            <Input
              value={custForm.phone}
              hasError={Boolean(custErrors.phone)}
              onChange={(e) => setCustForm({ ...custForm, phone: e.target.value })}
              placeholder="+91 98401 12345"
            />
          </Field>
          <Field label="Email (optional)" error={custErrors.email}>
            <Input
              value={custForm.email}
              hasError={Boolean(custErrors.email)}
              onChange={(e) => setCustForm({ ...custForm, email: e.target.value })}
              placeholder="customer.demo@example.in"
            />
          </Field>
          <Field label="Street Address" required error={custErrors.address} className="sm:col-span-2">
            <Input
              value={custForm.address}
              hasError={Boolean(custErrors.address)}
              onChange={(e) => setCustForm({ ...custForm, address: e.target.value })}
              placeholder="Door No, Street, Landmark"
            />
          </Field>
          <Field label="Locality / Area" required error={custErrors.area}>
            <Input
              value={custForm.area}
              hasError={Boolean(custErrors.area)}
              onChange={(e) => setCustForm({ ...custForm, area: e.target.value })}
              placeholder="e.g. Adyar"
            />
          </Field>
          <Field label="City" required error={custErrors.city}>
            <Input
              value={custForm.city}
              hasError={Boolean(custErrors.city)}
              onChange={(e) => setCustForm({ ...custForm, city: e.target.value })}
            />
          </Field>
          <Field label="Pincode" required error={custErrors.pincode}>
            <Input
              value={custForm.pincode}
              hasError={Boolean(custErrors.pincode)}
              onChange={(e) => setCustForm({ ...custForm, pincode: e.target.value })}
              placeholder="600020"
            />
          </Field>
          <Field label="Service Hub">
            <Select
              value={custForm.branch}
              onChange={(e) => setCustForm({ ...custForm, branch: e.target.value as BranchCode })}
            >
              {settings.branches.map((b) => (
                <option key={b.code} value={b.code}>{b.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Customer Type">
            <Select
              value={custForm.customerType}
              onChange={(e) => setCustForm({ ...custForm, customerType: e.target.value as 'Residential' | 'Commercial' })}
            >
              <option value="Residential">Residential</option>
              <option value="Commercial">Commercial</option>
            </Select>
          </Field>
          <Field label="Notes" className="sm:col-span-2">
            <Textarea
              value={custForm.notes}
              onChange={(e) => setCustForm({ ...custForm, notes: e.target.value })}
              placeholder="Preferred slot, parking/gate instructions..."
            />
          </Field>
        </div>
      </Modal>

      {/* Appliance Modal */}
      <Modal
        open={appModalOpen}
        onClose={() => setAppModalOpen(false)}
        title={editingAppliance ? `Edit Appliance (${editingAppliance.refId})` : 'Register Appliance'}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setAppModalOpen(false)}>Cancel</Button>
            <Button onClick={saveAppliance}>{editingAppliance ? 'Save Changes' : 'Register Appliance'}</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Customer" required error={appErrors.customerId} className="sm:col-span-2">
            <Select
              value={appForm.customerId}
              hasError={Boolean(appErrors.customerId)}
              onChange={(e) => {
                const cust = customerMap.get(e.target.value);
                setAppForm({
                  ...appForm,
                  customerId: e.target.value,
                  serviceAddress: appForm.serviceAddress || cust?.address || '',
                });
              }}
            >
              <option value="">Select customer...</option>
              {customers.filter((c) => !c.archived).map((c) => (
                <option key={c.id} value={c.id}>{c.name} — {c.area}, {c.city}</option>
              ))}
            </Select>
          </Field>
          <Field label="Appliance Type" required error={appErrors.applianceType}>
            <Select
              value={appForm.applianceType}
              onChange={(e) => setAppForm({ ...appForm, applianceType: e.target.value as ApplianceType })}
            >
              {settings.applianceTypes.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </Select>
          </Field>
          <Field label="Brand" required error={appErrors.brand}>
            <Input
              value={appForm.brand}
              hasError={Boolean(appErrors.brand)}
              onChange={(e) => setAppForm({ ...appForm, brand: e.target.value })}
              placeholder="e.g. Daikin, LG, Samsung"
            />
          </Field>
          <Field label="Model" required error={appErrors.model}>
            <Input
              value={appForm.model}
              hasError={Boolean(appErrors.model)}
              onChange={(e) => setAppForm({ ...appForm, model: e.target.value })}
              placeholder="e.g. FTKM50UV16 1.5T"
            />
          </Field>
          <Field label="Serial Number" required error={appErrors.serial}>
            <Input
              value={appForm.serial}
              hasError={Boolean(appErrors.serial)}
              onChange={(e) => setAppForm({ ...appForm, serial: e.target.value })}
              placeholder="Unique unit serial"
            />
          </Field>
          <Field label="Service Address" required error={appErrors.serviceAddress} className="sm:col-span-2">
            <Input
              value={appForm.serviceAddress}
              hasError={Boolean(appErrors.serviceAddress)}
              onChange={(e) => setAppForm({ ...appForm, serviceAddress: e.target.value })}
            />
          </Field>
          <Field label="Purchase Date">
            <Input
              type="date"
              value={appForm.purchaseDate}
              onChange={(e) => setAppForm({ ...appForm, purchaseDate: e.target.value })}
            />
          </Field>
          <Field label="Warranty Valid Until">
            <Input
              type="date"
              value={appForm.warrantyUntil}
              onChange={(e) => setAppForm({ ...appForm, warrantyUntil: e.target.value })}
            />
          </Field>
          <Field label="Status">
            <Select
              value={appForm.status}
              onChange={(e) => setAppForm({ ...appForm, status: e.target.value as ApplianceRecord['status'] })}
            >
              <option value="Active">Active</option>
              <option value="Under Warranty">Under Warranty</option>
              <option value="Out of Warranty">Out of Warranty</option>
              <option value="Retired">Retired</option>
            </Select>
          </Field>
          <Field label="Warranty Note" className="sm:col-span-2">
            <Textarea
              value={appForm.warrantyNote}
              onChange={(e) => setAppForm({ ...appForm, warrantyNote: e.target.value })}
              placeholder="Coverage details, exclusions, invoice ref..."
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
