import { timeToMinutes } from './calculations';

export type FieldErrors = Record<string, string>;

export function isValidIndianPhone(phone: string): boolean {
  const digits = phone.replace(/[\s\-+()]/g, '');
  return /^(91)?[6-9]\d{9}$/.test(digits);
}

export function isValidPincode(pin: string): boolean {
  return /^\d{6}$/.test(pin.trim());
}

export function validateCustomer(input: {
  name: string;
  phone: string;
  address: string;
  area: string;
  city: string;
  pincode: string;
  email?: string;
}): FieldErrors {
  const errors: FieldErrors = {};
  if (!input.name.trim()) errors.name = 'Customer name is required.';
  if (!input.phone.trim()) errors.phone = 'Mobile number is required.';
  else if (!isValidIndianPhone(input.phone)) errors.phone = 'Enter a valid 10-digit Indian mobile number.';
  if (input.email && input.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    errors.email = 'Enter a valid email address.';
  }
  if (!input.address.trim()) errors.address = 'Street address is required.';
  if (!input.area.trim()) errors.area = 'Locality / area is required.';
  if (!input.city.trim()) errors.city = 'City is required.';
  if (!input.pincode.trim()) errors.pincode = 'Pincode is required.';
  else if (!isValidPincode(input.pincode)) errors.pincode = 'Enter a valid 6-digit pincode.';
  return errors;
}

export function validateAppliance(input: {
  customerId: string;
  applianceType: string;
  brand: string;
  model: string;
  serial: string;
  serviceAddress: string;
}): FieldErrors {
  const errors: FieldErrors = {};
  if (!input.customerId) errors.customerId = 'Select a customer.';
  if (!input.applianceType) errors.applianceType = 'Select an appliance type.';
  if (!input.brand.trim()) errors.brand = 'Brand is required.';
  if (!input.model.trim()) errors.model = 'Model number is required.';
  if (!input.serial.trim()) errors.serial = 'Serial number is required.';
  if (!input.serviceAddress.trim()) errors.serviceAddress = 'Service address is required.';
  return errors;
}

export function validateTicket(input: {
  customerId: string;
  applianceId: string;
  issueDescription: string;
  bookingDate: string;
  bookingSlotStart: string;
  bookingSlotEnd: string;
}): FieldErrors {
  const errors: FieldErrors = {};
  if (!input.customerId) errors.customerId = 'Select a customer.';
  if (!input.applianceId) errors.applianceId = 'Select an appliance.';
  if (!input.issueDescription.trim() || input.issueDescription.trim().length < 6) {
    errors.issueDescription = 'Describe the issue (at least 6 characters).';
  }
  if (!input.bookingDate) errors.bookingDate = 'Choose a booking date.';
  const s = timeToMinutes(input.bookingSlotStart);
  const e = timeToMinutes(input.bookingSlotEnd);
  if (s < 0 || e < 0 || e <= s) {
    errors.bookingSlotEnd = 'End time must be after start time.';
  }
  return errors;
}

export function validatePart(input: {
  sku: string;
  name: string;
  supplier: string;
  quantityOnHand: number;
  unitCost: number;
  retailPrice: number;
  reorderLevel: number;
}): FieldErrors {
  const errors: FieldErrors = {};
  if (!input.sku.trim()) errors.sku = 'SKU is required.';
  if (!input.name.trim()) errors.name = 'Part name is required.';
  if (!input.supplier.trim()) errors.supplier = 'Supplier is required.';
  if (!Number.isFinite(input.quantityOnHand) || input.quantityOnHand < 0) {
    errors.quantityOnHand = 'Quantity must be 0 or greater.';
  }
  if (!Number.isFinite(input.unitCost) || input.unitCost < 0) {
    errors.unitCost = 'Unit cost cannot be negative.';
  }
  if (!Number.isFinite(input.retailPrice) || input.retailPrice < 0) {
    errors.retailPrice = 'Retail price cannot be negative.';
  }
  if (!Number.isFinite(input.reorderLevel) || input.reorderLevel < 0) {
    errors.reorderLevel = 'Reorder level cannot be negative.';
  }
  return errors;
}

export function validateEstimate(input: {
  ticketId: string;
  technicianId: string;
  visitDate: string;
  findingsNote: string;
  recommendedService: string;
  safetyDisclaimerAcknowledged: boolean;
}): FieldErrors {
  const errors: FieldErrors = {};
  if (!input.ticketId) errors.ticketId = 'Select a service ticket.';
  if (!input.technicianId) errors.technicianId = 'Select the inspecting technician.';
  if (!input.visitDate) errors.visitDate = 'Visit date is required.';
  if (!input.findingsNote.trim() || input.findingsNote.trim().length < 8) {
    errors.findingsNote = 'Enter clear record-only inspection findings (min 8 characters).';
  }
  if (!input.recommendedService.trim()) {
    errors.recommendedService = 'Recommended service summary is required.';
  }
  if (!input.safetyDisclaimerAcknowledged) {
    errors.safetyDisclaimerAcknowledged = 'Confirm notes are record-only (no hazardous instructions).';
  }
  return errors;
}

export function hasErrors(errors: FieldErrors): boolean {
  return Object.keys(errors).length > 0;
}
