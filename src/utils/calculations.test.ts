import { describe, expect, it } from 'vitest';
import {
  calculateEstimateTotals,
  calculateInvoiceTotals,
  canTransitionTicket,
  findVisitConflict,
  getAvailableStock,
  intervalsOverlap,
} from './calculations';
import { isValidIndianPhone, isValidPincode, validateCustomer } from './validation';

describe('LEO FixHome calculations', () => {
  it('calculates estimate totals with labour, net parts after return, discount and GST', () => {
    const totals = calculateEstimateTotals(
      [{ hours: 1.5, rate: 500 }], // 750
      [{ quantity: 2, unitPrice: 1000, returnedQty: 1 }], // net 1 * 1000 = 1000
      150, // taxable = 1600
      18 // tax = 288
    );
    expect(totals.labourTotal).toBe(750);
    expect(totals.partsTotal).toBe(1000);
    expect(totals.subtotal).toBe(1750);
    expect(totals.discount).toBe(150);
    expect(totals.taxAmount).toBe(288);
    expect(totals.estimateTotal).toBe(1888);
  });

  it('calculates invoice totals safely and clamps excessive discount', () => {
    const totals = calculateInvoiceTotals(
      [{ quantity: 1, rate: 500 }],
      999,
      18
    );
    expect(totals.subtotal).toBe(500);
    expect(totals.discount).toBe(500);
    expect(totals.taxAmount).toBe(0);
    expect(totals.grandTotal).toBe(0);
  });

  it('computes available stock correctly', () => {
    expect(getAvailableStock({ quantityOnHand: 10, quantityReserved: 3 })).toBe(7);
    expect(getAvailableStock({ quantityOnHand: 2, quantityReserved: 5 })).toBe(0);
  });

  it('detects overlapping technician visit slots', () => {
    expect(intervalsOverlap('10:00', '12:00', '11:00', '13:00')).toBe(true);
    expect(intervalsOverlap('10:00', '12:00', '12:00', '14:00')).toBe(false);

    const conflict = findVisitConflict(
      [
        {
          id: 'v1',
          refId: 'VST-0001',
          ticketId: 't1',
          technicianId: 'tech-1',
          visitDate: '2026-12-25',
          startTime: '10:00',
          endTime: '12:00',
          zone: 'Adyar',
          status: 'Scheduled',
          completionNote: '',
          createdAt: '',
          updatedAt: '',
        },
      ],
      'tech-1',
      '2026-12-25',
      '11:00',
      '13:00'
    );
    expect(conflict?.refId).toBe('VST-0001');
  });

  it('enforces valid ticket workflow transitions', () => {
    expect(canTransitionTicket('New', 'Assigned')).toBe(true);
    expect(canTransitionTicket('New', 'Invoiced')).toBe(false);
    expect(canTransitionTicket('Completed', 'Invoiced')).toBe(true);
    expect(canTransitionTicket('Invoiced', 'Reopened')).toBe(true);
  });

  it('validates Indian phone numbers and pincodes', () => {
    expect(isValidIndianPhone('+91 98401 22314')).toBe(true);
    expect(isValidIndianPhone('12345')).toBe(false);
    expect(isValidPincode('600020')).toBe(true);
    expect(isValidPincode('60002')).toBe(false);
    const errs = validateCustomer({
      name: '',
      phone: '111',
      address: '',
      area: '',
      city: '',
      pincode: '12',
    });
    expect(Object.keys(errs).length).toBeGreaterThanOrEqual(5);
  });
});
