import { daysBetweenISODates, getTodayISODate } from './dates';

export interface SafeToSpendInput {
  balanceKobo: number;
  reservedInGoalsKobo: number;
  nextIncomeDateISO: string | null;
  todayISO?: string;
}

export interface SafeToSpendResult {
  spendableKobo: number;
  daysUntilNextIncome: number;
  divisorDays: number;
  safePerDayKobo: number;
  isOvercommitted: boolean;
}

/**
 * PRD formula:
 * safe per day = (balance - goal contributions reserved) / max(1, days until next income)
 */
export function calculateSafeToSpend(input: SafeToSpendInput): SafeToSpendResult {
  const todayISO = input.todayISO ?? getTodayISODate();
  const spendableKobo = Math.trunc(input.balanceKobo) - Math.trunc(input.reservedInGoalsKobo);

  const daysUntilNextIncome = input.nextIncomeDateISO
    ? daysBetweenISODates(todayISO, input.nextIncomeDateISO)
    : 1;
  const divisorDays = Math.max(1, daysUntilNextIncome);
  const safePerDayKobo = Math.floor(spendableKobo / divisorDays);

  return {
    spendableKobo,
    daysUntilNextIncome,
    divisorDays,
    safePerDayKobo,
    isOvercommitted: spendableKobo < 0,
  };
}

export function calculateGoalProgress(savedAmountKobo: number, targetAmountKobo: number): number {
  if (targetAmountKobo <= 0) {
    return 0;
  }
  const ratio = savedAmountKobo / targetAmountKobo;
  return Math.max(0, Math.min(1, ratio));
}

export function calculateRequiredDailySaving(
  savedAmountKobo: number,
  targetAmountKobo: number,
  targetDateISO: string | null,
  todayISO: string = getTodayISODate()
): number | null {
  if (!targetDateISO) {
    return null;
  }
  const remaining = Math.max(0, targetAmountKobo - savedAmountKobo);
  if (remaining === 0) {
    return 0;
  }
  const daysLeft = Math.max(1, daysBetweenISODates(todayISO, targetDateISO));
  return Math.ceil(remaining / daysLeft);
}
