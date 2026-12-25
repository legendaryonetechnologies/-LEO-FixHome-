import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Printer, Send, XCircle } from 'lucide-react';
import { useFixHomeStore } from '../store/useFixHomeStore';
import { formatDate, formatINR } from '../utils/format';
import { can } from '../utils/permissions';
import { Card, CardBody } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusChip } from '../components/ui/StatusChip';
import { EmptyState } from '../components/ui/EmptyState';
import { PrintHeader } from '../components/shared/PrintHeader';
import { Modal } from '../components/ui/Modal';
import { Field, Input, Textarea } from '../components/ui/FormField';

export function EstimateDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const activeRole = useFixHomeStore((s) => s.activeRole);
  const settings = useFixHomeStore((s) => s.settings);
  const estimate = useFixHomeStore((s) => s.estimates.find((e) => e.id === id));
  const ticket = useFixHomeStore((s) =>
    estimate ? s.tickets.find((t) => t.id === estimate.ticketId) : undefined
  );
  const customer = useFixHomeStore((s) =>
    ticket ? s.customers.find((c) => c.id === ticket.customerId) : undefined
  );
  const tech = useFixHomeStore((s) =>
    estimate ? s.technicians.find((t) => t.id === estimate.technicianId) : undefined
  );

  const submitEstimateForApproval = useFixHomeStore((s) => s.submitEstimateForApproval);
  const approveEstimate = useFixHomeStore((s) => s.approveEstimate);
  const rejectEstimate = useFixHomeStore((s) => s.rejectEstimate);
  const reservePartForEstimate = useFixHomeStore((s) => s.reservePartForEstimate);
  const issuePartForEstimate = useFixHomeStore((s) => s.issuePartForEstimate);
  const returnPartFromEstimate = useFixHomeStore((s) => s.returnPartFromEstimate);
  const pushToast = useFixHomeStore((s) => s.pushToast);

  const canApprove = can(activeRole, 'estimates', 'approve');
  const [approveOpen, setApproveOpen] = useState(false);
  const [approverName, setApproverName] = useState('');
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  if (!estimate) {
    return (
      <EmptyState
        title="Estimate not found"
        description="The selected estimate does not exist."
        action={<Button onClick={() => navigate('/estimates')}>Back to Estimates</Button>}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 no-print">
        <Button variant="ghost" size="sm" onClick={() => navigate('/estimates')}>
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Estimates
        </Button>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" />
            Print / PDF
          </Button>
          {estimate.approvalStatus === 'Draft' && (
            <Button
              size="sm"
              onClick={() => {
                const res = submitEstimateForApproval(estimate.id);
                if (res.ok) pushToast('Submitted for approval', 'Demo approval preview logged.', 'success');
              }}
            >
              <Send className="h-3.5 w-3.5" />
              Send for Approval
            </Button>
          )}
          {canApprove && ['Draft', 'Pending Approval', 'Rejected'].includes(estimate.approvalStatus) && (
            <Button
              variant="success"
              size="sm"
              onClick={() => {
                setApproverName(customer?.name ?? '');
                setApproveOpen(true);
              }}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Record Approval
            </Button>
          )}
          {canApprove && estimate.approvalStatus === 'Pending Approval' && (
            <Button variant="danger" size="sm" onClick={() => setRejectOpen(true)}>
              <XCircle className="h-3.5 w-3.5" />
              Reject
            </Button>
          )}
        </div>
      </div>

      <div className="no-print">
        <PageHeader
          title={`Estimate ${estimate.refId}`}
          subtitle={`Linked to ${ticket?.refId ?? 'Ticket'} • Visit on ${formatDate(estimate.visitDate, settings.dateFormat)} by ${tech?.name ?? 'Technician'}`}
          badge={<StatusChip status={estimate.approvalStatus} />}
        />
      </div>

      <Card className="print-surface">
        <CardBody className="p-6 space-y-5">
          <PrintHeader documentTitle="Service Visit & Estimate" refId={estimate.refId} />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 text-xs">
            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-400">Customer</div>
              <div className="mt-0.5 font-semibold">{customer?.name ?? '—'}</div>
              <div className="text-slate-500">{customer?.phone}</div>
              <div className="text-slate-500">{customer?.address}</div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-400">Ticket & Visit</div>
              <div className="mt-0.5 font-mono font-semibold text-[#1565D8]">
                {ticket ? <Link to={`/tickets/${ticket.id}`}>{ticket.refId}</Link> : '—'}
              </div>
              <div className="text-slate-500">
                {formatDate(estimate.visitDate, settings.dateFormat)} • {estimate.visitTime}
              </div>
              <div className="text-slate-500">Tech: {tech?.name}</div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-400">Approval Status</div>
              <div className="mt-1"><StatusChip status={estimate.approvalStatus} /></div>
              {estimate.approvedByCustomerName && (
                <div className="mt-1 text-[11px] text-emerald-700 dark:text-emerald-400">
                  Approved by {estimate.approvedByCustomerName}
                </div>
              )}
              {estimate.rejectionReason && (
                <div className="mt-1 text-[11px] text-rose-600">
                  Reason: {estimate.rejectionReason}
                </div>
              )}
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 p-3 text-xs dark:bg-[#121820]">
            <div className="font-semibold text-[#1C232B] dark:text-white">
              Inspection Findings (Record-only, non-hazardous)
            </div>
            <p className="mt-1 text-slate-600 dark:text-slate-300">{estimate.findingsNote}</p>
            <div className="mt-2 font-semibold text-[#1C232B] dark:text-white">
              Recommended Service
            </div>
            <p className="mt-0.5 text-slate-600 dark:text-slate-300">{estimate.recommendedService}</p>
          </div>

          {/* Labour table */}
          <div>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Labour Charges</h3>
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E1E6EC] text-left text-[11px] text-slate-500 dark:border-[#27313D]">
                  <th className="py-1.5">Description</th>
                  <th className="py-1.5 text-right">Hours</th>
                  <th className="py-1.5 text-right">Rate</th>
                  <th className="py-1.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {estimate.labourLines.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2">{l.description}</td>
                    <td className="py-2 text-right tabular-nums">{l.hours}</td>
                    <td className="py-2 text-right tabular-nums">{formatINR(l.rate)}</td>
                    <td className="py-2 text-right font-semibold tabular-nums">{formatINR(l.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Parts table with reserve/issue/return actions */}
          <div>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Spare Parts</h3>
            {estimate.partLines.length === 0 ? (
              <p className="text-xs text-slate-500">No spare parts included in this estimate.</p>
            ) : (
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E1E6EC] text-left text-[11px] text-slate-500 dark:border-[#27313D]">
                    <th className="py-1.5">Part</th>
                    <th className="py-1.5 text-right">Qty</th>
                    <th className="py-1.5 text-right">Returned</th>
                    <th className="py-1.5 text-right">Unit Price</th>
                    <th className="py-1.5 text-right">Amount</th>
                    <th className="py-1.5 text-right no-print">Stock Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {estimate.partLines.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2">
                        <span className="font-mono font-semibold text-[#1565D8]">{p.skuSnapshot}</span> — {p.nameSnapshot}
                      </td>
                      <td className="py-2 text-right tabular-nums">{p.quantity}</td>
                      <td className="py-2 text-right tabular-nums">{p.returnedQty}</td>
                      <td className="py-2 text-right tabular-nums">{formatINR(p.unitPrice)}</td>
                      <td className="py-2 text-right font-semibold tabular-nums">{formatINR(p.lineTotal)}</td>
                      <td className="py-2 text-right no-print">
                        <div className="flex justify-end gap-1">
                          {!p.reserved && !p.issued && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const res = reservePartForEstimate(estimate.id, p.id);
                                if (!res.ok) pushToast('Cannot reserve', res.error, 'error');
                                else pushToast('Part reserved', p.skuSnapshot, 'success');
                              }}
                            >
                              Reserve
                            </Button>
                          )}
                          {!p.issued && (
                            <Button
                              size="sm"
                              onClick={() => {
                                const res = issuePartForEstimate(estimate.id, p.id);
                                if (!res.ok) pushToast('Cannot issue', res.error, 'error');
                                else pushToast('Part issued', `${p.skuSnapshot} issued to ticket.`, 'success');
                              }}
                            >
                              Issue
                            </Button>
                          )}
                          {p.issued && p.returnedQty < p.quantity && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const res = returnPartFromEstimate(estimate.id, p.id, 1);
                                if (!res.ok) pushToast('Cannot return', res.error, 'error');
                                else pushToast('Returned 1 unit', `${p.skuSnapshot} back to stock.`, 'success');
                              }}
                            >
                              Return 1
                            </Button>
                          )}
                          {p.issued && <StatusChip status="Completed" />}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Totals */}
          <div className="flex justify-end">
            <div className="w-full max-w-xs space-y-1.5 rounded-lg border border-[#E1E6EC] p-3 text-xs dark:border-[#27313D]">
              <div className="flex justify-between">
                <span className="text-slate-500">Labour Total</span>
                <span className="tabular-nums font-medium">{formatINR(estimate.labourTotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Parts Total</span>
                <span className="tabular-nums font-medium">{formatINR(estimate.partsTotal)}</span>
              </div>
              {estimate.discount > 0 && (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                  <span>Discount</span>
                  <span className="tabular-nums">- {formatINR(estimate.discount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500">Demo GST ({estimate.taxRate}%)</span>
                <span className="tabular-nums font-medium">{formatINR(estimate.taxAmount)}</span>
              </div>
              <div className="flex justify-between border-t border-[#E1E6EC] pt-2 text-sm font-bold dark:border-[#27313D]">
                <span>Estimate Total</span>
                <span className="tabular-nums text-[#1565D8]">{formatINR(estimate.estimateTotal)}</span>
              </div>
            </div>
          </div>
        </CardBody>
      </Card>

      <Modal
        open={approveOpen}
        onClose={() => setApproveOpen(false)}
        title="Record Customer Approval"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setApproveOpen(false)}>Cancel</Button>
            <Button
              variant="success"
              onClick={() => {
                const res = approveEstimate(estimate.id, approverName);
                if (!res.ok) pushToast('Error', res.error, 'error');
                else {
                  pushToast('Estimate approved', 'Ticket moved to Approved stage.', 'success');
                  setApproveOpen(false);
                }
              }}
            >
              Confirm Approval
            </Button>
          </>
        }
      >
        <Field label="Approved By (Customer Name)" required>
          <Input value={approverName} onChange={(e) => setApproverName(e.target.value)} />
        </Field>
      </Modal>

      <Modal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Reject / Request Revision"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setRejectOpen(false)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                const res = rejectEstimate(estimate.id, rejectReason);
                if (!res.ok) pushToast('Error', res.error, 'error');
                else {
                  pushToast('Estimate rejected', 'Ticket returned to Diagnosing.', 'warning');
                  setRejectOpen(false);
                }
              }}
            >
              Confirm Rejection
            </Button>
          </>
        }
      >
        <Field label="Reason for Rejection / Revision" required>
          <Textarea value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
        </Field>
      </Modal>
    </div>
  );
}
