import type { SQLiteDatabase } from 'expo-sqlite';
import {
  addExpense,
  addGoalContribution,
  addIncome,
  adjustBalance,
  completeOnboarding,
  createCategory,
  createGoal,
  deleteCategory,
  deleteGoal,
  deleteTransaction,
  getBudgetSummary,
  getLastExpenseCategoryId,
  isOnboardingCompleted,
  listCategories,
  listGoals,
  listRecentTransactions,
  migrateDbIfNeeded,
  resetAllData,
  updateTransaction,
} from '../repository';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require('node:sqlite') as {
  DatabaseSync: new (path: string) => {
    exec: (sql: string) => void;
    prepare: (sql: string) => {
      run: (...params: unknown[]) => { lastInsertRowid: number | bigint; changes: number | bigint };
      get: (...params: unknown[]) => Record<string, unknown> | undefined;
      all: (...params: unknown[]) => Record<string, unknown>[];
    };
    close: () => void;
  };
};

function createTestSQLiteDb(): { db: SQLiteDatabase; close: () => void } {
  const native = new DatabaseSync(':memory:');

  const normalizeParams = (params: unknown[]): unknown[] => {
    if (params.length === 1 && Array.isArray(params[0])) {
      return params[0];
    }
    return params;
  };

  const db = {
    async execAsync(sql: string) {
      native.exec(sql);
    },
    async runAsync(sql: string, ...params: unknown[]) {
      const stmt = native.prepare(sql);
      const res = stmt.run(...normalizeParams(params));
      return {
        lastInsertRowId: Number(res.lastInsertRowid),
        changes: Number(res.changes),
      };
    },
    async getFirstAsync<T>(sql: string, ...params: unknown[]): Promise<T | null> {
      const stmt = native.prepare(sql);
      const row = stmt.get(...normalizeParams(params));
      return (row as T | undefined) ?? null;
    },
    async getAllAsync<T>(sql: string, ...params: unknown[]): Promise<T[]> {
      const stmt = native.prepare(sql);
      return stmt.all(...normalizeParams(params)) as T[];
    },
    async withTransactionAsync(task: () => Promise<void>) {
      native.exec('BEGIN');
      try {
        await task();
        native.exec('COMMIT');
      } catch (err) {
        native.exec('ROLLBACK');
        throw err;
      }
    },
  };

  return {
    db: db as unknown as SQLiteDatabase,
    close: () => native.close(),
  };
}

