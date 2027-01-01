/**
 * Splittu Core Money Engine
 * Pure TypeScript, zero floating-point arithmetic.
 * All amounts are stored and calculated in integer minor units (e.g. INR paise).
 */

export interface CurrencyConfig {
  code: string;
  symbol: string;
  exponent: number;
  locale: string;
}

export const CURRENCIES: Record<string, CurrencyConfig> = {
  INR: { code: 'INR', symbol: '₹', exponent: 2, locale: 'en-IN' },
  USD: { code: 'USD', symbol: '$', exponent: 2, locale: 'en-US' },
  EUR: { code: 'EUR', symbol: '€', exponent: 2, locale: 'en-IE' },
  GBP: { code: 'GBP', symbol: '£', exponent: 2, locale: 'en-GB' },
  SGD: { code: 'SGD', symbol: 'S$', exponent: 2, locale: 'en-SG' },
  AED: { code: 'AED', symbol: 'د.إ', exponent: 2, locale: 'en-AE' },
  JPY: { code: 'JPY', symbol: '¥', exponent: 0, locale: 'ja-JP' },
};

export function getCurrencyConfig(code: string): CurrencyConfig {
  const upper = code.trim().toUpperCase();
  return CURRENCIES[upper] ?? { code: upper, symbol: `${upper} `, exponent: 2, locale: 'en-US' };
}

export function assertSafeIntegerMinor(value: number, label = 'amount'): void {
  if (!Number.isSafeInteger(value)) {
    throw new Error(`${label} must be a safe integer minor unit, received: ${value}`);
  }
}

/**
 * Strictly parses a user-entered monetary string into integer minor units
 * using string manipulation (never parseFloat * 100).
 * Returns null if the input is empty or invalid.
 */
export function parseAmountToMinor(rawInput: string, currencyCode = 'INR'): number | null {
  const { exponent } = getCurrencyConfig(currencyCode);
  const cleaned = rawInput.replace(/[,₹$€£\s]/g, '').trim();
  if (!cleaned) return null;

  const pattern = exponent === 0 ? /^\d+$/ : new RegExp(`^\\d+(?:\\.\\d{0,${exponent}})?$`);
  if (!pattern.test(cleaned)) {
    return null;
  }

  const [wholeStr, fracStr = ''] = cleaned.split('.');
  const paddedFrac = exponent === 0 ? '' : fracStr.padEnd(exponent, '0');
  const combined = BigInt(`${wholeStr}${paddedFrac}`);

  if (combined > BigInt(Number.MAX_SAFE_INTEGER)) {
    return null;
  }
  return Number(combined);
}

/**
 * Formats integer minor units as a plain decimal string without grouping
 * (ideal for UPI `am=` parameter and text input pre-fill).
 */
export function minorToPlainDecimal(amountMinor: number, currencyCode = 'INR'): string {
  assertSafeIntegerMinor(amountMinor, 'amountMinor');
  const { exponent } = getCurrencyConfig(currencyCode);
  const sign = amountMinor < 0 ? '-' : '';
  const abs = Math.abs(amountMinor);

  if (exponent === 0) return `${sign}${abs}`;
  const factor = 10 ** exponent;
  const whole = Math.floor(abs / factor);
  const frac = String(abs % factor).padStart(exponent, '0');
  return `${sign}${whole}.${frac}`;
}

/**
 * Formats integer minor units for UI display using currency locale grouping
 * (e.g. INR -> ₹1,25,000.50).
 */
export function formatMoney(
  amountMinor: number,
  currencyCode = 'INR',
  options?: { showSign?: boolean; compactWhole?: boolean },
): string {
  assertSafeIntegerMinor(amountMinor, 'amountMinor');
  const cfg = getCurrencyConfig(currencyCode);
  const factor = 10 ** cfg.exponent;
  const isNegative = amountMinor < 0;
  const abs = Math.abs(amountMinor);
  const isWhole = cfg.exponent === 0 || abs % factor === 0;
  const decimals = options?.compactWhole && isWhole ? 0 : cfg.exponent;

  const formattedNumber = new Intl.NumberFormat(cfg.locale, {
    style: 'currency',
    currency: cfg.code,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(abs / factor);

  if (isNegative) return `-${formattedNumber}`;
  if (options?.showSign && amountMinor > 0) return `+${formattedNumber}`;
  return formattedNumber;
}

/**
 * Parses a percentage string like "33.33" into integer basis points (3333 bps).
 * 100.00% === 10000 bps.
 */
export function parsePercentageToBps(rawInput: string): number | null {
  const cleaned = rawInput.replace(/[%\s,]/g, '').trim();
  if (!cleaned) return null;
  if (!/^\d+(?:\.\d{0,2})?$/.test(cleaned)) return null;

  const [whole, frac = ''] = cleaned.split('.');
  const bps = Number(whole) * 100 + Number(frac.padEnd(2, '0'));
  if (!Number.isSafeInteger(bps) || bps < 0 || bps > 10000) return null;
  return bps;
}

export function formatBps(bps: number): string {
  const whole = Math.floor(bps / 100);
  const frac = bps % 100;
  if (frac === 0) return `${whole}%`;
  return `${whole}.${String(frac).padStart(2, '0').replace(/0$/, '')}%`;
}

/**
 * Parses a positive decimal share string (up to 4 decimals) into scaled BigInt.
 */
export function parseShareToScaled(rawInput: string, scale = 4): bigint | null {
  const cleaned = rawInput.replace(/[\s,]/g, '').trim();
  if (!cleaned) return null;
  const pattern = new RegExp(`^\\d+(?:\\.\\d{0,${scale}})?$`);
  if (!pattern.test(cleaned)) return null;

  const [whole, frac = ''] = cleaned.split('.');
  const scaled = BigInt(`${whole}${frac.padEnd(scale, '0')}`);
  return scaled >= 0n ? scaled : null;
}
