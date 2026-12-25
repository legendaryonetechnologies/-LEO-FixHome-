import { useState } from 'react';
import { Download, RotateCcw, Save, Upload } from 'lucide-react';
import { useFixHomeStore } from '../store/useFixHomeStore';
import { exportJSONBackup, parseAndValidateBackupJSON } from '../utils/export';
import { PERMISSIONS_MATRIX, ROLE_LIST, type ModuleKey } from '../utils/permissions';
import { PageHeader } from '../components/ui/PageHeader';
import { Card, CardBody, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Field, Input, Select } from '../components/ui/FormField';
import { ConfirmDialog } from '../components/ui/Modal';
import { Tabs } from '../components/ui/Tabs';

export function SettingsPage() {
  const state = useFixHomeStore();
  const settings = state.settings;
  const updateSettings = state.updateSettings;
  const importBackup = state.importBackup;
  const resetDemoData = state.resetDemoData;
  const pushToast = state.pushToast;

  const [tab, setTab] = useState<'business' | 'policies' | 'roles' | 'data'>('business');
  const [form, setForm] = useState(settings);
  const [resetOpen, setResetOpen] = useState(false);

  const handleSave = () => {
    updateSettings(form);
    pushToast('Settings saved', 'Changes applied to local demo configuration and printouts.', 'success');
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    const res = parseAndValidateBackupJSON(text);
    if (!res.valid || !res.data) {
      pushToast('Invalid backup file', res.error, 'error');
      return;
    }
    importBackup(res.data);
  };

  const modules: ModuleKey[] = [
    'dashboard',
    'customers',
    'tickets',
    'estimates',
    'inventory',
    'technicians',
    'billing',
    'reports',
    'settings',
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Settings & Administration"
        subtitle="Business profile, demo tax & warranty defaults, role visibility matrix, backup/restore, and reset"
        actions={
          <Button size="sm" onClick={handleSave}>
            <Save className="h-3.5 w-3.5" /> Save Settings
          </Button>
        }
      />

      <Tabs
        tabs={[
          { key: 'business', label: 'Business Profile' },
          { key: 'policies', label: 'Rates & Formats' },
          { key: 'roles', label: 'Roles Matrix (Demo)' },
          { key: 'data', label: 'Backup & Reset' },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'business' && (
        <Card>
          <CardHeader title="Business Profile" description="Shown on printable estimates, receipts, and reports." />
          <CardBody className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Business Name">
              <Input value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} />
            </Field>
            <Field label="Tagline">
              <Input value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} />
            </Field>
            <Field label="Phone">
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </Field>
            <Field label="Email">
              <Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </Field>
            <Field label="Demo GST Label">
              <Input value={form.gstDemoLabel} onChange={(e) => setForm({ ...form, gstDemoLabel: e.target.value })} />
            </Field>
            <Field label="Website">
              <Input value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} />
            </Field>
            <Field label="Registered Address" className="sm:col-span-2">
              <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </Field>
          </CardBody>
        </Card>
      )}

      {tab === 'policies' && (
        <Card>
          <CardHeader title="Service Policies & Formatting" description="Demo defaults — not tax or legal compliance advice." />
          <CardBody className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Default Demo GST (%)">
              <Input
                type="number"
                min="0"
                max="100"
                value={form.defaultTaxRate}
                onChange={(e) => setForm({ ...form, defaultTaxRate: Number(e.target.value) || 0 })}
              />
            </Field>
            <Field label="Standard Inspection Fee (₹)">
              <Input
                type="number"
                min="0"
                value={form.inspectionFee}
                onChange={(e) => setForm({ ...form, inspectionFee: Number(e.target.value) || 0 })}
              />
            </Field>
            <Field label="Default Service Warranty (days)">
              <Input
                type="number"
                min="0"
                value={form.defaultWarrantyDays}
                onChange={(e) => setForm({ ...form, defaultWarrantyDays: Number(e.target.value) || 0 })}
              />
            </Field>
            <Field label="Date Display Format">
              <Select
                value={form.dateFormat}
                onChange={(e) => setForm({ ...form, dateFormat: e.target.value as typeof form.dateFormat })}
              >
                <option value="dd/MM/yyyy">dd/MM/yyyy (Indian default)</option>
                <option value="dd-MMM-yyyy">dd-MMM-yyyy</option>
                <option value="yyyy-MM-dd">yyyy-MM-dd</option>
              </Select>
            </Field>
            <Field label="Operating Start">
              <Input type="time" value={form.operatingHoursStart} onChange={(e) => setForm({ ...form, operatingHoursStart: e.target.value })} />
            </Field>
            <Field label="Operating End">
              <Input type="time" value={form.operatingHoursEnd} onChange={(e) => setForm({ ...form, operatingHoursEnd: e.target.value })} />
            </Field>
          </CardBody>
        </Card>
      )}

      {tab === 'roles' && (
        <Card>
          <CardHeader
            title="Permissions Matrix (Frontend Demo Controls Only)"
            description="Simulates persona-based UI visibility and action buttons. Not production-grade authentication or security."
          />
          <CardBody className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E1E6EC] text-left text-[11px] text-slate-500">
                  <th className="py-2 pr-3">Module</th>
                  {ROLE_LIST.map((r) => (
                    <th key={r.key} className="py-2 px-2">{r.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {modules.map((mod) => (
                  <tr key={mod}>
                    <td className="py-2 pr-3 font-semibold capitalize">{mod}</td>
                    {ROLE_LIST.map((r) => {
                      const actions = PERMISSIONS_MATRIX[r.key][mod];
                      return (
                        <td key={r.key} className="py-2 px-2 text-[10px] text-slate-600 dark:text-slate-300">
                          {actions.length ? actions.join(', ') : '—'}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </CardBody>
        </Card>
      )}

      {tab === 'data' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Card>
            <CardHeader title="JSON Backup & Restore" description="Export or restore your full LocalStorage demo dataset." />
            <CardBody className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  exportJSONBackup(state);
                  pushToast('Backup downloaded', 'leo-fixhome-backup.json', 'success');
                }}
              >
                <Download className="h-3.5 w-3.5" /> Export JSON Backup
              </Button>
              <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-[#D4DCE6] bg-white px-3.5 text-sm font-medium text-[#1E242B] hover:bg-slate-50 dark:border-[#32404F] dark:bg-[#1A232C] dark:text-slate-100">
                <Upload className="h-3.5 w-3.5" />
                Restore JSON Backup
                <input
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => {
                    void handleImportFile(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Reset Demo Data" description="Restore initial Tamil Nadu sample records (irreversible)." />
            <CardBody>
              <Button variant="danger" onClick={() => setResetOpen(true)}>
                <RotateCcw className="h-3.5 w-3.5" /> Reset All Demo Data
              </Button>
            </CardBody>
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={resetDemoData}
        title="Reset LEO FixHome Demo Data?"
        message="This will clear all local changes you made and restore the initial fictional Tamil Nadu sample dataset."
        confirmLabel="Yes, Reset Demo Data"
        danger
      />
    </div>
  );
}
