import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarClock,
  CheckSquare,
  ClipboardCheck,
  ReceiptIndianRupee,
  Square,
  UserPlus,
} from 'lucide-react';
import { useFixHomeStore } from '../store/useFixHomeStore';
import type { TicketStatus } from '../types/domain';
import { PERMITTED_TICKET_TRANSITIONS } from '../utils/calculations';
import { formatDate, formatINR, formatTime12h } from '../utils/format';
import { PageHeader } from '../components/ui/PageHeader';
import { Card, CardBody, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusChip } from '../components/ui/StatusChip';
import { EmptyState } from '../components/ui/EmptyState';
import { ActivityFeed } from '../components/shared/ActivityFeed';
import { Field, Input, Select, Textarea } from '../components/ui/FormField';
import { Modal } from '../components/ui/Modal';

export function TicketDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const settings = useFixHomeStore((s) => s.settings);
  const ticket = useFixHomeStore((s) => s.tickets.find((t) => t.id === id));
  const customer = useFixHomeStore((s) =>
    ticket ? s.customers.find((c) => c.id === ticket.customerId) : undefined
  );
  const appliance = useFixHomeStore((s) =>
    ticket ? s.appliances.find((a) => a.id === ticket.applianceId) : undefined
  );
  const technicians = useFixHomeStore((s) => s.technicians);
  const estimates = useFixHomeStore((s) => s.estimates.filter((e) => e.ticketId === id));
  const visits = useFixHomeStore((s) => s.visits.filter((v) => v.ticketId === id));
  const invoices = useFixHomeStore((s) => s.invoices.filter((i) => i.ticketId === id));
  const activities = useFixHomeStore((s) => s.activities);

  const transitionTicketStatus = useFixHomeStore((s) => s.transitionTicketStatus);
  const assignTechnicianToTicket = useFixHomeStore((s) => s.assignTechnicianToTicket);
  const toggleChecklistItem = useFixHomeStore((s) => s.toggleChecklistItem);
  const createInvoiceFromTicket = useFixHomeStore((s) => s.createInvoiceFromTicket);
  const pushToast = useFixHomeStore((s) => s.pushToast);

  const [assignOpen, setAssignOpen] = useState(false);
  const [techId, setTechId] = useState('');
  const [visitDate, setVisitDate] = useState('');
  const [slotStart, setSlotStart] = useState('10:00');
  const [slotEnd, setSlotEnd] = useState('12:00');

  const [statusModal, setStatusModal] = useState<TicketStatus | null>(null);
  const [statusNote, setStatusNote] = useState('');

  const relatedActivities = useMemo(
    () =>
      activities.filter(
        (a) =>
          a.entityId === id ||
          estimates.some((e) => e.id === a.entityId) ||
          visits.some((v) => v.id === a.entityId) ||
          invoices.some((i) => i.id === a.entityId)
      ),
    [activities, id, estimates, visits, invoices]
  );

  if (!ticket) {
    return (
      <EmptyState
        title="Service ticket not found"
        description="The requested ticket could not be located."
        action={<Button onClick={() => navigate('/tickets')}>Back to Tickets</Button>}
      />
    );
  }

  const assignedTech = ticket.assignedTechnicianId
    ? technicians.find((t) => t.id === ticket.assignedTechnicianId)
    : undefined;
  const nextStatuses = PERMITTED_TICKET_TRANSITIONS[ticket.status] ?? [];
  const activeInvoice = invoices.find((i) => i.status !== 'Void' && !i.archived);

  const handleAssign = () => {
    if (!techId) {
      pushToast('Select a technician', undefined, 'warning');
      return;
    }
    const res = assignTechnicianToTicket(ticket.id, techId, visitDate, slotStart, slotEnd);
    if (!res.ok) {
      pushToast('Dispatch conflict', res.error, 'error');
      return;
    }
    pushToast('Technician assigned', `${res.data?.visit.refId} scheduled.`, 'success');
    setAssignOpen(false);
  };

  const handleStatusChange = (to: TicketStatus) => {
    if (to === 'Cancelled' || to === 'Completed' || to === 'Awaiting Parts') {
      setStatusModal(to);
      setStatusNote('');
      return;
    }
    const res = transitionTicketStatus(ticket.id, to);
    if (!res.ok) {
      pushToast('Transition blocked', res.error, 'error');
      return;
    }
    pushToast('Status updated', `${ticket.refId} → ${to}`, 'success');
  };

  const confirmStatusModal = () => {
    if (!statusModal) return;
    const res = transitionTicketStatus(ticket.id, statusModal, statusNote);
    if (!res.ok) {
      pushToast('Transition blocked', res.error, 'error');
      return;
    }
    pushToast('Status updated', `${ticket.refId} → ${statusModal}`, 'success');
    setStatusModal(null);
  };

  const handleGenerateInvoice = () => {
    if (activeInvoice) {
      navigate(`/billing/${activeInvoice.id}`);
      return;
    }
    const res = createInvoiceFromTicket({
      ticketId: ticket.id,
      completedWorkSummary: ticket.completionNote || ticket.issueDescription,
    });
    if (!res.ok) {
      pushToast('Unable to create invoice', res.error, 'error');
      return;
    }
    pushToast('Draft invoice created', `${res.data?.refId}`, 'success');
    if (res.data) navigate(`/billing/${res.data.id}`);
  };

  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={() => navigate('/tickets')}>
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Service Tickets
      </Button>

      <PageHeader
        title={`${ticket.refId} — ${appliance ? `${appliance.brand} ${appliance.applianceType}` : 'Service Ticket'}`}
        subtitle={`${customer?.name ?? 'Customer'} • ${ticket.branch} Hub • Source: ${ticket.source}`}
        badge={
          <div className="flex items-center gap-1.5">
            <StatusChip status={ticket.priority} />
            <StatusChip status={ticket.status} />
          </div>
        }
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setTechId(ticket.assignedTechnicianId ?? '');
                setVisitDate(ticket.bookingDate);
                setSlotStart(ticket.bookingSlotStart);
                setSlotEnd(ticket.bookingSlotEnd);
                setAssignOpen(true);
              }}
            >
              <UserPlus className="h-3.5 w-3.5" />
              {assignedTech ? 'Reassign Tech' : 'Assign Tech'}
            </Button>
            <Button variant="outline" size="sm" onClick={() => navigate(`/estimates?new=1&ticketId=${ticket.id}`)}>
              <ClipboardCheck className="h-3.5 w-3.5" />
              New Estimate
            </Button>
            {['Completed', 'Invoiced'].includes(ticket.status) && (
              <Button size="sm" onClick={handleGenerateInvoice}>
                <ReceiptIndianRupee className="h-3.5 w-3.5" />
                {activeInvoice ? `View ${activeInvoice.refId}` : 'Create Invoice'}
              </Button>
            )}
          </>
        }
      />

      {/* Permitted workflow transitions */}
      {nextStatuses.length > 0 && (
        <Card>
          <CardBody className="flex flex-wrap items-center justify-between gap-2 py-3">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Workflow Actions (from <span className="text-[#1565D8]">{ticket.status}</span>):
            </span>
            <div className="flex flex-wrap gap-1.5">
              {nextStatuses.map((st) => (
                <Button
                  key={st}
                  variant={st === 'Cancelled' ? 'danger' : st === 'Completed' ? 'success' : 'outline'}
                  size="sm"
                  onClick={() => handleStatusChange(st)}
                >
                  Move to {st}
                </Button>
              ))}
            </div>
          </CardBody>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Core details */}
        <Card className="lg:col-span-2">
          <CardHeader title="Ticket Summary & Issue" />
          <CardBody className="space-y-3 text-xs">
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-[#121820]">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                {ticket.symptomCategory}
              </div>
              <p className="mt-1 text-sm text-[#1C232B] dark:text-slate-100">
                {ticket.issueDescription}
              </p>
            </div>
            {ticket.exceptionReason && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                <strong>Exception / Reason:</strong> {ticket.exceptionReason}
              </div>
            )}
            {ticket.completionNote && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
                <strong>Completion Note:</strong> {ticket.completionNote}
              </div>
            )}
            <div className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-4">
              <div>
                <span className="block text-[10px] uppercase text-slate-400">Booking Date</span>
                <span className="font-semibold">{formatDate(ticket.bookingDate, settings.dateFormat)}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-slate-400">Slot</span>
                <span className="font-semibold">
                  {formatTime12h(ticket.bookingSlotStart)}–{formatTime12h(ticket.bookingSlotEnd)}
                </span>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-slate-400">Assigned Tech</span>
                <span className="font-semibold">{assignedTech?.name ?? 'Unassigned'}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-slate-400">Serial</span>
                <span className="font-mono font-semibold">{appliance?.serial ?? '—'}</span>
              </div>
            </div>
            {customer && (
              <div className="border-t border-slate-100 pt-2.5 dark:border-slate-800">
                <Link to={`/customers/${customer.id}`} className="font-semibold text-[#1565D8] hover:underline">
                  {customer.name}
                </Link>{' '}
                • {customer.phone} • {customer.address}, {customer.area}, {customer.city}
              </div>
            )}
          </CardBody>
        </Card>

        {/* Completion Checklist */}
        <Card>
          <CardHeader
            title="Completion Checklist"
            description={`${ticket.completionChecklist.filter((i) => i.done).length} / ${ticket.completionChecklist.length} checked`}
          />
          <CardBody className="space-y-2">
            {ticket.completionChecklist.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleChecklistItem(ticket.id, item.id)}
                className="flex w-full items-start gap-2 rounded-lg p-1.5 text-left text-xs hover:bg-slate-50 dark:hover:bg-[#1E2833] cursor-pointer"
              >
                {item.done ? (
                  <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                )}
                <span className={item.done ? 'line-through text-slate-400' : 'text-slate-700 dark:text-slate-200'}>
                  {item.label}
                </span>
              </button>
            ))}
          </CardBody>
        </Card>
      </div>

      {/* Linked Estimates, Visits & Invoices */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader title={`Visit & Estimates (${estimates.length})`} />
          <CardBody className="space-y-2">
            {estimates.length === 0 ? (
              <p className="text-xs text-slate-500">No estimates recorded yet.</p>
            ) : (
              estimates.map((e) => (
                <Link
                  key={e.id}
                  to={`/estimates/${e.id}`}
                  className="flex items-center justify-between rounded-lg border border-[#E9EDF2] p-2.5 text-xs hover:bg-[#F7FAFE] dark:border-[#27313D] dark:hover:bg-[#1E2833]"
                >
                  <div>
                    <div className="font-mono font-semibold text-[#1565D8]">{e.refId}</div>
                    <div className="text-[10px] text-slate-500">{formatDate(e.visitDate, settings.dateFormat)}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold tabular-nums">{formatINR(e.estimateTotal)}</div>
                    <StatusChip status={e.approvalStatus} />
                  </div>
                </Link>
              ))
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title={`Scheduled Visits (${visits.length})`} />
          <CardBody className="space-y-2">
            {visits.length === 0 ? (
              <p className="text-xs text-slate-500">No visits scheduled.</p>
            ) : (
              visits.map((v) => {
                const tech = technicians.find((t) => t.id === v.technicianId);
                return (
                  <div key={v.id} className="rounded-lg border border-[#E9EDF2] p-2.5 text-xs dark:border-[#27313D]">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#1565D8]">
                        <CalendarClock className="h-3.5 w-3.5" />
                        {v.refId}
                      </span>
                      <StatusChip status={v.status} />
                    </div>
                    <div className="mt-1 font-medium">{tech?.name ?? 'Technician'}</div>
                    <div className="text-[10px] text-slate-500">
                      {formatDate(v.visitDate, settings.dateFormat)} • {formatTime12h(v.startTime)}–{formatTime12h(v.endTime)}
                    </div>
                  </div>
                );
              })
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title={`Billing & Warranty (${invoices.length})`} />
          <CardBody className="space-y-2">
            {invoices.length === 0 ? (
              <p className="text-xs text-slate-500">Invoice not created yet.</p>
            ) : (
              invoices.map((inv) => (
                <Link
                  key={inv.id}
                  to={`/billing/${inv.id}`}
                  className="flex items-center justify-between rounded-lg border border-[#E9EDF2] p-2.5 text-xs hover:bg-[#F7FAFE] dark:border-[#27313D] dark:hover:bg-[#1E2833]"
                >
                  <div>
                    <div className="font-mono font-semibold text-[#1565D8]">{inv.refId}</div>
                    <div className="text-[10px] text-slate-500">
                      Warranty until {formatDate(inv.serviceWarrantyUntil, settings.dateFormat)}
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
        <CardHeader title="Ticket Activity History" />
        <CardBody>
          <ActivityFeed entries={relatedActivities} maxItems={12} />
        </CardBody>
      </Card>

      {/* Assign technician modal */}
      <Modal
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        title="Assign Technician & Schedule Visit"
        subtitle="Automatically checks for overlapping technician bookings."
        footer={
          <>
            <Button variant="outline" onClick={() => setAssignOpen(false)}>Cancel</Button>
            <Button onClick={handleAssign}>Assign & Dispatch</Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Technician" required>
            <Select value={techId} onChange={(e) => setTechId(e.target.value)}>
              <option value="">Choose technician...</option>
              {technicians.filter((t) => !t.archived && t.status !== 'On Leave').map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.branch} • Skills: {t.skills.slice(0, 2).join(', ')})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Visit Date" required>
            <Input type="date" value={visitDate} onChange={(e) => setVisitDate(e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start Time" required>
              <Input type="time" value={slotStart} onChange={(e) => setSlotStart(e.target.value)} />
            </Field>
            <Field label="End Time" required>
              <Input type="time" value={slotEnd} onChange={(e) => setSlotEnd(e.target.value)} />
            </Field>
          </div>
        </div>
      </Modal>

      {/* Status reason modal */}
      <Modal
        open={statusModal !== null}
        onClose={() => setStatusModal(null)}
        title={`Move Ticket to ${statusModal}`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setStatusModal(null)}>Cancel</Button>
            <Button
              variant={statusModal === 'Cancelled' ? 'danger' : 'primary'}
              onClick={confirmStatusModal}
            >
              Confirm {statusModal}
            </Button>
          </>
        }
      >
        <Field label={statusModal === 'Completed' ? 'Completion Handover Note' : 'Reason / Note'} required={statusModal === 'Cancelled'}>
          <Textarea
            value={statusNote}
            onChange={(e) => setStatusNote(e.target.value)}
            placeholder={
              statusModal === 'Completed'
                ? 'Summary of work completed and verified at handover...'
                : 'Enter clear operational reason...'
            }
          />
        </Field>
      </Modal>
    </div>
  );
}