describe('SQLite repository integration', () => {
  let testDb: ReturnType<typeof createTestSQLiteDb>;

  beforeEach(async () => {
    testDb = createTestSQLiteDb();
    await migrateDbIfNeeded(testDb.db);
  });

  afterEach(() => {
    testDb.close();
  });

  it('seeds default expense and income categories and runs onboarding', async () => {
    expect(await isOnboardingCompleted(testDb.db)).toBe(false);

    const expCats = await listCategories(testDb.db, 'expense');
    expect(expCats.map((c) => c.name)).toEqual(
      expect.arrayContaining(['Food', 'Transport', 'Data', 'Hostel', 'Books'])
    );

    await completeOnboarding(testDb.db, {
      currentBalanceKobo: 3000000, // ₦30,000
      expectedIncomeKobo: 4000000,
      nextIncomeDate: '2026-12-06',
      incomeSource: 'Allowance',
      todayISO: '2026-11-26',
    });

    expect(await isOnboardingCompleted(testDb.db)).toBe(true);
    const summary = await getBudgetSummary(testDb.db, '2026-11-26');
    expect(summary.balanceKobo).toBe(3000000);
    expect(summary.daysUntilNextIncome).toBe(10);
    expect(summary.safePerDayKobo).toBe(300000); // ₦3,000/day
  });

  it('logs expenses, remembers last category, edits/deletes entries, and adjusts balance', async () => {
    await completeOnboarding(testDb.db, {
      currentBalanceKobo: 1000000, // ₦10,000
      expectedIncomeKobo: 2000000,
      nextIncomeDate: '2026-12-01',
      incomeSource: 'Allowance',
      todayISO: '2026-11-26', // 5 days
    });

    const expCats = await listCategories(testDb.db, 'expense');
    const food = expCats.find((c) => c.name === 'Food')!;
    const data = expCats.find((c) => c.name === 'Data')!;

    const expId = await addExpense(testDb.db, {
      amountKobo: 150000, // ₦1,500
      categoryId: food.id,
      note: 'Lunch',
      date: '2026-11-26',
    });
    expect(await getLastExpenseCategoryId(testDb.db)).toBe(food.id);

    let summary = await getBudgetSummary(testDb.db, '2026-11-26');
    expect(summary.balanceKobo).toBe(850000);
    expect(summary.safePerDayKobo).toBe(170000);

    // Edit transaction (F6)
    await updateTransaction(testDb.db, expId, {
      type: 'expense',
      amountKobo: 250000, // ₦2,500
      categoryId: data.id,
      note: 'Data bundle',
      date: '2026-11-26',
    });
    summary = await getBudgetSummary(testDb.db, '2026-11-26');
    expect(summary.balanceKobo).toBe(750000);

    // Adjust balance directly on Home
    await adjustBalance(testDb.db, 500000, '2026-11-26');
    summary = await getBudgetSummary(testDb.db, '2026-11-26');
    expect(summary.balanceKobo).toBe(500000);

    // Delete transaction recalculates
    await deleteTransaction(testDb.db, expId);
    summary = await getBudgetSummary(testDb.db, '2026-11-26');
    expect(summary.balanceKobo).toBe(750000);
  });

  it('tracks goals, contributions, withdrawals, and cascading goal deletion', async () => {
    await completeOnboarding(testDb.db, {
      currentBalanceKobo: 2000000, // ₦20,000
      expectedIncomeKobo: 2000000,
      nextIncomeDate: '2026-12-06',
      incomeSource: 'Gig',
      todayISO: '2026-11-26', // 10 days
    });

    const goalId = await createGoal(testDb.db, {
      name: 'Laptop',
      targetAmountKobo: 15000000,
      targetDate: '2027-03-01',
    });

    await addGoalContribution(testDb.db, {
      goalId,
      amountKobo: 500000, // ₦5,000
      date: '2026-11-26',
    });

    let summary = await getBudgetSummary(testDb.db, '2026-11-26');
    expect(summary.reservedInGoalsKobo).toBe(500000);
    expect(summary.spendableKobo).toBe(1500000);
    expect(summary.safePerDayKobo).toBe(150000); // ₦1,500/day

    // Withdraw ₦2,000
    await addGoalContribution(testDb.db, {
      goalId,
      amountKobo: -200000,
      date: '2026-11-26',
    });

    const goals = await listGoals(testDb.db);
    expect(goals[0].savedAmount).toBe(300000);

    // Prevent over-withdrawal
    await expect(
      addGoalContribution(testDb.db, {
        goalId,
        amountKobo: -400000,
        date: '2026-11-26',
      })
    ).rejects.toThrow('Cannot withdraw more than saved in this goal.');

    // Deleting goal releases reserved cash back to spendable
    await deleteGoal(testDb.db, goalId);
    summary = await getBudgetSummary(testDb.db, '2026-11-26');
    expect(summary.reservedInGoalsKobo).toBe(0);
    expect(summary.spendableKobo).toBe(2000000);
  });

  it('supports custom categories, income logging with schedule update, and full reset', async () => {
    const customId = await createCategory(testDb.db, {
      name: 'Laundry',
      icon: 'shirt-outline',
      kind: 'expense',
    });
    const expId = await addExpense(testDb.db, {
      amountKobo: 50000,
      categoryId: customId,
      date: '2026-11-26',
    });

    await deleteCategory(testDb.db, customId);
    const txs = await listRecentTransactions(testDb.db);
    expect(txs.find((t) => t.id === expId)?.categoryId).toBeNull();

    await addIncome(testDb.db, {
      amountKobo: 1500000,
      source: 'Gig',
      date: '2026-11-26',
      nextIncomeDate: '2026-12-10',
    });

    const summary = await getBudgetSummary(testDb.db, '2026-11-26');
    expect(summary.schedule?.nextDate).toBe('2026-12-10');

    await resetAllData(testDb.db);
    expect(await isOnboardingCompleted(testDb.db)).toBe(false);
    expect(await listRecentTransactions(testDb.db)).toHaveLength(0);
  });
});
