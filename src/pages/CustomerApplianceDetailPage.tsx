import { useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, Phone, Plus, Wrench } from 'lucide-react';
import { useFixHomeStore } from '../store/useFixHomeStore';
import { formatDate, formatINR } from '../utils/format';
import { PageHeader } from '../components/ui/PageHeader';
import { Card, CardBody, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusChip } from '../components/ui/StatusChip';
import { EmptyState } from '../components/ui/EmptyState';
import { ActivityFeed } from '../components/shared/ActivityFeed';

export function CustomerApplianceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const settings = useFixHomeStore((s) => s.settings);
  const customer = useFixHomeStore((s) => s.customers.find((c) => c.id === id));
  const appliances = useFixHomeStore((s) => s.appliances.filter((a) => a.customerId === id));
  const tickets = useFixHomeStore((s) => s.tickets.filter((t) => t.customerId === id));
  const invoices = useFixHomeStore((s) => s.invoices.filter((i) => i.customerId === id));
  const activities = useFixHomeStore((s) => s.activities);

  const relatedActivities = useMemo(() => {
    const ids = new Set([id, ...appliances.map((a) => a.id), ...tickets.map((t) => t.id), ...invoices.map((i) => i.id)]);
    return activities.filter((act) => act.entityId && ids.has(act.entityId));
  }, [activities, id, appliances, tickets, invoices]);

  if (!customer) {
    return (
      <EmptyState
        title="Customer not found"
        description="This customer record does not exist in local demo storage."
        action={<Button onClick={() => navigate('/customers')}>Back to Customers</Button>}
      />
    );
  }

  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={() => navigate('/customers')}>
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Customers & Appliances
      </Button>

      <PageHeader
        title={customer.name}
        subtitle={`${customer.refId} • ${customer.customerType} • ${customer.branch} hub`}
        badge={customer.archived ? <StatusChip status="Cancelled" /> : <StatusChip status="Active" />}
        actions={
          <Button size="sm" onClick={() => navigate(`/tickets?new=1&customerId=${customer.id}`)}>
            <Plus className="h-3.5 w-3.5" />
            Raise Service Ticket
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader title="Contact & Address" />
          <CardBody className="space-y-2.5 text-xs">
            <div className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5 text-[#1565D8]" />
              <span className="font-medium">{customer.phone}</span>
              {customer.altPhone && <span className="text-slate-500">({customer.altPhone})</span>}
            </div>
            {customer.email && <div className="text-slate-600 dark:text-slate-300">{customer.email}</div>}
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1565D8]" />
              <span>{customer.address}, {customer.area}, {customer.city} – {customer.pincode}</span>
            </div>
            {customer.notes && (
              <div className="rounded-lg bg-slate-50 p-2.5 text-slate-600 dark:bg-[#121820] dark:text-slate-300">
                {customer.notes}
              </div>
            )}
            <div className="pt-1 text-[11px] text-slate-400">
              Registered: {formatDate(customer.createdAt, settings.dateFormat)}
            </div>
          </CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title={`Registered Appliances (${appliances.length})`} />
          <CardBody className="space-y-2.5">
            {appliances.length === 0 ? (
              <p className="text-xs text-slate-500">No appliances registered for this customer yet.</p>
            ) : (
              appliances.map((app) => (
                <div
                  key={app.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-[#E1E6EC] p-3 dark:border-[#27313D]"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#1565D8]">{app.refId}</span>
                      <span className="text-xs font-semibold">{app.brand} {app.model}</span>
                      <StatusChip status={app.status} />
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500">
                      {app.applianceType} • S/N: <span className="font-mono">{app.serial}</span>
                      {app.warrantyUntil && ` • Warranty until ${formatDate(app.warrantyUntil, settings.dateFormat)}`}
                    </div>
                    {app.warrantyNote && (
                      <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">{app.warrantyNote}</p>
                    )}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(`/tickets?new=1&customerId=${customer.id}&applianceId=${app.id}`)}
                  >
                    <Wrench className="h-3.5 w-3.5" />
                    New Ticket
                  </Button>
                </div>
              ))
            )}
          </CardBody>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title={`Service Ticket History (${tickets.length})`} />
          <CardBody className="space-y-2">
            {tickets.length === 0 ? (
              <p className="text-xs text-slate-500">No service tickets recorded.</p>
            ) : (
              tickets.map((t) => (
                <Link
                  key={t.id}
                  to={`/tickets/${t.id}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#E9EDF2] p-2.5 text-xs hover:bg-[#F7FAFE] dark:border-[#27313D] dark:hover:bg-[#1E2833]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-[#1565D8]">{t.refId}</span>
                      <StatusChip status={t.priority} />
                    </div>
                    <p className="mt-0.5 truncate text-slate-600 dark:text-slate-300">{t.issueDescription}</p>
                    <p className="text-[10px] text-slate-400">{formatDate(t.bookingDate, settings.dateFormat)}</p>
                  </div>
                  <StatusChip status={t.status} />
                </Link>
              ))
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title={`Invoices & Warranties (${invoices.length})`} />
          <CardBody className="space-y-2">
            {invoices.length === 0 ? (
              <p className="text-xs text-slate-500">No invoices generated yet.</p>
            ) : (
              invoices.map((inv) => (
                <Link
                  key={inv.id}
                  to={`/billing/${inv.id}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#E9EDF2] p-2.5 text-xs hover:bg-[#F7FAFE] dark:border-[#27313D] dark:hover:bg-[#1E2833]"
                >
                  <div>
                    <div className="font-mono font-semibold text-[#1565D8]">{inv.refId}</div>
                    <div className="text-[11px] text-slate-500">
                      Issued {formatDate(inv.issueDate, settings.dateFormat)} • Warranty until{' '}
                      {formatDate(inv.serviceWarrantyUntil, settings.dateFormat)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold tabular-nums">{formatINR(inv.grandTotal)}</div>
                    <StatusChip status={inv.status} />
                  </div>
                </Link>
              ))
            )}
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader title="Linked Activity History" />
        <CardBody>
          <ActivityFeed entries={relatedActivities} maxItems={15} />
        </CardBody>
      </Card>
    </div>
  );
}
