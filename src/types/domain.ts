export type RoleKey =
  | 'owner'
  | 'dispatcher'
  | 'technician'
  | 'storekeeper'
  | 'cashier';

export type ThemeMode = 'light' | 'dark';

export type BranchCode = 'CHN' | 'CBE' | 'MDU';

export type ApplianceType =
  | 'Split AC'
  | 'Window AC'
  | 'Refrigerator'
  | 'Washing Machine'
  | 'Microwave Oven'
  | 'Water Purifier'
  | 'Dishwasher'
  | 'LED TV'
  | 'Chimney & Hob'
  | 'Geyser';

export type TicketPriority = 'Low' | 'Normal' | 'High' | 'Urgent';

export type TicketStatus =
  | 'New'
  | 'Scheduled'
  | 'Assigned'
  | 'Diagnosing'
  | 'Awaiting Approval'
  | 'Approved'
  | 'In Progress'
  | 'Awaiting Parts'
  | 'Completed'
  | 'Invoiced'
  | 'Reopened'
  | 'Cancelled';

export type ApprovalStatus =
  | 'Draft'
  | 'Pending Approval'
  | 'Approved'
  | 'Rejected'
  | 'Revised';

export type StockMovementType =
  | 'Initial Stock'
  | 'Receipt'
  | 'Reserve'
  | 'Issue'
  | 'Return'
  | 'Adjustment';

export type InvoiceStatus =
  | 'Draft'
  | 'Posted'
  | 'Partially Paid'
  | 'Paid'
  | 'Void';

export type PaymentMethod = 'Cash' | 'UPI (Demo)' | 'Card (Demo)' | 'Bank Transfer (Demo)';

export type AttachmentKind = 'photo' | 'document' | 'receipt';

export interface LocalAttachment {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  kind: AttachmentKind;
  dataUrl?: string; // stored only for small local previews
  addedAt: string;
  addedBy: string;
}

