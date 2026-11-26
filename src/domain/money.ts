export const KOBO_PER_NAIRA = 100;
const MAX_INPUT_NAIRA_DIGITS = 11;

/**
 * Parses a Naira string (e.g. "1500", "1,500.50") into integer kobo
 * using string arithmetic so floating-point rounding never occurs.
 */
export function nairaInputToKobo(raw: string): number | null {
  const cleaned = raw.replaceAll(',', '').trim();
  if (!cleaned) {
    return null;
  }

  const match = /^(\d+)(?:\.(\d{0,2}))?$/.exec(cleaned);
  if (!match) {
    return null;
  }

  const wholePart = match[1];
  if (wholePart.length > MAX_INPUT_NAIRA_DIGITS) {
    return null;
  }

  const fractionPart = (match[2] ?? '').padEnd(2, '0');
  const kobo = Number(wholePart) * KOBO_PER_NAIRA + Number(fractionPart);
  if (!Number.isSafeInteger(kobo)) {
    return null;
  }
  return kobo;
}

/**
 * Converts integer kobo into an editable Naira string for text/keypad inputs.
 */
export function koboToInputString(kobo: number): string {
  const abs = Math.abs(Math.trunc(kobo));
  const whole = Math.floor(abs / KOBO_PER_NAIRA);
  const remainder = abs % KOBO_PER_NAIRA;
  if (remainder === 0) {
    return String(whole);
  }
  return `${whole}.${String(remainder).padStart(2, '0')}`;
}

export interface FormatNairaOptions {
  /** Force showing .00 kobo decimals even for whole Naira amounts */
  showKobo?: boolean;
  /** Prefix positive non-zero amounts with '+' */
  signed?: boolean;
}

/**
 * Formats integer kobo as Nigerian Naira (₦).
 * Uses clean integer display for whole Naira amounts by default.
 */
export function formatNaira(kobo: number, options: FormatNairaOptions = {}): string {
  const { showKobo = false, signed = false } = options;
  const safeKobo = Math.trunc(kobo);
  const isNegative = safeKobo < 0;
  const absKobo = Math.abs(safeKobo);

  const whole = Math.floor(absKobo / KOBO_PER_NAIRA);
  const remainder = absKobo % KOBO_PER_NAIRA;
  const formattedWhole = whole.toLocaleString('en-NG');
  const hasDecimals = showKobo || remainder !== 0;
  const decimalSuffix = hasDecimals ? `.${String(remainder).padStart(2, '0')}` : '';

  const sign = isNegative ? '-' : signed && safeKobo > 0 ? '+' : '';
  return `${sign}₦${formattedWhole}${decimalSuffix}`;
}
