import { differenceInHours, isAfter, parseISO } from 'date-fns';
import type {
  EstimateLabourLine,
  EstimatePartLine,
  InvoiceLineItem,
  SparePartRecord,
  TechnicianVisitRecord,
  TicketStatus,
} from '../types/domain';

export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateEstimateTotals(
  labourLines: Pick<EstimateLabourLine, 'hours' | 'rate'>[],
  partLines: Pick<EstimatePartLine, 'quantity' | 'unitPrice' | 'returnedQty'>[],
  discountInput: number,
  taxRateInput: number
): {
  labourTotal: number;
  partsTotal: number;
  subtotal: number;
  discount: number;
  taxableAmount: number;
  taxAmount: number;
  estimateTotal: number;
} {
  const labourTotal = roundCurrency(
    labourLines.reduce((sum, l) => sum + roundCurrency(Math.max(0, l.hours) * Math.max(0, l.rate)), 0)
  );
  const partsTotal = roundCurrency(
    partLines.reduce((sum, p) => {
      const netQty = Math.max(0, p.quantity - Math.max(0, p.returnedQty ?? 0));
      return sum + roundCurrency(netQty * Math.max(0, p.unitPrice));
    }, 0)
  );
  const subtotal = roundCurrency(labourTotal + partsTotal);
  const discount = roundCurrency(Math.min(Math.max(0, discountInput), subtotal));
  const taxableAmount = roundCurrency(Math.max(0, subtotal - discount));
  const taxRate = Math.max(0, Math.min(100, taxRateInput));
  const taxAmount = roundCurrency((taxableAmount * taxRate) / 100);
  const estimateTotal = roundCurrency(taxableAmount + taxAmount);

  return {
    labourTotal,
    partsTotal,
    subtotal,
    discount,
    taxableAmount,
    taxAmount,
    estimateTotal,
  };
}

export function calculateInvoiceTotals(
  lineItems: Pick<InvoiceLineItem, 'quantity' | 'rate'>[],
  discountInput: number,
  taxRateInput: number
): {
  subtotal: number;
  discount: number;
  taxableAmount: number;
  taxAmount: number;
  grandTotal: number;
} {
  const subtotal = roundCurrency(
    lineItems.reduce((sum, item) => sum + roundCurrency(Math.max(0, item.quantity) * Math.max(0, item.rate)), 0)
  );
  const discount = roundCurrency(Math.min(Math.max(0, discountInput), subtotal));
  const taxableAmount = roundCurrency(Math.max(0, subtotal - discount));
  const taxRate = Math.max(0, Math.min(100, taxRateInput));
  const taxAmount = roundCurrency((taxableAmount * taxRate) / 100);
  const grandTotal = roundCurrency(taxableAmount + taxAmount);

  return { subtotal, discount, taxableAmount, taxAmount, grandTotal };
}

export function getAvailableStock(part: Pick<SparePartRecord, 'quantityOnHand' | 'quantityReserved'>): number {
  return Math.max(0, part.quantityOnHand - part.quantityReserved);
}

export function derivePartStatus(
  part: Pick<SparePartRecord, 'quantityOnHand' | 'quantityReserved' | 'reorderLevel' | 'status'>
): SparePartRecord['status'] {
  if (part.status === 'Discontinued') return 'Discontinued';
  const avail = getAvailableStock(part);
  if (avail <= 0) return 'Out of Stock';
  if (avail <= part.reorderLevel) return 'Low Stock';
  return 'In Stock';
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return -1;
  return h * 60 + m;
}

export function intervalsOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  const sA = timeToMinutes(startA);
  const eA = timeToMinutes(endA);
  const sB = timeToMinutes(startB);
  const eB = timeToMinutes(endB);
  if (sA < 0 || eA <= sA || sB < 0 || eB <= sB) return false;
  return sA < eB && sB < eA;
}

export function findVisitConflict(
  visits: TechnicianVisitRecord[],
  technicianId: string,
  visitDate: string,
  startTime: string,
  endTime: string,
  excludeVisitId?: string
): TechnicianVisitRecord | null {
  for (const v of visits) {
    if (excludeVisitId && v.id === excludeVisitId) continue;
    if (v.status === 'Cancelled' || v.status === 'Rescheduled' || v.status === 'Completed') continue;
    if (v.technicianId !== technicianId) continue;
    if (v.visitDate !== visitDate) continue;
    if (intervalsOverlap(startTime, endTime, v.startTime, v.endTime)) {
      return v;
    }
  }
  return null;
}

export function calculateTurnaroundHours(createdAt: string, completedAt?: string): number | null {
  if (!completedAt) return null;
  const start = parseISO(createdAt);
  const end = parseISO(completedAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  return Math.max(0.5, Math.abs(differenceInHours(end, start)));
}

export function isWarrantyActive(warrantyUntil: string | undefined, refDateISO?: string): boolean {
  if (!warrantyUntil) return false;
  const target = parseISO(`${warrantyUntil.slice(0, 10)}T23:59:59`);
  const ref = refDateISO ? parseISO(`${refDateISO.slice(0, 10)}T00:00:00`) : new Date();
  return isAfter(target, ref);
}

export const PERMITTED_TICKET_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  New: ['Scheduled', 'Assigned', 'Cancelled'],
  Scheduled: ['Assigned', 'Diagnosing', 'Cancelled'],
  Assigned: ['Diagnosing', 'Scheduled', 'Awaiting Parts', 'Cancelled'],
  Diagnosing: ['Awaiting Approval', 'Awaiting Parts', 'In Progress', 'Cancelled'],
  'Awaiting Approval': ['Approved', 'Diagnosing', 'Cancelled'],
  Approved: ['In Progress', 'Awaiting Parts', 'Cancelled'],
  'Awaiting Parts': ['In Progress', 'Assigned', 'Cancelled'],
  'In Progress': ['Awaiting Parts', 'Completed', 'Cancelled'],
  Completed: ['Invoiced', 'Reopened'],
  Invoiced: ['Reopened'],
  Reopened: ['Assigned', 'Diagnosing', 'Scheduled', 'Cancelled'],
  Cancelled: ['Reopened'],
};

export function canTransitionTicket(from: TicketStatus, to: TicketStatus): boolean {
  if (from === to) return true;
  return PERMITTED_TICKET_TRANSITIONS[from]?.includes(to) ?? false;
}