export interface CustomerRecord {
  id: string;
  refId: string;
  name: string;
  phone: string;
  altPhone?: string;
  email?: string;
  address: string;
  area: string;
  city: string;
  pincode: string;
  branch: BranchCode;
  customerType: 'Residential' | 'Commercial';
  notes?: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ApplianceRecord {
  id: string;
  refId: string;
  customerId: string;
  applianceType: ApplianceType;
  brand: string;
  model: string;
  serial: string;
  purchaseDate?: string;
  warrantyUntil?: string;
  warrantyNote: string;
  serviceAddress: string;
  status: 'Active' | 'Under Warranty' | 'Out of Warranty' | 'Retired';
  attachments: LocalAttachment[];
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CompletionChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface ServiceTicketRecord {
  id: string;
  refId: string;
  customerId: string;
  applianceId: string;
  branch: BranchCode;
  issueDescription: string;
  symptomCategory: string;
  priority: TicketPriority;
  status: TicketStatus;
  bookingDate: string; // YYYY-MM-DD
  bookingSlotStart: string; // HH:mm
  bookingSlotEnd: string; // HH:mm
  assignedTechnicianId?: string;
  source: 'Phone Call' | 'Walk-in' | 'WhatsApp (Demo)' | 'Repeat Warranty' | 'Web Form (Demo)';
  reopenedFromTicketId?: string;
  exceptionReason?: string;
  completionChecklist: CompletionChecklistItem[];
  completionNote?: string;
  completedAt?: string;
  attachments: LocalAttachment[];
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EstimatePartLine {
  id: string;
  partId: string;
  skuSnapshot: string;
  nameSnapshot: string;
  quantity: number;
  unitPrice: number; // retail snapshot
  lineTotal: number;
  reserved: boolean;
  issued: boolean;
  returnedQty: number;
}

export interface EstimateLabourLine {
  id: string;
  description: string;
  hours: number;
  rate: number;
  lineTotal: number;
}

export interface VisitEstimateRecord {
  id: string;
  refId: string;
  ticketId: string;
  technicianId: string;
  visitDate: string; // YYYY-MM-DD
  visitTime: string; // HH:mm
  findingsNote: string; // record-only non-hazardous inspection notes
  recommendedService: string;
  labourLines: EstimateLabourLine[];
  partLines: EstimatePartLine[];
  labourTotal: number;
  partsTotal: number;
  discount: number;
  taxRate: number;
  taxAmount: number;
  estimateTotal: number;
  approvalStatus: ApprovalStatus;
  approvedByCustomerName?: string;
  approvedAt?: string;
  rejectionReason?: string;
  safetyDisclaimerAcknowledged: boolean;
  attachments: LocalAttachment[];
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SparePartRecord {
  id: string;
  refId: string;
  sku: string;
  name: string;
  category: string;
  applianceCompatibility: ApplianceType[];
  supplier: string;
  supplierPhone?: string;
  locationBin: string;
  branch: BranchCode;
  quantityOnHand: number;
  quantityReserved: number;
  unitCost: number;
  retailPrice: number;
  reorderLevel: number;
  unit: 'pcs' | 'set' | 'meter' | 'kit';
  status: 'In Stock' | 'Low Stock' | 'Out of Stock' | 'Discontinued';
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StockMovementRecord {
  id: string;
  refId: string;
  partId: string;
  ticketId?: string;
  estimateId?: string;
  type: StockMovementType;
  quantityDelta: number; // positive adds to onHand, negative deducts from onHand; Reserve adjusts reserved
  reservedDelta: number;
  unitCostSnapshot: number;
  note: string;
  performedBy: string;
  createdAt: string;
}

export interface TechnicianRecord {
  id: string;
  refId: string;
  name: string;
  phone: string;
  email: string;
  branch: BranchCode;
  skills: ApplianceType[];
  zones: string[];
  shiftName: 'Morning' | 'General' | 'Evening';
  shiftStart: string; // HH:mm
  shiftEnd: string; // HH:mm
  status: 'Available' | 'On Visit' | 'Off Duty' | 'On Leave';
  maxDailyVisits: number;
  ratingDemo: number;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TechnicianVisitRecord {
  id: string;
  refId: string;
  ticketId: string;
  technicianId: string;
  visitDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  zone: string;
  status: 'Scheduled' | 'En Route' | 'Checked In' | 'Completed' | 'Rescheduled' | 'Cancelled';
  completionNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceLineItem {
  id: string;
  kind: 'Labour' | 'Part' | 'Inspection Fee' | 'Warranty Credit';
  description: string;
  skuOrCode?: string;
  quantity: number;
  rate: number;
  lineTotal: number;
}

export interface PaymentRecord {
  id: string;
  refId: string;
  invoiceId: string;
  amount: number; // positive payment, negative refund
  method: PaymentMethod;
  referenceNote: string;
  kind: 'Payment' | 'Refund';
  recordedBy: string;
  recordedAt: string;
}

export interface InvoiceRecord {
  id: string;
  refId: string;
  ticketId: string;
  customerId: string;
  applianceId: string;
  estimateId?: string;
  branch: BranchCode;
  issueDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  completedWorkSummary: string;
  lineItems: InvoiceLineItem[];
  subtotal: number;
  discount: number;
  taxRate: number;
  taxAmount: number;
  grandTotal: number;
  paidAmount: number;
  balanceDue: number;
  status: InvoiceStatus;
  serviceWarrantyDays: number;
  serviceWarrantyUntil: string; // YYYY-MM-DD
  repeatComplaintFlag: boolean;
  repeatComplaintNote?: string;
  reopenedTicketId?: string;
  voidReason?: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: RoleKey;
  module:
    | 'customers'
    | 'tickets'
    | 'estimates'
    | 'inventory'
    | 'technicians'
    | 'billing'
    | 'settings'
    | 'system';
  action: string;
  entityType: string;
  entityId?: string;
  entityRef?: string;
  summary: string;
  severity: 'info' | 'success' | 'warning' | 'danger';
}

export interface SimulatedNotification {
  id: string;
  timestamp: string;
  title: string;
  message: string;
  channel: 'In-App' | 'SMS (Demo)' | 'WhatsApp (Demo)' | 'Email (Demo)';
  read: boolean;
  linkTo?: string;
}

export interface BranchConfig {
  code: BranchCode;
  name: string;
  city: string;
  address: string;
  phone: string;
}

export interface BusinessSettings {
  businessName: string;
  legalNote: string;
  tagline: string;
  phone: string;
  email: string;
  website: string;
  gstDemoLabel: string;
  address: string;
  defaultBranch: BranchCode;
  branches: BranchConfig[];
  currencySymbol: string;
  dateFormat: 'dd/MM/yyyy' | 'dd-MMM-yyyy' | 'yyyy-MM-dd';
  defaultTaxRate: number; // demo GST %
  inspectionFee: number;
  defaultWarrantyDays: number;
  operatingHoursStart: string;
  operatingHoursEnd: string;
  holidays: string[]; // YYYY-MM-DD
  refPrefixes: {
    customer: string;
    appliance: string;
    ticket: string;
    estimate: string;
    part: string;
    movement: string;
    technician: string;
    visit: string;
    invoice: string;
    payment: string;
  };
  symptomCategories: string[];
  applianceTypes: ApplianceType[];
  enableDemoSmsLog: boolean;
  languageLabel: 'English (India)' | 'English + Tamil labels (Demo)';
}

export interface PersistedStateData {
  schemaVersion: number;
  customers: CustomerRecord[];
  appliances: ApplianceRecord[];
  tickets: ServiceTicketRecord[];
  estimates: VisitEstimateRecord[];
  parts: SparePartRecord[];
  stockMovements: StockMovementRecord[];
  technicians: TechnicianRecord[];
  visits: TechnicianVisitRecord[];
  invoices: InvoiceRecord[];
  payments: PaymentRecord[];
  activities: ActivityLogEntry[];
  notifications: SimulatedNotification[];
  settings: BusinessSettings;
  activeRole: RoleKey;
  theme: ThemeMode;
  selectedBranch: BranchCode | 'ALL';
  counters: Record<string, number>;
}
