import { addDays, format } from 'date-fns';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { createSeedState, makeDefaultChecklist, SCHEMA_VERSION } from '../data/seed';
import type {
  ActivityLogEntry,
  ApplianceRecord,
  BranchCode,
  BusinessSettings,
  CustomerRecord,
  EstimateLabourLine,
  EstimatePartLine,
  InvoiceLineItem,
  InvoiceRecord,
  PaymentMethod,
  PaymentRecord,
  PersistedStateData,
  RoleKey,
  ServiceTicketRecord,
  SimulatedNotification,
  SparePartRecord,
  StockMovementRecord,
  StockMovementType,
  TechnicianRecord,
  TechnicianVisitRecord,
  ThemeMode,
  TicketStatus,
  VisitEstimateRecord,
} from '../types/domain';
import {
  calculateEstimateTotals,
  calculateInvoiceTotals,
  canTransitionTicket,
  derivePartStatus,
  findVisitConflict,
  getAvailableStock,
  roundCurrency,
} from '../utils/calculations';
import { formatRef, nowISO, todayISO } from '../utils/format';
import { ROLE_DEFINITIONS } from '../utils/permissions';

export interface ToastItem {
  id: string;
  title: string;
  message?: string;
  variant: 'success' | 'info' | 'warning' | 'error';
}

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function makeActivity(
  state: PersistedStateData,
  entry: Omit<ActivityLogEntry, 'id' | 'timestamp' | 'actorName' | 'actorRole'>
): ActivityLogEntry {
  const actor = ROLE_DEFINITIONS[state.activeRole];
  return {
    id: makeId('act'),
    timestamp: nowISO(),
    actorName: actor.actorName,
    actorRole: state.activeRole,
    ...entry,
  };
}

function makeNotification(
  entry: Omit<SimulatedNotification, 'id' | 'timestamp' | 'read'>
): SimulatedNotification {
  return {
    id: makeId('notif'),
    timestamp: nowISO(),
    read: false,
    ...entry,
  };
}

interface FixHomeActions {
  // UI / session
  toasts: ToastItem[];
  pushToast: (title: string, message?: string, variant?: ToastItem['variant']) => void;
  dismissToast: (id: string) => void;
  setActiveRole: (role: RoleKey) => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setSelectedBranch: (branch: BranchCode | 'ALL') => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  // Customers
  createCustomer: (
    input: Omit<CustomerRecord, 'id' | 'refId' | 'archived' | 'createdAt' | 'updatedAt'>
  ) => ActionResult<CustomerRecord>;
  updateCustomer: (id: string, patch: Partial<CustomerRecord>) => ActionResult<CustomerRecord>;
  toggleArchiveCustomer: (id: string, archived: boolean) => ActionResult;

  // Appliances
  createAppliance: (
    input: Omit<ApplianceRecord, 'id' | 'refId' | 'archived' | 'createdAt' | 'updatedAt'>
  ) => ActionResult<ApplianceRecord>;
  updateAppliance: (id: string, patch: Partial<ApplianceRecord>) => ActionResult<ApplianceRecord>;
  toggleArchiveAppliance: (id: string, archived: boolean) => ActionResult;

  // Tickets
  createTicket: (
    input: Omit<
      ServiceTicketRecord,
      'id' | 'refId' | 'archived' | 'createdAt' | 'updatedAt' | 'completionChecklist'
    > & { completionChecklist?: ServiceTicketRecord['completionChecklist'] }
  ) => ActionResult<ServiceTicketRecord>;
  updateTicket: (id: string, patch: Partial<ServiceTicketRecord>) => ActionResult<ServiceTicketRecord>;
  transitionTicketStatus: (
    id: string,
    to: TicketStatus,
    note?: string
  ) => ActionResult<ServiceTicketRecord>;
  assignTechnicianToTicket: (
    ticketId: string,
    technicianId: string,
    visitDate: string,
    startTime: string,
    endTime: string
  ) => ActionResult<{ ticket: ServiceTicketRecord; visit: TechnicianVisitRecord }>;
  toggleChecklistItem: (ticketId: string, itemId: string) => ActionResult;
  toggleArchiveTicket: (id: string, archived: boolean) => ActionResult;
  duplicateTicket: (ticketId: string) => ActionResult<ServiceTicketRecord>;

  // Estimates
  createEstimate: (input: {
    ticketId: string;
    technicianId: string;
    visitDate: string;
    visitTime: string;
    findingsNote: string;
    recommendedService: string;
    labourLines: EstimateLabourLine[];
    partLines: EstimatePartLine[];
    discount: number;
    taxRate: number;
    safetyDisclaimerAcknowledged: boolean;
  }) => ActionResult<VisitEstimateRecord>;
  updateEstimate: (
    id: string,
    patch: Partial<
      Pick<
        VisitEstimateRecord,
        | 'visitDate'
        | 'visitTime'
        | 'findingsNote'
        | 'recommendedService'
        | 'labourLines'
        | 'partLines'
        | 'discount'
        | 'taxRate'
        | 'safetyDisclaimerAcknowledged'
        | 'attachments'
      >
    >
  ) => ActionResult<VisitEstimateRecord>;
  submitEstimateForApproval: (id: string) => ActionResult<VisitEstimateRecord>;
  approveEstimate: (id: string, customerName: string) => ActionResult<VisitEstimateRecord>;
  rejectEstimate: (id: string, reason: string) => ActionResult<VisitEstimateRecord>;
  reservePartForEstimate: (estimateId: string, partLineId: string) => ActionResult;
  issuePartForEstimate: (estimateId: string, partLineId: string) => ActionResult;
  returnPartFromEstimate: (estimateId: string, partLineId: string, returnQty: number) => ActionResult;
  toggleArchiveEstimate: (id: string, archived: boolean) => ActionResult;

  // Parts Inventory
  createPart: (
    input: Omit<SparePartRecord, 'id' | 'refId' | 'quantityReserved' | 'status' | 'archived' | 'createdAt' | 'updatedAt'>
  ) => ActionResult<SparePartRecord>;
  updatePart: (id: string, patch: Partial<SparePartRecord>) => ActionResult<SparePartRecord>;
  recordStockMovement: (input: {
    partId: string;
    type: StockMovementType;
    quantity: number; // positive magnitude; Adjustment allows signed
    ticketId?: string;
    estimateId?: string;
    note: string;
  }) => ActionResult<StockMovementRecord>;
  toggleArchivePart: (id: string, archived: boolean) => ActionResult;

  // Technicians & Visits
  createTechnician: (
    input: Omit<TechnicianRecord, 'id' | 'refId' | 'archived' | 'createdAt' | 'updatedAt'>
  ) => ActionResult<TechnicianRecord>;
  updateTechnician: (id: string, patch: Partial<TechnicianRecord>) => ActionResult<TechnicianRecord>;
  toggleArchiveTechnician: (id: string, archived: boolean) => ActionResult;
  createVisit: (
    input: Omit<TechnicianVisitRecord, 'id' | 'refId' | 'createdAt' | 'updatedAt'>
  ) => ActionResult<TechnicianVisitRecord>;
  updateVisit: (
    id: string,
    patch: Partial<TechnicianVisitRecord>
  ) => ActionResult<TechnicianVisitRecord>;

  // Billing & Warranty
  createInvoiceFromTicket: (input: {
    ticketId: string;
    estimateId?: string;
    completedWorkSummary: string;
    lineItems?: InvoiceLineItem[];
    discount?: number;
    taxRate?: number;
    serviceWarrantyDays?: number;
  }) => ActionResult<InvoiceRecord>;
  updateInvoice: (
    id: string,
    patch: Partial<
      Pick<
        InvoiceRecord,
        | 'completedWorkSummary'
        | 'lineItems'
        | 'discount'
        | 'taxRate'
        | 'dueDate'
        | 'serviceWarrantyDays'
      >
    >
  ) => ActionResult<InvoiceRecord>;
  postInvoice: (id: string) => ActionResult<InvoiceRecord>;
  recordPayment: (input: {
    invoiceId: string;
    amount: number;
    method: PaymentMethod;
    referenceNote: string;
    kind?: 'Payment' | 'Refund';
  }) => ActionResult<PaymentRecord>;
  voidInvoice: (id: string, reason: string) => ActionResult<InvoiceRecord>;
  reopenWarrantyTicket: (
    invoiceId: string,
    complaintNote: string,
    bookingDate: string,
    slotStart: string,
    slotEnd: string
  ) => ActionResult<ServiceTicketRecord>;

