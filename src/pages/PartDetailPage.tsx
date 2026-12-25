import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useFixHomeStore } from '../store/useFixHomeStore';
import { getAvailableStock } from '../utils/calculations';
import { formatDateTime, formatINR } from '../utils/format';
import { PageHeader } from '../components/ui/PageHeader';
import { Card, CardBody, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusChip } from '../components/ui/StatusChip';
import { EmptyState } from '../components/ui/EmptyState';

export function PartDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const settings = useFixHomeStore((s) => s.settings);
  const part = useFixHomeStore((s) => s.parts.find((p) => p.id === id));
  const movements = useFixHomeStore((s) =>
    s.stockMovements.filter((m) => m.partId === id)
  );
  const tickets = useFixHomeStore((s) => s.tickets);

  if (!part) {
    return (
      <EmptyState
        title="Spare part not found"
        description="This SKU could not be found."
        action={<Button onClick={() => navigate('/inventory')}>Back to Inventory</Button>}
      />
    );
  }

  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={() => navigate('/inventory')}>
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Parts Inventory
      </Button>

      <PageHeader
        title={`${part.sku} — ${part.name}`}
        subtitle={`${part.refId} • ${part.category} • Bin ${part.locationBin} • ${part.branch} Hub`}
        badge={<StatusChip status={part.status} />}
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardBody className="p-3.5">
            <div className="text-[10px] uppercase text-slate-400">On Hand</div>
            <div className="mt-1 text-2xl font-bold tabular-nums">{part.quantityOnHand}</div>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="p-3.5">
            <div className="text-[10px] uppercase text-slate-400">Reserved</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-amber-600">{part.quantityReserved}</div>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="p-3.5">
            <div className="text-[10px] uppercase text-slate-400">Available</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-emerald-600">{getAvailableStock(part)}</div>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="p-3.5">
            <div className="text-[10px] uppercase text-slate-400">Retail / Cost</div>
            <div className="mt-1 text-lg font-bold tabular-nums">{formatINR(part.retailPrice)}</div>
            <div className="text-[10px] text-slate-500">Cost: {formatINR(part.unitCost)}</div>
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader title="Part Specification & Supplier" />
        <CardBody className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
          <div>
            <span className="block text-[10px] uppercase text-slate-400">Supplier</span>
            <span className="font-semibold">{part.supplier}</span>
            {part.supplierPhone && <div className="text-slate-500">{part.supplierPhone}</div>}
          </div>
          <div>
            <span className="block text-[10px] uppercase text-slate-400">Compatibility</span>
            <span className="font-medium">{part.applianceCompatibility.join(', ')}</span>
          </div>
          <div>
            <span className="block text-[10px] uppercase text-slate-400">Reorder Threshold</span>
            <span className="font-semibold">{part.reorderLevel} {part.unit}</span>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title={`Append-Only Stock Movement Ledger (${movements.length})`} />
        <CardBody className="overflow-x-auto">
          {movements.length === 0 ? (
            <p className="text-xs text-slate-500">No stock movements logged.</p>
          ) : (
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E1E6EC] text-left text-[11px] text-slate-500 dark:border-[#27313D]">
                  <th className="py-2">Ref</th>
                  <th className="py-2">Date / Time</th>
                  <th className="py-2">Type</th>
                  <th className="py-2 text-right">On-Hand Δ</th>
                  <th className="py-2 text-right">Reserved Δ</th>
                  <th className="py-2">Ticket</th>
                  <th className="py-2">Note</th>
                  <th className="py-2">By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {movements.map((m) => {
                  const tkt = m.ticketId ? tickets.find((t) => t.id === m.ticketId) : undefined;
                  return (
                    <tr key={m.id}>
                      <td className="py-2 font-mono font-semibold text-[#1565D8]">{m.refId}</td>
                      <td className="py-2 whitespace-nowrap text-slate-500">{formatDateTime(m.createdAt, settings.dateFormat)}</td>
                      <td className="py-2 font-medium">{m.type}</td>
                      <td className={`py-2 text-right font-mono font-bold ${m.quantityDelta > 0 ? 'text-emerald-600' : m.quantityDelta < 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                        {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                      </td>
                      <td className="py-2 text-right font-mono">{m.reservedDelta > 0 ? `+${m.reservedDelta}` : m.reservedDelta}</td>
                      <td className="py-2 font-mono">{tkt?.refId ?? '—'}</td>
                      <td className="py-2 max-w-[240px] truncate">{m.note}</td>
                      <td className="py-2 text-slate-500">{m.performedBy}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
