import { paiseToPlainDecimal } from '../money/money.ts';

const VPA_REGEX = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/;

export function isValidUpiId(vpa: string): boolean {
  return VPA_REGEX.test(vpa.trim());
}

export function generateUpiRef(prefix = 'SPL'): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 9).toUpperCase();
  return `${prefix}${ts}${rand}`.slice(0, 35);
}

export function buildUpiUri(params: {
  vpa: string;
  payeeName: string;
  amountMinor: number;
  note?: string;
  transactionRef?: string;
}): string {
  const cleanVpa = params.vpa.trim();
  if (!isValidUpiId(cleanVpa)) {
    throw new Error('Enter a valid UPI ID (example: name@okicici)');
  }
  if (!Number.isSafeInteger(params.amountMinor) || params.amountMinor <= 0) {
    throw new Error('Amount must be greater than zero');
  }
  const safeName = params.payeeName.trim().slice(0, 50) || 'Paymigo User';
  const amount = paiseToPlainDecimal(params.amountMinor);
  const safeNote = (params.note ?? 'Paymigo Settlement')
    .replace(/[^\w\s\-.,()]/g, '')
    .trim()
    .slice(0, 50);
  const tr = (params.transactionRef ?? generateUpiRef()).replace(/[^a-zA-Z0-9]/g, '').slice(0, 35);

  return [
    `upi://pay?pa=${encodeURIComponent(cleanVpa)}`,
    `pn=${encodeURIComponent(safeName)}`,
    `am=${encodeURIComponent(amount)}`,
    `cu=INR`,
    `tn=${encodeURIComponent(safeNote)}`,
    `tr=${encodeURIComponent(tr)}`,
  ].join('&');
}