  // Settings / Backup / Reset
  updateSettings: (patch: Partial<BusinessSettings>) => ActionResult;
  importBackup: (data: PersistedStateData) => ActionResult;
  resetDemoData: () => void;
}

export type FixHomeStore = PersistedStateData & FixHomeActions;

const initialSeed = createSeedState();

export const useFixHomeStore = create<FixHomeStore>()(
  persist(
    (set, get) => ({
      ...initialSeed,
      toasts: [],

      pushToast: (title, message, variant = 'info') => {
        const id = makeId('toast');
        set((s) => ({ toasts: [...s.toasts.slice(-4), { id, title, message, variant }] }));
        setTimeout(() => {
          set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
        }, 4200);
      },

      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

      setActiveRole: (role) => {
        set((s) => ({
          activeRole: role,
          activities: [
            makeActivity({ ...s, activeRole: role }, {
              module: 'system',
              action: 'Role Switched',
              entityType: 'Session',
              summary: `Switched demo session role to ${ROLE_DEFINITIONS[role].label}.`,
              severity: 'info',
            }),
            ...s.activities.slice(0, 199),
          ],
        }));
        get().pushToast(
          `Switched to ${ROLE_DEFINITIONS[role].label}`,
          'Demo role visibility updated (frontend only).',
          'info'
        );
      },

      setTheme: (theme) => set({ theme }),
      toggleTheme: () => set((s) => ({ theme: s.theme === 'light' ? 'dark' : 'light' })),
      setSelectedBranch: (selectedBranch) => set({ selectedBranch }),

      markNotificationRead: (id) =>
        set((s) => ({
          notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
        })),

      markAllNotificationsRead: () =>
        set((s) => ({
          notifications: s.notifications.map((n) => ({ ...n, read: true })),
        })),

      // CUSTOMERS
      createCustomer: (input) => {
        const state = get();
        const duplicate = state.customers.find(
          (c) =>
            !c.archived &&
            c.phone.replace(/\D/g, '').slice(-10) === input.phone.replace(/\D/g, '').slice(-10)
        );
        if (duplicate) {
          return {
            ok: false,
            error: `A customer with this phone number already exists (${duplicate.refId} — ${duplicate.name}).`,
          };
        }
        const nextSeq = (state.counters.customer ?? state.customers.length) + 1;
        const refId = formatRef(state.settings.refPrefixes.customer, nextSeq);
        const now = nowISO();
        const record: CustomerRecord = {
          ...input,
          id: makeId('cust'),
          refId,
          archived: false,
          createdAt: now,
          updatedAt: now,
        };
        set((s) => ({
          customers: [record, ...s.customers],
          counters: { ...s.counters, customer: nextSeq },
          activities: [
            makeActivity(s, {
              module: 'customers',
              action: 'Created',
              entityType: 'Customer',
              entityId: record.id,
              entityRef: record.refId,
              summary: `Added customer ${record.name} (${record.city}).`,
              severity: 'success',
            }),
            ...s.activities.slice(0, 199),
          ],
        }));
        return { ok: true, data: record };
      },

      updateCustomer: (id, patch) => {
        const existing = get().customers.find((c) => c.id === id);
        if (!existing) return { ok: false, error: 'Customer not found.' };
        const updated: CustomerRecord = { ...existing, ...patch, updatedAt: nowISO() };
        set((s) => ({
          customers: s.customers.map((c) => (c.id === id ? updated : c)),
          activities: [
            makeActivity(s, {
              module: 'customers',
              action: 'Updated',
              entityType: 'Customer',
              entityId: updated.id,
              entityRef: updated.refId,
              summary: `Updated customer details for ${updated.name}.`,
              severity: 'info',
            }),
            ...s.activities.slice(0, 199),
          ],
        }));
        return { ok: true, data: updated };
      },

      toggleArchiveCustomer: (id, archived) => {
        const state = get();
        const customer = state.customers.find((c) => c.id === id);
        if (!customer) return { ok: false, error: 'Customer not found.' };
        if (archived) {
          const openTickets = state.tickets.filter(
            (t) =>
              t.customerId === id &&
              !t.archived &&
              !['Completed', 'Invoiced', 'Cancelled'].includes(t.status)
          );
          if (openTickets.length > 0) {
            return {
              ok: false,
              error: `Cannot archive: ${openTickets.length} active ticket(s) linked to this customer.`,
            };
          }
        }
        set((s) => ({
          customers: s.customers.map((c) =>
            c.id === id ? { ...c, archived, updatedAt: nowISO() } : c
          ),
          activities: [
            makeActivity(s, {
              module: 'customers',
              action: archived ? 'Archived' : 'Restored',
              entityType: 'Customer',
              entityId: customer.id,
              entityRef: customer.refId,
              summary: `${archived ? 'Archived' : 'Restored'} customer ${customer.name}.`,
              severity: archived ? 'warning' : 'success',
            }),
            ...s.activities.slice(0, 199),
          ],
        }));
        return { ok: true };
      },

      // APPLIANCES
      createAppliance: (input) => {
        const state = get();
        if (!state.customers.some((c) => c.id === input.customerId)) {
          return { ok: false, error: 'Selected customer does not exist.' };
        }
        const dupSerial = state.appliances.find(
          (a) =>
            !a.archived &&
            a.serial.trim().toLowerCase() === input.serial.trim().toLowerCase()
        );
        if (dupSerial) {
          return {
            ok: false,
            error: `Serial number already registered under ${dupSerial.refId}.`,
          };
        }
        const nextSeq = (state.counters.appliance ?? state.appliances.length) + 1;
        const refId = formatRef(state.settings.refPrefixes.appliance, nextSeq);
        const now = nowISO();
        const record: ApplianceRecord = {
          ...input,
          id: makeId('app'),
          refId,
          archived: false,
          createdAt: now,
          updatedAt: now,
        };
        set((s) => ({
          appliances: [record, ...s.appliances],
          counters: { ...s.counters, appliance: nextSeq },
          activities: [
            makeActivity(s, {
              module: 'customers',
              action: 'Registered Appliance',
              entityType: 'Appliance',
              entityId: record.id,
              entityRef: record.refId,
              summary: `Registered ${record.brand} ${record.model} (${record.applianceType}).`,
              severity: 'success',
            }),
            ...s.activities.slice(0, 199),
          ],
        }));
        return { ok: true, data: record };
      },

      updateAppliance: (id, patch) => {
        const existing = get().appliances.find((a) => a.id === id);
        if (!existing) return { ok: false, error: 'Appliance not found.' };
        const updated: ApplianceRecord = { ...existing, ...patch, updatedAt: nowISO() };
        set((s) => ({
          appliances: s.appliances.map((a) => (a.id === id ? updated : a)),
          activities: [
            makeActivity(s, {
              module: 'customers',
              action: 'Updated Appliance',
              entityType: 'Appliance',
              entityId: updated.id,
              entityRef: updated.refId,
              summary: `Updated ${updated.brand} ${updated.model} (${updated.refId}).`,
              severity: 'info',
            }),
            ...s.activities.slice(0, 199),
          ],
        }));
        return { ok: true, data: updated };
      },

      toggleArchiveAppliance: (id, archived) => {
        const state = get();
        const app = state.appliances.find((a) => a.id === id);
        if (!app) return { ok: false, error: 'Appliance not found.' };
        if (archived) {
          const openTickets = state.tickets.filter(
            (t) =>
              t.applianceId === id &&
              !t.archived &&
              !['Completed', 'Invoiced', 'Cancelled'].includes(t.status)
          );
          if (openTickets.length > 0) {
            return {
              ok: false,
              error: `Cannot archive: ${openTickets.length} active ticket(s) linked to this appliance.`,
            };
          }
        }
        set((s) => ({
          appliances: s.appliances.map((a) =>
            a.id === id ? { ...a, archived, updatedAt: nowISO() } : a
          ),
          activities: [
            makeActivity(s, {
              module: 'customers',
              action: archived ? 'Archived' : 'Restored',
              entityType: 'Appliance',
              entityId: app.id,
              entityRef: app.refId,
              summary: `${archived ? 'Archived' : 'Restored'} appliance ${app.brand} ${app.model}.`,
              severity: archived ? 'warning' : 'success',
            }),
            ...s.activities.slice(0, 199),
          ],
        }));
        return { ok: true };
      },

      // TICKETS
      createTicket: (input) => {
        const state = get();
        const customer = state.customers.find((c) => c.id === input.customerId);
        const appliance = state.appliances.find((a) => a.id === input.applianceId);
        if (!customer || !appliance) {
          return { ok: false, error: 'Select a valid customer and appliance.' };
        }
        if (input.assignedTechnicianId) {
          const conflict = findVisitConflict(
            state.visits,
            input.assignedTechnicianId,
            input.bookingDate,
            input.bookingSlotStart,
            input.bookingSlotEnd
          );
          if (conflict) {
            return {
              ok: false,
              error: `Schedule conflict: technician already booked for ${conflict.refId} (${conflict.startTime}–${conflict.endTime}).`,
            };
          }
        }
        const nextSeq = (state.counters.ticket ?? state.tickets.length) + 1;
        const refId = formatRef(state.settings.refPrefixes.ticket, nextSeq);
        const now = nowISO();
        const status: TicketStatus = input.assignedTechnicianId
          ? input.status === 'New'
            ? 'Assigned'
            : input.status
          : input.status;
        const ticket: ServiceTicketRecord = {
          ...input,
          status,
          id: makeId('tkt'),
          refId,
          completionChecklist: input.completionChecklist ?? makeDefaultChecklist(false),
          archived: false,
          createdAt: now,
          updatedAt: now,
        };

        let nextVisitSeq = state.counters.visit ?? state.visits.length;
        const newVisits: TechnicianVisitRecord[] = [];
        if (ticket.assignedTechnicianId) {
          nextVisitSeq += 1;
          newVisits.push({
            id: makeId('vst'),
            refId: formatRef(state.settings.refPrefixes.visit, nextVisitSeq),
            ticketId: ticket.id,
            technicianId: ticket.assignedTechnicianId,
            visitDate: ticket.bookingDate,
            startTime: ticket.bookingSlotStart,
            endTime: ticket.bookingSlotEnd,
            zone: customer.area,
            status: 'Scheduled',
            completionNote: '',
            createdAt: now,
            updatedAt: now,
          });
        }

        set((s) => ({
          tickets: [ticket, ...s.tickets],
          visits: newVisits.length ? [...newVisits, ...s.visits] : s.visits,
          counters: {
            ...s.counters,
            ticket: nextSeq,
            visit: nextVisitSeq,
          },
          activities: [
            makeActivity(s, {
              module: 'tickets',
              action: 'Created',
              entityType: 'Ticket',
              entityId: ticket.id,
              entityRef: ticket.refId,
              summary: `Created ticket ${ticket.refId} for ${customer.name} (${appliance.brand} ${appliance.applianceType}).`,
              severity: 'success',
            }),
            ...s.activities.slice(0, 199),
          ],
          notifications: s.settings.enableDemoSmsLog
            ? [
                makeNotification({
                  title: `Ticket Logged (${ticket.refId})`,
                  message: `Simulated booking confirmation preview generated for ${customer.name}.`,
                  channel: 'SMS (Demo)',
                  linkTo: `/tickets/${ticket.id}`,
                }),
                ...s.notifications.slice(0, 49),
              ]
            : s.notifications,
        }));
        return { ok: true, data: ticket };
      },

      updateTicket: (id, patch) => {
        const existing = get().tickets.find((t) => t.id === id);
        if (!existing) return { ok: false, error: 'Ticket not found.' };
        const updated: ServiceTicketRecord = { ...existing, ...patch, updatedAt: nowISO() };
        set((s) => ({
          tickets: s.tickets.map((t) => (t.id === id ? updated : t)),
          activities: [
            makeActivity(s, {
              module: 'tickets',
              action: 'Updated',
              entityType: 'Ticket',
              entityId: updated.id,
              entityRef: updated.refId,
              summary: `Updated ticket ${updated.refId}.`,
              severity: 'info',
            }),
            ...s.activities.slice(0, 199),
          ],
        }));
        return { ok: true, data: updated };
      },

      transitionTicketStatus: (id, to, note) => {
        const state = get();
        const existing = state.tickets.find((t) => t.id === id);
        if (!existing) return { ok: false, error: 'Ticket not found.' };
        if (!canTransitionTicket(existing.status, to)) {
          return {
            ok: false,
            error: `Cannot move ticket directly from "${existing.status}" to "${to}".`,
          };
        }
        if (to === 'Approved') {
          const hasApprovedEstimate = state.estimates.some(
            (e) => e.ticketId === id && e.approvalStatus === 'Approved' && !e.archived
          );
          if (!hasApprovedEstimate && !note) {
            return {
              ok: false,
              error: 'Approval gate: record customer approval on a Visit & Estimate first.',
            };
          }
        }
        if (to === 'Cancelled' && !note?.trim()) {
          return { ok: false, error: 'Provide a cancellation reason.' };
        }
        const now = nowISO();
        const updated: ServiceTicketRecord = {
          ...existing,
          status: to,
          exceptionReason: to === 'Cancelled' || to === 'Awaiting Parts' ? (note ?? existing.exceptionReason) : existing.exceptionReason,
          completionNote: to === 'Completed' ? (note ?? existing.completionNote) : existing.completionNote,
          completedAt: to === 'Completed' ? now : existing.completedAt,
          updatedAt: now,
        };
        set((s) => ({
          tickets: s.tickets.map((t) => (t.id === id ? updated : t)),
          visits:
            to === 'Cancelled'
              ? s.visits.map((v) =>
                  v.ticketId === id && v.status !== 'Completed'
                    ? { ...v, status: 'Cancelled', updatedAt: now }
                    : v
                )
              : to === 'Completed'
                ? s.visits.map((v) =>
                    v.ticketId === id && v.status !== 'Cancelled'
                      ? { ...v, status: 'Completed', updatedAt: now }
                      : v
                  )
                : s.visits,
          activities: [
            makeActivity(s, {
              module: 'tickets',
              action: `Status → ${to}`,
              entityType: 'Ticket',
              entityId: updated.id,
              entityRef: updated.refId,
              summary: `Moved ${updated.refId} from ${existing.status} to ${to}${note ? `: ${note}` : '.'}`,
              severity: to === 'Cancelled' ? 'danger' : to === 'Completed' ? 'success' : 'info',
            }),
            ...s.activities.slice(0, 199),
          ],
        }));
        return { ok: true, data: updated };
      },

      assignTechnicianToTicket: (ticketId, technicianId, visitDate, startTime, endTime) => {
        const state = get();
        const ticket = state.tickets.find((t) => t.id === ticketId);
        const tech = state.technicians.find((t) => t.id === technicianId);
        if (!ticket || !tech) return { ok: false, error: 'Invalid ticket or technician.' };
        const conflict = findVisitConflict(state.visits, technicianId, visitDate, startTime, endTime);
        if (conflict) {
          return {
            ok: false,
            error: `Overlap detected: ${tech.name} is already assigned to ${conflict.refId} (${conflict.startTime}–${conflict.endTime}).`,
          };
        }
        const customer = state.customers.find((c) => c.id === ticket.customerId);
        const nextVisitSeq = (state.counters.visit ?? state.visits.length) + 1;
        const now = nowISO();
        const visit: TechnicianVisitRecord = {
          id: makeId('vst'),
          refId: formatRef(state.settings.refPrefixes.visit, nextVisitSeq),
          ticketId,
          technicianId,
          visitDate,
          startTime,
          endTime,
          zone: customer?.area ?? tech.zones[0] ?? 'Service Area',
          status: 'Scheduled',
          completionNote: '',
          createdAt: now,
          updatedAt: now,
        };
        const updatedTicket: ServiceTicketRecord = {
          ...ticket,
          assignedTechnicianId: technicianId,
          bookingDate: visitDate,
          bookingSlotStart: startTime,
          bookingSlotEnd: endTime,
          status: ticket.status === 'New' || ticket.status === 'Scheduled' || ticket.status === 'Reopened' ? 'Assigned' : ticket.status,
          updatedAt: now,
        };
        set((s) => ({
          tickets: s.tickets.map((t) => (t.id === ticketId ? updatedTicket : t)),
          visits: [visit, ...s.visits],
          counters: { ...s.counters, visit: nextVisitSeq },
          activities: [
            makeActivity(s, {
              module: 'technicians',
              action: 'Dispatched',
              entityType: 'Visit',
              entityId: visit.id,
              entityRef: visit.refId,
              summary: `Assigned ${tech.name} to ${ticket.refId} on ${visitDate} (${startTime}–${endTime}).`,
              severity: 'success',
            }),
            ...s.activities.slice(0, 199),
          ],
        }));
        return { ok: true, data: { ticket: updatedTicket, visit } };
      },

      toggleChecklistItem: (ticketId, itemId) => {
        const ticket = get().tickets.find((t) => t.id === ticketId);
        if (!ticket) return { ok: false, error: 'Ticket not found.' };
        set((s) => ({
          tickets: s.tickets.map((t) =>
            t.id === ticketId
              ? {
                  ...t,
                  completionChecklist: t.completionChecklist.map((item) =>
                    item.id === itemId ? { ...item, done: !item.done } : item
                  ),
                  updatedAt: nowISO(),
                }
              : t
          ),
        }));
        return { ok: true };
      },

      toggleArchiveTicket: (id, archived) => {
        const state = get();
        const ticket = state.tickets.find((t) => t.id === id);
        if (!ticket) return { ok: false, error: 'Ticket not found.' };
        if (archived && state.invoices.some((i) => i.ticketId === id && i.status !== 'Void' && i.status !== 'Draft')) {
          return {
            ok: false,
            error: 'Cannot archive a ticket linked to a posted invoice.',
          };
        }
        set((s) => ({
          tickets: s.tickets.map((t) =>
            t.id === id ? { ...t, archived, updatedAt: nowISO() } : t
          ),
          activities: [
            makeActivity(s, {
              module: 'tickets',
              action: archived ? 'Archived' : 'Restored',
              entityType: 'Ticket',
              entityId: ticket.id,
              entityRef: ticket.refId,
              summary: `${archived ? 'Archived' : 'Restored'} ticket ${ticket.refId}.`,
              severity: archived ? 'warning' : 'success',
            }),
            ...s.activities.slice(0, 199),
          ],
        }));
        return { ok: true };
      },

      duplicateTicket: (ticketId) => {
        const source = get().tickets.find((t) => t.id === ticketId);
        if (!source) return { ok: false, error: 'Source ticket not found.' };
        return get().createTicket({
          customerId: source.customerId,
          applianceId: source.applianceId,
          branch: source.branch,
          issueDescription: `[Copy] ${source.issueDescription}`,
          symptomCategory: source.symptomCategory,
          priority: source.priority,
          status: 'New',
          bookingDate: todayISO(),
          bookingSlotStart: source.bookingSlotStart,
          bookingSlotEnd: source.bookingSlotEnd,
          source: source.source,
          attachments: [],
        });
      },

      // ESTIMATES
      createEstimate: (input) => {
        const state = get();
        const ticket = state.tickets.find((t) => t.id === input.ticketId);
        if (!ticket) return { ok: false, error: 'Ticket not found.' };
        const totals = calculateEstimateTotals(
          input.labourLines,
          input.partLines,
          input.discount,
          input.taxRate
        );
        const nextSeq = (state.counters.estimate ?? state.estimates.length) + 1;
        const now = nowISO();
        const record: VisitEstimateRecord = {
          id: makeId('est'),
          refId: formatRef(state.settings.refPrefixes.estimate, nextSeq),
          ticketId: input.ticketId,
          technicianId: input.technicianId,
          visitDate: input.visitDate,
          visitTime: input.visitTime,
          findingsNote: input.findingsNote,
          recommendedService: input.recommendedService,
          labourLines: input.labourLines.map((l) => ({
            ...l,
            lineTotal: roundCurrency(l.hours * l.rate),
          })),
          partLines: input.partLines.map((p) => ({
            ...p,
            lineTotal: roundCurrency((p.quantity - p.returnedQty) * p.unitPrice),
          })),
          labourTotal: totals.labourTotal,
          partsTotal: totals.partsTotal,
          discount: totals.discount,
          taxRate: input.taxRate,
          taxAmount: totals.taxAmount,
          estimateTotal: totals.estimateTotal,
          approvalStatus: 'Draft',
          safetyDisclaimerAcknowledged: input.safetyDisclaimerAcknowledged,
          attachments: [],
          archived: false,
          createdAt: now,
          updatedAt: now,
        };
        set((s) => ({
          estimates: [record, ...s.estimates],
          tickets: s.tickets.map((t) =>
            t.id === input.ticketId && ['Assigned', 'Scheduled', 'New'].includes(t.status)
              ? { ...t, status: 'Diagnosing', updatedAt: now }
              : t
          ),
          counters: { ...s.counters, estimate: nextSeq },
          activities: [
            makeActivity(s, {
              module: 'estimates',
              action: 'Created',
              entityType: 'Estimate',
              entityId: record.id,
              entityRef: record.refId,
              summary: `Logged visit & estimate ${record.refId} for ${ticket.refId}.`,
              severity: 'success',
            }),
            ...s.activities.slice(0, 199),
          ],
        }));
        return { ok: true, data: record };
      },

      updateEstimate: (id, patch) => {
        const existing = get().estimates.find((e) => e.id === id);
        if (!existing) return { ok: false, error: 'Estimate not found.' };
        const labourLines = (patch.labourLines ?? existing.labourLines).map((l) => ({
          ...l,
          lineTotal: roundCurrency(l.hours * l.rate),
        }));
        const partLines = (patch.partLines ?? existing.partLines).map((p) => ({
          ...p,
          lineTotal: roundCurrency(Math.max(0, p.quantity - p.returnedQty) * p.unitPrice),
        }));
        const discount = patch.discount ?? existing.discount;
        const taxRate = patch.taxRate ?? existing.taxRate;
        const totals = calculateEstimateTotals(labourLines, partLines, discount, taxRate);
        const updated: VisitEstimateRecord = {
          ...existing,
          ...patch,
          labourLines,
          partLines,
          labourTotal: totals.labourTotal,
          partsTotal: totals.partsTotal,
          discount: totals.discount,
          taxRate,
          taxAmount: totals.taxAmount,
          estimateTotal: totals.estimateTotal,
          updatedAt: nowISO(),
        };
        set((s) => ({
          estimates: s.estimates.map((e) => (e.id === id ? updated : e)),
          activities: [
            makeActivity(s, {
              module: 'estimates',
              action: 'Updated',
              entityType: 'Estimate',
              entityId: updated.id,
              entityRef: updated.refId,
              summary: `Updated estimate ${updated.refId} totals.`,
              severity: 'info',
            }),
            ...s.activities.slice(0, 199),
          ],
        }));
        return { ok: true, data: updated };
      },

      submitEstimateForApproval: (id) => {
        const state = get();
        const existing = state.estimates.find((e) => e.id === id);
        if (!existing) return { ok: false, error: 'Estimate not found.' };
        const now = nowISO();
        const updated: VisitEstimateRecord = {
          ...existing,
          approvalStatus: 'Pending Approval',
          updatedAt: now,
        };
        const ticket = state.tickets.find((t) => t.id === existing.ticketId);
        set((s) => ({
          estimates: s.estimates.map((e) => (e.id === id ? updated : e)),
          tickets: s.tickets.map((t) =>
            t.id === existing.ticketId ? { ...t, status: 'Awaiting Approval', updatedAt: now } : t
          ),
          activities: [
            makeActivity(s, {
              module: 'estimates',
              action: 'Sent for Approval',
              entityType: 'Estimate',
              entityId: updated.id,
              entityRef: updated.refId,
              summary: `Submitted ${updated.refId} for customer approval (${ticket?.refId ?? ''}).`,
              severity: 'info',
            }),
            ...s.activities.slice(0, 199),
          ],
          notifications: [
            makeNotification({
              title: `Approval Request Preview (${updated.refId})`,
              message: `Simulated customer quote preview logged for ${ticket?.refId ?? 'ticket'}.`,
              channel: 'WhatsApp (Demo)',
              linkTo: `/estimates/${updated.id}`,
            }),
            ...s.notifications.slice(0, 49),
          ],
        }));
        return { ok: true, data: updated };
      },

      approveEstimate: (id, customerName) => {
        const state = get();
        const existing = state.estimates.find((e) => e.id === id);
        if (!existing) return { ok: false, error: 'Estimate not found.' };
        if (!customerName.trim()) return { ok: false, error: 'Approving customer name is required.' };
        const now = nowISO();
        const updated: VisitEstimateRecord = {
          ...existing,
          approvalStatus: 'Approved',
          approvedByCustomerName: customerName.trim(),
          approvedAt: now,
          rejectionReason: undefined,
          updatedAt: now,
        };
        set((s) => ({
          estimates: s.estimates.map((e) => (e.id === id ? updated : e)),
          tickets: s.tickets.map((t) =>
            t.id === existing.ticketId &&
            ['Diagnosing', 'Awaiting Approval', 'Assigned', 'Scheduled'].includes(t.status)
              ? { ...t, status: 'Approved', updatedAt: now }
              : t
          ),
          activities: [
            makeActivity(s, {
              module: 'estimates',
              action: 'Approved',
              entityType: 'Estimate',
              entityId: updated.id,
              entityRef: updated.refId,
              summary: `Estimate ${updated.refId} approved by ${customerName.trim()}.`,
              severity: 'success',
            }),
            ...s.activities.slice(0, 199),
          ],
        }));
        return { ok: true, data: updated };
      },

      rejectEstimate: (id, reason) => {
        const existing = get().estimates.find((e) => e.id === id);
        if (!existing) return { ok: false, error: 'Estimate not found.' };
        if (!reason.trim()) return { ok: false, error: 'Provide a rejection/revision reason.' };
        const now = nowISO();
        const updated: VisitEstimateRecord = {
          ...existing,
          approvalStatus: 'Rejected',
          rejectionReason: reason.trim(),
          updatedAt: now,
        };
        set((s) => ({
          estimates: s.estimates.map((e) => (e.id === id ? updated : e)),
          tickets: s.tickets.map((t) =>
            t.id === existing.ticketId && t.status === 'Awaiting Approval'
              ? { ...t, status: 'Diagnosing', updatedAt: now }
              : t
          ),
          activities: [
            makeActivity(s, {
              module: 'estimates',
              action: 'Rejected',
              entityType: 'Estimate',
              entityId: updated.id,
              entityRef: updated.refId,
              summary: `Estimate ${updated.refId} rejected: ${reason.trim()}.`,
              severity: 'warning',
            }),
            ...s.activities.slice(0, 199),
          ],
        }));
        return { ok: true, data: updated };
      },

      reservePartForEstimate: (estimateId, partLineId) => {
        const state = get();
        const est = state.estimates.find((e) => e.id === estimateId);
        const line = est?.partLines.find((p) => p.id === partLineId);
        if (!est || !line) return { ok: false, error: 'Estimate part line not found.' };
        if (line.reserved || line.issued) return { ok: false, error: 'Part already reserved or issued.' };
        const res = state.recordStockMovement({
          partId: line.partId,
          type: 'Reserve',
          quantity: line.quantity,
          ticketId: est.ticketId,
          estimateId: est.id,
          note: `Reserved for ${est.refId}`,
        });
        if (!res.ok) return { ok: false, error: res.error };
        set((s) => ({
          estimates: s.estimates.map((e) =>
            e.id === estimateId
              ? {
                  ...e,
                  partLines: e.partLines.map((p) =>
                    p.id === partLineId ? { ...p, reserved: true } : p
                  ),
                  updatedAt: nowISO(),
                }
              : e
          ),
        }));
        return { ok: true };
      },

      issuePartForEstimate: (estimateId, partLineId) => {
        const state = get();
        const est = state.estimates.find((e) => e.id === estimateId);
        const line = est?.partLines.find((p) => p.id === partLineId);
        if (!est || !line) return { ok: false, error: 'Estimate part line not found.' };
        if (line.issued) return { ok: false, error: 'Part already issued (cannot double-issue).' };
        const part = state.parts.find((p) => p.id === line.partId);
        if (!part) return { ok: false, error: 'Linked spare part not found.' };
        const maxAvailable = line.reserved
          ? getAvailableStock(part) + line.quantity
          : getAvailableStock(part);
        if (line.quantity > maxAvailable) {
          return { ok: false, error: `Insufficient available stock for ${part.sku}.` };
        }
        const nextMovSeq = (state.counters.movement ?? state.stockMovements.length) + 1;
        const now = nowISO();
        const newOnHand = part.quantityOnHand - line.quantity;
        const newReserved = line.reserved ? Math.max(0, part.quantityReserved - line.quantity) : part.quantityReserved;
        const updatedPart: SparePartRecord = {
          ...part,
          quantityOnHand: newOnHand,
          quantityReserved: newReserved,
          updatedAt: now,
        };
        updatedPart.status = derivePartStatus(updatedPart);

        const movement: StockMovementRecord = {
          id: makeId('mov'),
          refId: formatRef(state.settings.refPrefixes.movement, nextMovSeq),
          partId: part.id,
          ticketId: est.ticketId,
          estimateId: est.id,
          type: 'Issue',
          quantityDelta: -line.quantity,
          reservedDelta: line.reserved ? -line.quantity : 0,
          unitCostSnapshot: part.unitCost,
          note: `Issued ${line.quantity}x ${part.sku} for ${est.refId}.`,
          performedBy: ROLE_DEFINITIONS[state.activeRole].actorName,
          createdAt: now,
        };

        set((s) => ({
          parts: s.parts.map((p) => (p.id === part.id ? updatedPart : p)),
          stockMovements: [movement, ...s.stockMovements],
          counters: { ...s.counters, movement: nextMovSeq },
          estimates: s.estimates.map((e) =>
            e.id === estimateId
              ? {
                  ...e,
                  partLines: e.partLines.map((p) =>
                    p.id === partLineId ? { ...p, reserved: false, issued: true } : p
                  ),
                  updatedAt: now,
                }
              : e
          ),
          tickets: s.tickets.map((t) =>
            t.id === est.ticketId && (t.status === 'Approved' || t.status === 'Awaiting Parts')
              ? { ...t, status: 'In Progress', updatedAt: now }
              : t
          ),
          activities: [
            makeActivity(s, {
              module: 'inventory',
              action: 'Issued Part',
              entityType: 'StockMovement',
              entityId: movement.id,
              entityRef: movement.refId,
              summary: `Issued ${line.quantity}x ${part.sku} for estimate ${est.refId}.`,
              severity: 'success',
            }),
            ...s.activities.slice(0, 199),
          ],
        }));
        return { ok: true };
      },

      returnPartFromEstimate: (estimateId, partLineId, returnQty) => {
        const state = get();
        const est = state.estimates.find((e) => e.id === estimateId);
        const line = est?.partLines.find((p) => p.id === partLineId);
        if (!est || !line) return { ok: false, error: 'Estimate part line not found.' };
        if (!line.issued) return { ok: false, error: 'Only issued parts can be returned.' };
        const maxReturn = line.quantity - line.returnedQty;
        if (returnQty <= 0 || returnQty > maxReturn) {
          return { ok: false, error: `Return quantity must be between 1 and ${maxReturn}.` };
        }
        const res = state.recordStockMovement({
          partId: line.partId,
          type: 'Return',
          quantity: returnQty,
          ticketId: est.ticketId,
          estimateId: est.id,
          note: `Returned ${returnQty}x from ${est.refId}.`,
        });
        if (!res.ok) return { ok: false, error: res.error };

        const updatedLines = est.partLines.map((p) => {
          if (p.id !== partLineId) return p;
          const nextReturned = p.returnedQty + returnQty;
          return {
            ...p,
            returnedQty: nextReturned,
            lineTotal: roundCurrency(Math.max(0, p.quantity - nextReturned) * p.unitPrice),
          };
        });
        state.updateEstimate(estimateId, { partLines: updatedLines });
        return { ok: true };
      },

      toggleArchiveEstimate: (id, archived) => {
        const existing = get().estimates.find((e) => e.id === id);
        if (!existing) return { ok: false, error: 'Estimate not found.' };
        set((s) => ({
          estimates: s.estimates.map((e) =>
            e.id === id ? { ...e, archived, updatedAt: nowISO() } : e
          ),
        }));
        return { ok: true };
      },

      // PARTS
      createPart: (input) => {
        const state = get();
        const dup = state.parts.find(
          (p) => !p.archived && p.sku.trim().toLowerCase() === input.sku.trim().toLowerCase()
        );
        if (dup) return { ok: false, error: `SKU "${input.sku}" already exists (${dup.refId}).` };
        const nextSeq = (state.counters.part ?? state.parts.length) + 1;
        const nextMovSeq = (state.counters.movement ?? state.stockMovements.length) + 1;
        const now = nowISO();
        const part: SparePartRecord = {
          ...input,
          id: makeId('part'),
          refId: formatRef(state.settings.refPrefixes.part, nextSeq),
          quantityReserved: 0,
          status: 'In Stock',
          archived: false,
          createdAt: now,
          updatedAt: now,
        };
        part.status = derivePartStatus(part);

        const openingMov: StockMovementRecord = {
          id: makeId('mov'),
          refId: formatRef(state.settings.refPrefixes.movement, nextMovSeq),
          partId: part.id,
          type: 'Initial Stock',
          quantityDelta: part.quantityOnHand,
          reservedDelta: 0,
          unitCostSnapshot: part.unitCost,
          note: 'Initial stock on part creation.',
          performedBy: ROLE_DEFINITIONS[state.activeRole].actorName,
          createdAt: now,
        };

        set((s) => ({
          parts: [part, ...s.parts],
          stockMovements: [openingMov, ...s.stockMovements],
          counters: { ...s.counters, part: nextSeq, movement: nextMovSeq },
          activities: [
            makeActivity(s, {
              module: 'inventory',
              action: 'Added Part',
              entityType: 'Part',
              entityId: part.id,
              entityRef: part.refId,
              summary: `Added SKU ${part.sku} — ${part.name} (Qty: ${part.quantityOnHand}).`,
              severity: 'success',
            }),
            ...s.activities.slice(0, 199),
          ],
        }));
        return { ok: true, data: part };
      },

      updatePart: (id, patch) => {
        const existing = get().parts.find((p) => p.id === id);
        if (!existing) return { ok: false, error: 'Part not found.' };
        const updated: SparePartRecord = { ...existing, ...patch, updatedAt: nowISO() };
        updated.status = derivePartStatus(updated);
        set((s) => ({
          parts: s.parts.map((p) => (p.id === id ? updated : p)),
          activities: [
            makeActivity(s, {
              module: 'inventory',
              action: 'Updated Part',
              entityType: 'Part',
              entityId: updated.id,
              entityRef: updated.refId,
              summary: `Updated SKU ${updated.sku}.`,
              severity: 'info',
            }),
            ...s.activities.slice(0, 199),
          ],
        }));
        return { ok: true, data: updated };
      },

      recordStockMovement: ({ partId, type, quantity, ticketId, estimateId, note }) => {
        const state = get();
        const part = state.parts.find((p) => p.id === partId);
        if (!part) return { ok: false, error: 'Spare part not found.' };
        if (!Number.isFinite(quantity) || quantity === 0) {
          return { ok: false, error: 'Quantity must be non-zero.' };
        }
        let qtyDelta = 0;
        let resDelta = 0;
        if (type === 'Receipt' || type === 'Return' || type === 'Initial Stock') {
          if (quantity < 0) return { ok: false, error: `${type} quantity must be positive.` };
          qtyDelta = quantity;
        } else if (type === 'Issue') {
          const absQ = Math.abs(quantity);
          if (absQ > getAvailableStock(part)) {
            return {
              ok: false,
              error: `Cannot issue ${absQ} — only ${getAvailableStock(part)} available.`,
            };
          }
          qtyDelta = -absQ;
        } else if (type === 'Reserve') {
          const absQ = Math.abs(quantity);
          if (absQ > getAvailableStock(part)) {
            return {
              ok: false,
              error: `Cannot reserve ${absQ} — only ${getAvailableStock(part)} available.`,
            };
          }
          resDelta = absQ;
        } else if (type === 'Adjustment') {
          if (part.quantityOnHand + quantity < part.quantityReserved) {
            return {
              ok: false,
              error: 'Adjustment would drop on-hand below reserved quantity.',
            };
          }
          qtyDelta = quantity;
        }

        const nextSeq = (state.counters.movement ?? state.stockMovements.length) + 1;
        const now = nowISO();
        const updatedPart: SparePartRecord = {
          ...part,
          quantityOnHand: part.quantityOnHand + qtyDelta,
          quantityReserved: part.quantityReserved + resDelta,
          updatedAt: now,
        };
        updatedPart.status = derivePartStatus(updatedPart);

        const movement: StockMovementRecord = {
          id: makeId('mov'),
          refId: formatRef(state.settings.refPrefixes.movement, nextSeq),
          partId,
          ticketId,
          estimateId,
          type,
          quantityDelta: qtyDelta,
          reservedDelta: resDelta,
          unitCostSnapshot: part.unitCost,
          note: note.trim() || `${type} recorded`,
          performedBy: ROLE_DEFINITIONS[state.activeRole].actorName,
          createdAt: now,
        };

        set((s) => ({
          parts: s.parts.map((p) => (p.id === partId ? updatedPart : p)),
          stockMovements: [movement, ...s.stockMovements],
          counters: { ...s.counters, movement: nextSeq },
          activities: [
            makeActivity(s, {
              module: 'inventory',
              action: `Stock ${type}`,
              entityType: 'Part',
              entityId: part.id,
              entityRef: part.refId,
              summary: `${type} (${quantity}) on ${part.sku}. On-hand: ${updatedPart.quantityOnHand}, Reserved: ${updatedPart.quantityReserved}.`,
              severity: updatedPart.status === 'Out of Stock' ? 'danger' : updatedPart.status === 'Low Stock' ? 'warning' : 'info',
            }),
            ...s.activities.slice(0, 199),
          ],
        }));
        return { ok: true, data: movement };
      },

      toggleArchivePart: (id, archived) => {
        const part = get().parts.find((p) => p.id === id);
        if (!part) return { ok: false, error: 'Part not found.' };
        if (archived && part.quantityReserved > 0) {
          return { ok: false, error: 'Release reserved stock before archiving this part.' };
        }
        set((s) => ({
          parts: s.parts.map((p) =>
            p.id === id ? { ...p, archived, updatedAt: nowISO() } : p
          ),
        }));
        return { ok: true };
      },

      // TECHNICIANS & VISITS
      createTechnician: (input) => {
        const state = get();
        const nextSeq = (state.counters.technician ?? state.technicians.length) + 1;
        const now = nowISO();
        const record: TechnicianRecord = {
          ...input,
          id: makeId('tech'),
          refId: formatRef(state.settings.refPrefixes.technician, nextSeq),
          archived: false,
          createdAt: now,
          updatedAt: now,
        };
        set((s) => ({
          technicians: [...s.technicians, record],
          counters: { ...s.counters, technician: nextSeq },
          activities: [
            makeActivity(s, {
              module: 'technicians',
              action: 'Added Technician',
              entityType: 'Technician',
              entityId: record.id,
              entityRef: record.refId,
              summary: `Added field technician ${record.name} (${record.branch}).`,
              severity: 'success',
            }),
            ...s.activities.slice(0, 199),
          ],
        }));
        return { ok: true, data: record };
      },

      updateTechnician: (id, patch) => {
        const existing = get().technicians.find((t) => t.id === id);
        if (!existing) return { ok: false, error: 'Technician not found.' };
        const updated: TechnicianRecord = { ...existing, ...patch, updatedAt: nowISO() };
        set((s) => ({
          technicians: s.technicians.map((t) => (t.id === id ? updated : t)),
        }));
        return { ok: true, data: updated };
      },

      toggleArchiveTechnician: (id, archived) => {
        set((s) => ({
          technicians: s.technicians.map((t) =>
            t.id === id ? { ...t, archived, updatedAt: nowISO() } : t
          ),
        }));
        return { ok: true };
      },

      createVisit: (input) => {
        const state = get();
        const conflict = findVisitConflict(
          state.visits,
          input.technicianId,
          input.visitDate,
          input.startTime,
          input.endTime
        );
        if (conflict) {
          return {
            ok: false,
            error: `Time overlap detected with ${conflict.refId} (${conflict.startTime}–${conflict.endTime}).`,
          };
        }
        const nextSeq = (state.counters.visit ?? state.visits.length) + 1;
        const now = nowISO();
        const visit: TechnicianVisitRecord = {
          ...input,
          id: makeId('vst'),
          refId: formatRef(state.settings.refPrefixes.visit, nextSeq),
          createdAt: now,
          updatedAt: now,
        };
        set((s) => ({
          visits: [visit, ...s.visits],
          counters: { ...s.counters, visit: nextSeq },
          activities: [
            makeActivity(s, {
              module: 'technicians',
              action: 'Scheduled Visit',
              entityType: 'Visit',
              entityId: visit.id,
              entityRef: visit.refId,
              summary: `Scheduled visit ${visit.refId} on ${visit.visitDate} (${visit.startTime}–${visit.endTime}).`,
              severity: 'success',
            }),
            ...s.activities.slice(0, 199),
          ],
        }));
        return { ok: true, data: visit };
      },

      updateVisit: (id, patch) => {
        const state = get();
        const existing = state.visits.find((v) => v.id === id);
        if (!existing) return { ok: false, error: 'Visit not found.' };
        const nextTech = patch.technicianId ?? existing.technicianId;
        const nextDate = patch.visitDate ?? existing.visitDate;
        const nextStart = patch.startTime ?? existing.startTime;
        const nextEnd = patch.endTime ?? existing.endTime;
        const nextStatus = patch.status ?? existing.status;

        if (!['Cancelled', 'Rescheduled', 'Completed'].includes(nextStatus)) {
          const conflict = findVisitConflict(state.visits, nextTech, nextDate, nextStart, nextEnd, id);
          if (conflict) {
            return {
              ok: false,
              error: `Conflict with ${conflict.refId} (${conflict.startTime}–${conflict.endTime}).`,
            };
          }
        }
        const updated: TechnicianVisitRecord = { ...existing, ...patch, updatedAt: nowISO() };
        set((s) => ({
          visits: s.visits.map((v) => (v.id === id ? updated : v)),
          activities: [
            makeActivity(s, {
              module: 'technicians',
              action: `Visit ${updated.status}`,
              entityType: 'Visit',
              entityId: updated.id,
              entityRef: updated.refId,
              summary: `Updated visit ${updated.refId} (${updated.status}).`,
              severity: updated.status === 'Completed' ? 'success' : 'info',
            }),
            ...s.activities.slice(0, 199),
          ],
        }));
        return { ok: true, data: updated };
      },

      // BILLING & WARRANTY
      createInvoiceFromTicket: ({
        ticketId,
        estimateId,
        completedWorkSummary,
        lineItems,
        discount,
        taxRate,
        serviceWarrantyDays,
      }) => {
        const state = get();
        const ticket = state.tickets.find((t) => t.id === ticketId);
        if (!ticket) return { ok: false, error: 'Ticket not found.' };
        const existingActive = state.invoices.find(
          (i) => i.ticketId === ticketId && i.status !== 'Void' && !i.archived
        );
        if (existingActive) {
          return {
            ok: false,
            error: `Invoice ${existingActive.refId} already exists for this ticket.`,
          };
        }
        const est = estimateId
          ? state.estimates.find((e) => e.id === estimateId)
          : state.estimates.find(
              (e) => e.ticketId === ticketId && e.approvalStatus === 'Approved' && !e.archived
            );

        const derivedItems: InvoiceLineItem[] =
          lineItems ??
          (est
            ? [
                ...est.labourLines.map((l) => ({
                  id: makeId('il'),
                  kind: 'Labour' as const,
                  description: l.description,
                  quantity: l.hours,
                  rate: l.rate,
                  lineTotal: roundCurrency(l.hours * l.rate),
                })),
                ...est.partLines
                  .map((p) => ({ p, netQty: Math.max(0, p.quantity - p.returnedQty) }))
                  .filter(({ netQty }) => netQty > 0)
                  .map(({ p, netQty }) => ({
                    id: makeId('il'),
                    kind: 'Part' as const,
                    description: p.nameSnapshot,
                    skuOrCode: p.skuSnapshot,
                    quantity: netQty,
                    rate: p.unitPrice,
                    lineTotal: roundCurrency(netQty * p.unitPrice),
                  })),
              ]
            : [
                {
                  id: makeId('il'),
                  kind: 'Inspection Fee',
                  description: 'Standard Service Inspection Fee',
                  quantity: 1,
                  rate: state.settings.inspectionFee,
                  lineTotal: state.settings.inspectionFee,
                },
              ]);

        const finalDiscount = discount ?? est?.discount ?? 0;
        const finalTaxRate = taxRate ?? est?.taxRate ?? state.settings.defaultTaxRate;
        const totals = calculateInvoiceTotals(derivedItems, finalDiscount, finalTaxRate);
        const wDays = serviceWarrantyDays ?? state.settings.defaultWarrantyDays;
        const issueDate = todayISO();
        const dueDate = format(addDays(new Date(), 7), 'yyyy-MM-dd');
        const warrantyUntil = format(addDays(new Date(), wDays), 'yyyy-MM-dd');
        const nextSeq = (state.counters.invoice ?? state.invoices.length) + 1;
        const now = nowISO();

        const invoice: InvoiceRecord = {
          id: makeId('inv'),
          refId: formatRef(state.settings.refPrefixes.invoice, nextSeq),
          ticketId,
          customerId: ticket.customerId,
          applianceId: ticket.applianceId,
          estimateId: est?.id,
          branch: ticket.branch,
          issueDate,
          dueDate,
          completedWorkSummary:
            completedWorkSummary.trim() || ticket.completionNote || ticket.issueDescription,
          lineItems: derivedItems,
          subtotal: totals.subtotal,
          discount: totals.discount,
          taxRate: finalTaxRate,
          taxAmount: totals.taxAmount,
          grandTotal: totals.grandTotal,
          paidAmount: 0,
          balanceDue: totals.grandTotal,
          status: 'Draft',
          serviceWarrantyDays: wDays,
          serviceWarrantyUntil: warrantyUntil,
          repeatComplaintFlag: false,
          archived: false,
          createdAt: now,
          updatedAt: now,
        };

        set((s) => ({
          invoices: [invoice, ...s.invoices],
          counters: { ...s.counters, invoice: nextSeq },
          activities: [
            makeActivity(s, {
              module: 'billing',
              action: 'Created Draft Invoice',
              entityType: 'Invoice',
              entityId: invoice.id,
              entityRef: invoice.refId,
              summary: `Created draft invoice ${invoice.refId} for ${ticket.refId} (₹${invoice.grandTotal.toFixed(2)}).`,
              severity: 'success',
            }),
            ...s.activities.slice(0, 199),
          ],
        }));
        return { ok: true, data: invoice };
      },

      updateInvoice: (id, patch) => {
        const existing = get().invoices.find((i) => i.id === id);
        if (!existing) return { ok: false, error: 'Invoice not found.' };
        if (existing.status !== 'Draft') {
          return { ok: false, error: 'Only draft invoices can be edited directly. Void to reverse posted bills.' };
        }
        const lineItems = (patch.lineItems ?? existing.lineItems).map((li) => ({
          ...li,
          lineTotal: roundCurrency(li.quantity * li.rate),
        }));
        const discount = patch.discount ?? existing.discount;
        const taxRate = patch.taxRate ?? existing.taxRate;
        const totals = calculateInvoiceTotals(lineItems, discount, taxRate);
        const wDays = patch.serviceWarrantyDays ?? existing.serviceWarrantyDays;
        const warrantyUntil = format(addDays(new Date(`${existing.issueDate}T00:00:00`), wDays), 'yyyy-MM-dd');
        const updated: InvoiceRecord = {
          ...existing,
          ...patch,
          lineItems,
          subtotal: totals.subtotal,
          discount: totals.discount,
          taxRate,
          taxAmount: totals.taxAmount,
          grandTotal: totals.grandTotal,
          balanceDue: roundCurrency(Math.max(0, totals.grandTotal - existing.paidAmount)),
          serviceWarrantyDays: wDays,
          serviceWarrantyUntil: warrantyUntil,
          updatedAt: nowISO(),
        };
        set((s) => ({
          invoices: s.invoices.map((i) => (i.id === id ? updated : i)),
        }));
        return { ok: true, data: updated };
      },

      postInvoice: (id) => {
        const state = get();
        const existing = state.invoices.find((i) => i.id === id);
        if (!existing) return { ok: false, error: 'Invoice not found.' };
        if (existing.status !== 'Draft') return { ok: false, error: 'Invoice is already posted.' };
        const now = nowISO();
        const updated: InvoiceRecord = {
          ...existing,
          status: existing.paidAmount >= existing.grandTotal ? 'Paid' : 'Posted',
          updatedAt: now,
        };
        set((s) => ({
          invoices: s.invoices.map((i) => (i.id === id ? updated : i)),
          tickets: s.tickets.map((t) =>
            t.id === existing.ticketId ? { ...t, status: 'Invoiced', completedAt: t.completedAt ?? now, updatedAt: now } : t
          ),
          activities: [
            makeActivity(s, {
              module: 'billing',
              action: 'Posted Invoice',
              entityType: 'Invoice',
              entityId: updated.id,
              entityRef: updated.refId,
              summary: `Posted invoice ${updated.refId} (₹${updated.grandTotal.toFixed(2)}).`,
              severity: 'success',
            }),
            ...s.activities.slice(0, 199),
          ],
        }));
        return { ok: true, data: updated };
      },

      recordPayment: ({ invoiceId, amount, method, referenceNote, kind = 'Payment' }) => {
        const state = get();
        const invoice = state.invoices.find((i) => i.id === invoiceId);
        if (!invoice) return { ok: false, error: 'Invoice not found.' };
        if (invoice.status === 'Void' || invoice.status === 'Draft') {
          return { ok: false, error: 'Post the invoice before recording payments or refunds.' };
        }
        const safeAmt = roundCurrency(Math.abs(amount));
        if (safeAmt <= 0) return { ok: false, error: 'Amount must be greater than zero.' };

        if (kind === 'Payment' && safeAmt > invoice.balanceDue + 0.01) {
          return {
            ok: false,
            error: `Payment exceeds remaining balance due (₹${invoice.balanceDue.toFixed(2)}).`,
          };
        }
        if (kind === 'Refund' && safeAmt > invoice.paidAmount + 0.01) {
          return {
            ok: false,
            error: `Refund exceeds total paid amount (₹${invoice.paidAmount.toFixed(2)}).`,
          };
        }

        const nextSeq = (state.counters.payment ?? state.payments.length) + 1;
        const now = nowISO();
        const signed = kind === 'Refund' ? -safeAmt : safeAmt;
        const payment: PaymentRecord = {
          id: makeId('pay'),
          refId: formatRef(state.settings.refPrefixes.payment, nextSeq),
          invoiceId,
          amount: signed,
          method,
          referenceNote: referenceNote.trim() || `${method} ${kind}`,
          kind,
          recordedBy: ROLE_DEFINITIONS[state.activeRole].actorName,
          recordedAt: now,
        };

        const newPaid = roundCurrency(Math.max(0, invoice.paidAmount + signed));
        const newBalance = roundCurrency(Math.max(0, invoice.grandTotal - newPaid));
        const newStatus: InvoiceRecord['status'] =
          newBalance <= 0.01 ? 'Paid' : newPaid > 0 ? 'Partially Paid' : 'Posted';

        set((s) => ({
          payments: [payment, ...s.payments],
          invoices: s.invoices.map((i) =>
            i.id === invoiceId
              ? { ...i, paidAmount: newPaid, balanceDue: newBalance, status: newStatus, updatedAt: now }
              : i
          ),
          counters: { ...s.counters, payment: nextSeq },
          activities: [
            makeActivity(s, {
              module: 'billing',
              action: kind === 'Refund' ? 'Refund Recorded' : 'Payment Recorded',
              entityType: 'Payment',
              entityId: payment.id,
              entityRef: payment.refId,
              summary: `${kind} of ₹${safeAmt.toFixed(2)} (${method}) on ${invoice.refId}. Demo local record only.`,
              severity: kind === 'Refund' ? 'warning' : 'success',
            }),
            ...s.activities.slice(0, 199),
          ],
        }));
        return { ok: true, data: payment };
      },

      voidInvoice: (id, reason) => {
        const existing = get().invoices.find((i) => i.id === id);
        if (!existing) return { ok: false, error: 'Invoice not found.' };
        if (!reason.trim()) return { ok: false, error: 'Provide a reason for voiding.' };
        if (existing.paidAmount > 0) {
          return { ok: false, error: 'Record a refund before voiding an invoice with payments.' };
        }
        const now = nowISO();
        const updated: InvoiceRecord = {
          ...existing,
          status: 'Void',
          voidReason: reason.trim(),
          updatedAt: now,
        };
        set((s) => ({
          invoices: s.invoices.map((i) => (i.id === id ? updated : i)),
          activities: [
            makeActivity(s, {
              module: 'billing',
              action: 'Voided Invoice',
              entityType: 'Invoice',
              entityId: updated.id,
              entityRef: updated.refId,
              summary: `Voided invoice ${updated.refId}: ${reason.trim()}.`,
              severity: 'danger',
            }),
            ...s.activities.slice(0, 199),
          ],
        }));
        return { ok: true, data: updated };
      },

      reopenWarrantyTicket: (invoiceId, complaintNote, bookingDate, slotStart, slotEnd) => {
        const state = get();
        const invoice = state.invoices.find((i) => i.id === invoiceId);
        if (!invoice) return { ok: false, error: 'Invoice not found.' };
        if (!complaintNote.trim()) return { ok: false, error: 'Describe the repeat complaint.' };

        const createRes = state.createTicket({
          customerId: invoice.customerId,
          applianceId: invoice.applianceId,
          branch: invoice.branch,
          issueDescription: `Repeat warranty follow-up (${invoice.refId}): ${complaintNote.trim()}`,
          symptomCategory: 'Noise / Vibration',
          priority: 'High',
          status: 'Reopened',
          bookingDate,
          bookingSlotStart: slotStart,
          bookingSlotEnd: slotEnd,
          source: 'Repeat Warranty',
          reopenedFromTicketId: invoice.ticketId,
          attachments: [],
        });

        if (!createRes.ok || !createRes.data) return createRes;

        const newTicket = createRes.data;
        set((s) => ({
          invoices: s.invoices.map((i) =>
            i.id === invoiceId
              ? {
                  ...i,
                  repeatComplaintFlag: true,
                  repeatComplaintNote: complaintNote.trim(),
                  reopenedTicketId: newTicket.id,
                  updatedAt: nowISO(),
                }
              : i
          ),
        }));
        return { ok: true, data: newTicket };
      },

      // SETTINGS / BACKUP / RESET
      updateSettings: (patch) => {
        set((s) => ({
          settings: { ...s.settings, ...patch },
          activities: [
            makeActivity(s, {
              module: 'settings',
              action: 'Updated Settings',
              entityType: 'Settings',
              summary: 'Updated business profile and demo configuration.',
              severity: 'info',
            }),
            ...s.activities.slice(0, 199),
          ],
        }));
        return { ok: true };
      },

      importBackup: (data) => {
        set({
          ...data,
          schemaVersion: SCHEMA_VERSION,
          toasts: [],
        });
        get().pushToast('Backup restored', 'Local demo database replaced from JSON backup.', 'success');
        return { ok: true };
      },

      resetDemoData: () => {
        const fresh = createSeedState();
        set({
          ...fresh,
          toasts: [],
        });
        get().pushToast('Demo data reset', 'Restored initial Tamil Nadu sample records.', 'success');
      },
    }),
    {
      name: 'leo_fixhome_state_v1',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        schemaVersion: state.schemaVersion,
        customers: state.customers,
        appliances: state.appliances,
        tickets: state.tickets,
        estimates: state.estimates,
        parts: state.parts,
        stockMovements: state.stockMovements,
        technicians: state.technicians,
        visits: state.visits,
        invoices: state.invoices,
        payments: state.payments,
        activities: state.activities,
        notifications: state.notifications,
        settings: state.settings,
        activeRole: state.activeRole,
        theme: state.theme,
        selectedBranch: state.selectedBranch,
        counters: state.counters,
      }),
    }
  )
);
