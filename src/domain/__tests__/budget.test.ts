import {
  calculateGoalProgress,
  calculateRequiredDailySaving,
  calculateSafeToSpend,
} from '../budget';

describe('budget domain (PRD safe-to-spend formula)', () => {
  it('computes (balance - goal contributions) / days until next income', () => {
    const result = calculateSafeToSpend({
      balanceKobo: 2500000, // ₦25,000
      reservedInGoalsKobo: 500000, // ₦5,000
      nextIncomeDateISO: '2026-12-06',
      todayISO: '2026-11-26', // 10 days
    });

    expect(result.spendableKobo).toBe(2000000);
    expect(result.daysUntilNextIncome).toBe(10);
    expect(result.divisorDays).toBe(10);
    expect(result.safePerDayKobo).toBe(200000); // ₦2,000/day
    expect(result.isOvercommitted).toBe(false);
  });

  it('floors daily spend so rounding never overstates available money', () => {
    const result = calculateSafeToSpend({
      balanceKobo: 100000, // ₦1,000
      reservedInGoalsKobo: 0,
      nextIncomeDateISO: '2026-11-29',
      todayISO: '2026-11-26', // 3 days
    });

    expect(result.safePerDayKobo).toBe(33333); // ₦333.33
  });

  it('uses max(1, days) when next income date is today, overdue, or unset', () => {
    const todayResult = calculateSafeToSpend({
      balanceKobo: 400000,
      reservedInGoalsKobo: 100000,
      nextIncomeDateISO: '2026-11-26',
      todayISO: '2026-11-26',
    });
    expect(todayResult.divisorDays).toBe(1);
    expect(todayResult.safePerDayKobo).toBe(300000);

    const overdueResult = calculateSafeToSpend({
      balanceKobo: 400000,
      reservedInGoalsKobo: 100000,
      nextIncomeDateISO: '2026-11-20',
      todayISO: '2026-11-26',
    });
    expect(overdueResult.daysUntilNextIncome).toBe(-6);
    expect(overdueResult.divisorDays).toBe(1);
    expect(overdueResult.safePerDayKobo).toBe(300000);

    const unsetResult = calculateSafeToSpend({
      balanceKobo: 400000,
      reservedInGoalsKobo: 0,
      nextIncomeDateISO: null,
      todayISO: '2026-11-26',
    });
    expect(unsetResult.divisorDays).toBe(1);
    expect(unsetResult.safePerDayKobo).toBe(400000);
  });

  it('flags overcommitted state when reserved goals exceed balance', () => {
    const result = calculateSafeToSpend({
      balanceKobo: 200000,
      reservedInGoalsKobo: 500000,
      nextIncomeDateISO: '2026-11-29',
      todayISO: '2026-11-26',
    });

    expect(result.spendableKobo).toBe(-300000);
    expect(result.safePerDayKobo).toBe(-100000);
    expect(result.isOvercommitted).toBe(true);
  });

  it('calculates goal progress and required daily saving', () => {
    expect(calculateGoalProgress(250000, 1000000)).toBe(0.25);
    expect(calculateGoalProgress(1500000, 1000000)).toBe(1);
    expect(calculateGoalProgress(-100, 1000000)).toBe(0);

    expect(
      calculateRequiredDailySaving(200000, 1000000, '2026-12-06', '2026-11-26')
    ).toBe(80000); // ₦8,000 remaining / 10 days = ₦800/day
    expect(calculateRequiredDailySaving(200000, 1000000, null, '2026-11-26')).toBeNull();
  });
});
