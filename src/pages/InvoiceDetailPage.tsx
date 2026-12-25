import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  Printer,
  RotateCcw,
  Wallet,
} from 'lucide-react';
import { useFixHomeStore } from '../store/useFixHomeStore';
import type { PaymentMethod } from '../types/domain';
import { can } from '../utils/permissions';
import { formatDate, formatDateTime, formatINR, todayISO } from '../utils/format';
import { Card, CardBody, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusChip } from '../components/ui/StatusChip';
import { EmptyState } from '../components/ui/EmptyState';
import { PrintHeader } from '../components/shared/PrintHeader';
import { Modal } from '../components/ui/Modal';
import { Field, Input, Select, Textarea } from '../components/ui/FormField';

export function InvoiceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const activeRole = useFixHomeStore((s) => s.activeRole);
  const settings = useFixHomeStore((s) => s.settings);
  const invoice = useFixHomeStore((s) => s.invoices.find((i) => i.id === id));
  const customer = useFixHomeStore((s) =>
    invoice ? s.customers.find((c) => c.id === invoice.customerId) : undefined
  );
  const ticket = useFixHomeStore((s) =>
    invoice ? s.tickets.find((t) => t.id === invoice.ticketId) : undefined
  );
  const payments = useFixHomeStore((s) => s.payments.filter((p) => p.invoiceId === id));

  const postInvoice = useFixHomeStore((s) => s.postInvoice);
  const recordPayment = useFixHomeStore((s) => s.recordPayment);
  const voidInvoice = useFixHomeStore((s) => s.voidInvoice);
  const reopenWarrantyTicket = useFixHomeStore((s) => s.reopenWarrantyTicket);
  const pushToast = useFixHomeStore((s) => s.pushToast);

  const canApprove = can(activeRole, 'billing', 'approve');

  const [payOpen, setPayOpen] = useState(false);
  const [payKind, setPayKind] = useState<'Payment' | 'Refund'>('Payment');
  const [payAmount, setPayAmount] = useState(0);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('UPI (Demo)');
  const [payNote, setPayNote] = useState('');

  const [voidOpen, setVoidOpen] = useState(false);
  const [voidReason, setVoidReason] = useState('');

  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenNote, setReopenNote] = useState('');
  const [reopenDate, setReopenDate] = useState(todayISO());

  if (!invoice) {
    return (
      <EmptyState
        title="Invoice not found"
        description="The invoice record could not be located."
        action={<Button onClick={() => navigate('/billing')}>Back to Billing</Button>}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 no-print">
        <Button variant="ghost" size="sm" onClick={() => navigate('/billing')}>
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Billing & Warranty
        </Button>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" /> Print / PDF
          </Button>
          {canApprove && invoice.status === 'Draft' && (
            <Button
              size="sm"
              onClick={() => {
                const res = postInvoice(invoice.id);
                if (!res.ok) pushToast('Error', res.error, 'error');
                else pushToast('Invoice posted', `${invoice.refId} is now posted.`, 'success');
              }}
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Post Invoice
            </Button>
          )}
          {canApprove && ['Posted', 'Partially Paid'].includes(invoice.status) && (
            <Button
              variant="success"
              size="sm"
              onClick={() => {
                setPayKind('Payment');
                setPayAmount(invoice.balanceDue);
                setPayNote('');
                setPayOpen(true);
              }}
            >
              <Wallet className="h-3.5 w-3.5" /> Record Payment
            </Button>
          )}
          {canApprove && invoice.paidAmount > 0 && invoice.status !== 'Void' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setPayKind('Refund');
                setPayAmount(invoice.paidAmount);
                setPayNote('');
                setPayOpen(true);
              }}
            >
              Refund
            </Button>
          )}
          {invoice.status !== 'Void' && (
            <Button variant="outline" size="sm" onClick={() => setReopenOpen(true)}>
              <RotateCcw className="h-3.5 w-3.5" /> Reopen Warranty Ticket
            </Button>
          )}
          {canApprove && invoice.status !== 'Void' && invoice.paidAmount === 0 && (
            <Button variant="danger" size="sm" onClick={() => setVoidOpen(true)}>
              <Ban className="h-3.5 w-3.5" /> Void
            </Button>
          )}
        </div>
      </div>

      <div className="no-print">
        <PageHeader
          title={`Invoice ${invoice.refId}`}
          subtitle={`Issued ${formatDate(invoice.issueDate, settings.dateFormat)} • Warranty until ${formatDate(invoice.serviceWarrantyUntil, settings.dateFormat)}`}
          badge={<StatusChip status={invoice.status} />}
        />
      </div>

      <Card className="print-surface">
        <CardBody className="p-6 space-y-5">
          <PrintHeader documentTitle="Service Receipt & Warranty" refId={invoice.refId} />

          <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-3">
            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-400">Billed To</div>
              <div className="mt-0.5 font-semibold">{customer?.name ?? '—'}</div>
              <div className="text-slate-500">{customer?.phone}</div>
              <div className="text-slate-500">{customer?.address}, {customer?.city}</div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-400">Service Reference</div>
              <div className="mt-0.5 font-mono font-semibold text-[#1565D8]">
                {ticket ? <Link to={`/tickets/${ticket.id}`}>{ticket.refId}</Link> : '—'}
              </div>
              <div className="text-slate-500">Issue: {formatDate(invoice.issueDate, settings.dateFormat)}</div>
              <div className="text-slate-500">Due: {formatDate(invoice.dueDate, settings.dateFormat)}</div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-400">Service Warranty</div>
              <div className="mt-0.5 font-semibold">{invoice.serviceWarrantyDays} days</div>
              <div className="text-slate-500">Valid until {formatDate(invoice.serviceWarrantyUntil, settings.dateFormat)}</div>
              {invoice.repeatComplaintFlag && (
                <div className="mt-1 font-semibold text-rose-600">
                  Repeat complaint flagged {invoice.repeatComplaintNote ? `(${invoice.repeatComplaintNote})` : ''}
                </div>
              )}
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 p-3 text-xs dark:bg-[#121820]">
            <span className="font-semibold">Completed Work: </span>
            {invoice.completedWorkSummary}
          </div>

          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E1E6EC] text-left text-[11px] text-slate-500 dark:border-[#27313D]">
                <th className="py-2">Type</th>
                <th className="py-2">Description</th>
                <th className="py-2 text-right">Qty</th>
                <th className="py-2 text-right">Rate</th>
                <th className="py-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {invoice.lineItems.map((li) => (
                <tr key={li.id}>
                  <td className="py-2 text-slate-500">{li.kind}</td>
                  <td className="py-2 font-medium">
                    {li.description}
                    {li.skuOrCode && <span className="ml-1.5 font-mono text-[10px] text-[#1565D8]">({li.skuOrCode})</span>}
                  </td>
                  <td className="py-2 text-right tabular-nums">{li.quantity}</td>
                  <td className="py-2 text-right tabular-nums">{formatINR(li.rate)}</td>
                  <td className="py-2 text-right font-semibold tabular-nums">{formatINR(li.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex justify-end">
            <div className="w-full max-w-xs space-y-1.5 rounded-lg border border-[#E1E6EC] p-3 text-xs dark:border-[#27313D]">
              <div className="flex justify-between">
                <span className="text-slate-500">Subtotal</span>
                <span className="tabular-nums">{formatINR(invoice.subtotal)}</span>
              </div>
              {invoice.discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span className="tabular-nums">- {formatINR(invoice.discount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500">Demo GST ({invoice.taxRate}%)</span>
                <span className="tabular-nums">{formatINR(invoice.taxAmount)}</span>
              </div>
              <div className="flex justify-between border-t border-[#E1E6EC] pt-2 text-sm font-bold dark:border-[#27313D]">
                <span>Grand Total</span>
                <span className="tabular-nums">{formatINR(invoice.grandTotal)}</span>
              </div>
              <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                <span>Paid</span>
                <span className="tabular-nums font-semibold">{formatINR(invoice.paidAmount)}</span>
              </div>
              <div className="flex justify-between font-bold text-amber-700 dark:text-amber-400">
                <span>Balance Due</span>
                <span className="tabular-nums">{formatINR(invoice.balanceDue)}</span>
              </div>
            </div>
          </div>

          {invoice.voidReason && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              <strong>Void Reason:</strong> {invoice.voidReason}
            </div>
          )}
        </CardBody>
      </Card>

      {/* Payment Ledger */}
      <Card className="no-print">
        <CardHeader title={`Payment & Refund Ledger (${payments.length})`} description="Simulated local receipts — no external payment gateway." />
        <CardBody>
          {payments.length === 0 ? (
            <p className="text-xs text-slate-500">No payments recorded yet.</p>
          ) : (
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E1E6EC] text-left text-[11px] text-slate-500 dark:border-[#27313D]">
                  <th className="py-1.5">Ref</th>
                  <th className="py-1.5">Date</th>
                  <th className="py-1.5">Kind</th>
                  <th className="py-1.5">Method</th>
                  <th className="py-1.5">Note</th>
                  <th className="py-1.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 font-mono font-semibold text-[#1565D8]">{p.refId}</td>
                    <td className="py-2 text-slate-500">{formatDateTime(p.recordedAt, settings.dateFormat)}</td>
                    <td className="py-2 font-medium">{p.kind}</td>
                    <td className="py-2">{p.method}</td>
                    <td className="py-2">{p.referenceNote}</td>
                    <td className={`py-2 text-right font-semibold tabular-nums ${p.amount < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                      {formatINR(p.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardBody>
      </Card>

      {/* Payment Modal */}
      <Modal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title={`Record ${payKind} (Demo Local Only)`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setPayOpen(false)}>Cancel</Button>
            <Button
              variant={payKind === 'Refund' ? 'danger' : 'success'}
              onClick={() => {
                const res = recordPayment({
                  invoiceId: invoice.id,
                  amount: payAmount,
                  method: payMethod,
                  referenceNote: payNote,
                  kind: payKind,
                });
                if (!res.ok) pushToast('Error', res.error, 'error');
                else {
                  pushToast(`${payKind} recorded`, `${res.data?.refId} saved locally.`, 'success');
                  setPayOpen(false);
                }
              }}
            >
              Confirm {payKind}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Amount (₹)" required>
            <Input type="number" step="0.01" min="0" value={payAmount} onChange={(e) => setPayAmount(Number(e.target.value) || 0)} />
          </Field>
          <Field label="Payment Method (Demo)">
            <Select value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}>
              <option value="Cash">Cash</option>
              <option value="UPI (Demo)">UPI (Demo)</option>
              <option value="Card (Demo)">Card (Demo)</option>
              <option value="Bank Transfer (Demo)">Bank Transfer (Demo)</option>
            </Select>
          </Field>
          <Field label="Reference Note">
            <Input value={payNote} onChange={(e) => setPayNote(e.target.value)} placeholder="e.g. Demo receipt ref" />
          </Field>
        </div>
      </Modal>

      {/* Void Modal */}
      <Modal
        open={voidOpen}
        onClose={() => setVoidOpen(false)}
        title="Void Invoice"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setVoidOpen(false)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                const res = voidInvoice(invoice.id, voidReason);
                if (!res.ok) pushToast('Error', res.error, 'error');
                else {
                  pushToast('Invoice voided', invoice.refId, 'warning');
                  setVoidOpen(false);
                }
              }}
            >
              Confirm Void
            </Button>
          </>
        }
      >
        <Field label="Reason for Voiding" required>
          <Textarea value={voidReason} onChange={(e) => setVoidReason(e.target.value)} />
        </Field>
      </Modal>

      {/* Reopen Warranty Ticket Modal */}
      <Modal
        open={reopenOpen}
        onClose={() => setReopenOpen(false)}
        title="Reopen Warranty Follow-Up Ticket"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setReopenOpen(false)}>Cancel</Button>
            <Button
              onClick={() => {
                const res = reopenWarrantyTicket(invoice.id, reopenNote, reopenDate, '10:00', '12:00');
                if (!res.ok) pushToast('Error', res.error, 'error');
                else {
                  pushToast('Ticket reopened', `Created ${res.data?.refId}`, 'success');
                  setReopenOpen(false);
                  if (res.data) navigate(`/tickets/${res.data.id}`);
                }
              }}
            >
              Create Reopen Ticket
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Preferred Follow-Up Date" required>
            <Input type="date" value={reopenDate} onChange={(e) => setReopenDate(e.target.value)} />
          </Field>
          <Field label="Repeat Complaint Description" required>
            <Textarea value={reopenNote} onChange={(e) => setReopenNote(e.target.value)} placeholder="Describe the follow-up issue under warranty..." />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
