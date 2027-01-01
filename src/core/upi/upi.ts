/**
 * NPCI-compliant UPI payment request builder and VPA validator.
 */
import { minorToPlainDecimal } from '../money/money';

const VPA_REGEX = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/;

export function isValidUpiId(vpa: string): boolean {
  return VPA_REGEX.test(vpa.trim());
}

/**
 * Generates a short alphanumeric UPI transaction reference (<= 35 chars).
 */
export function generateUpiRef(prefix = 'SPL'): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 10).toUpperCase();
  return `${prefix}${ts}${rand}`.slice(0, 35);
}

export interface UpiPaymentRequest {
  vpa: string;
  payeeName: string;
  amountMinor: number;
  note?: string;
  transactionRef?: string;
  currency?: 'INR';
}

export function buildUpiUri(req: UpiPaymentRequest): string {
  const cleanVpa = req.vpa.trim();
  if (!isValidUpiId(cleanVpa)) {
    throw new Error('Invalid UPI ID (example: name@okicici)');
  }
  if (!Number.isSafeInteger(req.amountMinor) || req.amountMinor <= 0) {
    throw new Error('UPI amount must be greater than zero');
  }

  const safeName = req.payeeName.trim().slice(0, 50) || 'Splittu User';
  const amountStr = minorToPlainDecimal(req.amountMinor, 'INR');
  const safeNote = (req.note ?? 'Splittu Settlement')
    .replace(/[^\w\s\-.,()]/g, '')
    .trim()
    .slice(0, 50);
  const tr = (req.transactionRef ?? generateUpiRef()).replace(/[^a-zA-Z0-9]/g, '').slice(0, 35);

  const params = [
    `pa=${encodeURIComponent(cleanVpa)}`,
    `pn=${encodeURIComponent(safeName)}`,
    `am=${encodeURIComponent(amountStr)}`,
    `cu=INR`,
    `tn=${encodeURIComponent(safeNote)}`,
    `tr=${encodeURIComponent(tr)}`,
  ];

  return `upi://pay?${params.join('&')}`;
}
