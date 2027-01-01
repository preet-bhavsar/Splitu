/**
 * Splitu Core Money Engine — Pure TypeScript, zero floating-point drift.
 * All amounts are stored & calculated strictly in integer paise (minor units).
 */

export const INR_EXPONENT = 2;

export function assertSafeIntegerMinor(value: number, label = 'amount'): void {
  if (!Number.isSafeInteger(value)) {
    throw new Error(`${label} must be a safe integer minor unit, received: ${value}`);
  }
}

/**
 * Parses a decimal string like "125.5" or "1,25,000.50" into integer paise (12550)
 * using pure string manipulation (never parseFloat * 100).
 */
export function parseRupeesToPaise(rawInput: string): number | null {
  const cleaned = rawInput.replace(/[,₹\s]/g, '').trim();
  if (!cleaned) return null;
  if (!/^\d+(?:\.\d{0,2})?$/.test(cleaned)) return null;

  const [whole, frac = ''] = cleaned.split('.');
  const combined = BigInt(`${whole}${frac.padEnd(2, '0')}`);
  if (combined > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  return Number(combined);
}

export function paiseToPlainDecimal(paise: number): string {
  assertSafeIntegerMinor(paise, 'paise');
  const sign = paise < 0 ? '-' : '';
  const abs = Math.abs(paise);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  return `${sign}${whole}.${frac}`;
}

export function formatINR(
  paise: number,
  options?: { showSign?: boolean; compactWhole?: boolean },
): string {
  assertSafeIntegerMinor(paise, 'paise');
  const isNeg = paise < 0;
  const abs = Math.abs(paise);
  const isWhole = abs % 100 === 0;
  const decimals = options?.compactWhole && isWhole ? 0 : 2;

  const formatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(abs / 100);

  if (isNeg) return `-${formatted}`;
  if (options?.showSign && paise > 0) return `+${formatted}`;
  return formatted;
}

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

export function parseShareToScaled(rawInput: string, scale = 4): bigint | null {
  const cleaned = rawInput.replace(/[\s,]/g, '').trim();
  if (!cleaned) return null;
  const pattern = new RegExp(`^\\d+(?:\\.\\d{0,${scale}})?$`);
  if (!pattern.test(cleaned)) return null;
  const [whole, frac = ''] = cleaned.split('.');
  return BigInt(`${whole}${frac.padEnd(scale, '0')}`);
}
