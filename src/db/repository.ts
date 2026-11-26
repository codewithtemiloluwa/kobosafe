import type { SQLiteDatabase } from 'expo-sqlite';
import { calculateSafeToSpend } from '@/domain/budget';
import { getTodayISODate } from '@/domain/dates';
import { DATABASE_VERSION, DEFAULT_CATEGORIES, SCHEMA_V1_SQL } from './schema';
import type {
  BudgetSummary,
  Category,
  CategoryKind,
  Goal,
  GoalContribution,
  IncomeSchedule,
  Transaction,
  TransactionType,
} from '@/types/models';

const META_ONBOARDING_COMPLETED = 'onboarding_completed';
const META_LAST_EXPENSE_CATEGORY_ID = 'last_expense_category_id';

export async function migrateDbIfNeeded(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA foreign_keys = ON;');

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const currentVersion = row?.user_version ?? 0;

  if (currentVersion >= DATABASE_VERSION) {
    return;
  }

  if (currentVersion === 0) {
    await db.execAsync(SCHEMA_V1_SQL);
    await seedDefaultCategories(db);
  }

  await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
}

async function seedDefaultCategories(db: SQLiteDatabase): Promise<void> {
  const now = new Date().toISOString();
  for (const cat of DEFAULT_CATEGORIES) {
    await db.runAsync(
      `INSERT OR IGNORE INTO categories (name, icon, kind, is_default, created_at)
       VALUES (?, ?, ?, 1, ?)`,
      cat.name,
      cat.icon,
      cat.kind,
      now
    );
  }
}

export async function isOnboardingCompleted(db: SQLiteDatabase): Promise<boolean> {
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    META_ONBOARDING_COMPLETED
  );
  return row?.value === '1';
}

export interface CompleteOnboardingInput {
  currentBalanceKobo: number;
  expectedIncomeKobo: number;
  nextIncomeDate: string;
  incomeSource: string;
  todayISO?: string;
}

export async function completeOnboarding(
  db: SQLiteDatabase,
  input: CompleteOnboardingInput
): Promise<void> {
  const todayISO = input.todayISO ?? getTodayISODate();
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    if (input.currentBalanceKobo > 0) {
      const cat = await db.getFirstAsync<{ id: number }>(
        `SELECT id FROM categories WHERE kind = 'income' AND name = ? LIMIT 1`,
        input.incomeSource
      );
      await db.runAsync(
        `INSERT INTO transactions (type, amount, category_id, note, date, created_at)
         VALUES ('income', ?, ?, ?, ?, ?)`,
        Math.trunc(input.currentBalanceKobo),
        cat?.id ?? null,
        'Starting balance',
        todayISO,
        now
      );
    }

    await db.runAsync('DELETE FROM income_schedules');
    await db.runAsync(
      `INSERT INTO income_schedules (expected_amount, next_date, source, updated_at)
       VALUES (?, ?, ?, ?)`,
      Math.trunc(input.expectedIncomeKobo),
      input.nextIncomeDate,
      input.incomeSource,
      now
    );

    await db.runAsync(
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, '1')`,
      META_ONBOARDING_COMPLETED
    );
  });
}

export async function getLastExpenseCategoryId(db: SQLiteDatabase): Promise<number | null> {
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    META_LAST_EXPENSE_CATEGORY_ID
  );
  if (!row) {
    return null;
  }
  const parsed = Number(row.value);
  return Number.isInteger(parsed) ? parsed : null;
}

async function getRawBalanceTotals(db: SQLiteDatabase): Promise<{
  totalIncomeKobo: number;
  totalExpenseKobo: number;
  balanceKobo: number;
}> {
  const totals = await db.getFirstAsync<{
    totalIncome: number | null;
    totalExpense: number | null;
  }>(
    `SELECT
       COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS totalIncome,
       COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS totalExpense
     FROM transactions`
  );

  const totalIncomeKobo = totals?.totalIncome ?? 0;
  const totalExpenseKobo = totals?.totalExpense ?? 0;
  return {
    totalIncomeKobo,
    totalExpenseKobo,
    balanceKobo: totalIncomeKobo - totalExpenseKobo,
  };
}

export async function getIncomeSchedule(db: SQLiteDatabase): Promise<IncomeSchedule | null> {
  const row = await db.getFirstAsync<IncomeSchedule>(
    `SELECT
       id,
       expected_amount AS expectedAmount,
       next_date AS nextDate,
       source,
       updated_at AS updatedAt
     FROM income_schedules
     ORDER BY id DESC
     LIMIT 1`
  );
  return row ?? null;
}

export async function upsertIncomeSchedule(
  db: SQLiteDatabase,
  input: { expectedAmountKobo: number; nextDate: string; source: string }
): Promise<void> {
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM income_schedules');
    await db.runAsync(
      `INSERT INTO income_schedules (expected_amount, next_date, source, updated_at)
       VALUES (?, ?, ?, ?)`,
      Math.trunc(input.expectedAmountKobo),
      input.nextDate,
      input.source.trim() || 'Allowance',
      now
    );
  });
}

export async function getBudgetSummary(
  db: SQLiteDatabase,
  todayISO: string = getTodayISODate()
): Promise<BudgetSummary> {
  const [balanceTotals, reservedRow, schedule] = await Promise.all([
    getRawBalanceTotals(db),
    db.getFirstAsync<{ reserved: number | null }>(
      'SELECT COALESCE(SUM(amount), 0) AS reserved FROM goal_contributions'
    ),
    getIncomeSchedule(db),
  ]);

  const reservedInGoalsKobo = reservedRow?.reserved ?? 0;
  const safe = calculateSafeToSpend({
    balanceKobo: balanceTotals.balanceKobo,
    reservedInGoalsKobo,
    nextIncomeDateISO: schedule?.nextDate ?? null,
    todayISO,
  });

  return {
    ...balanceTotals,
    reservedInGoalsKobo,
    ...safe,
    schedule,
  };
}

export async function listCategories(
  db: SQLiteDatabase,
  kind?: CategoryKind
): Promise<Category[]> {
  const query = kind
    ? `SELECT id, name, icon, kind, is_default AS isDefaultRaw, created_at AS createdAt
       FROM categories
       WHERE kind = ?
       ORDER BY is_default DESC, id ASC`
    : `SELECT id, name, icon, kind, is_default AS isDefaultRaw, created_at AS createdAt
       FROM categories
       ORDER BY kind ASC, is_default DESC, id ASC`;

  const rows = kind
    ? await db.getAllAsync<{
        id: number;
        name: string;
        icon: string;
        kind: CategoryKind;
        isDefaultRaw: number;
        createdAt: string;
      }>(query, kind)
    : await db.getAllAsync<{
        id: number;
        name: string;
        icon: string;
        kind: CategoryKind;
        isDefaultRaw: number;
        createdAt: string;
      }>(query);

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    icon: row.icon,
    kind: row.kind,
    isDefault: row.isDefaultRaw === 1,
    createdAt: row.createdAt,
  }));
}

export async function createCategory(
  db: SQLiteDatabase,
  input: { name: string; icon: string; kind: CategoryKind }
): Promise<number> {
  const trimmed = input.name.trim();
  if (!trimmed) {
    throw new Error('Category name is required.');
  }
  const now = new Date().toISOString();
  const result = await db.runAsync(
    `INSERT INTO categories (name, icon, kind, is_default, created_at)
     VALUES (?, ?, ?, 0, ?)`,
    trimmed,
    input.icon,
    input.kind,
    now
  );
  return result.lastInsertRowId;
}

export async function deleteCategory(db: SQLiteDatabase, categoryId: number): Promise<void> {
  await db.runAsync('DELETE FROM categories WHERE id = ? AND is_default = 0', categoryId);
}

export async function listRecentTransactions(
  db: SQLiteDatabase,
  limit: number = 30
): Promise<Transaction[]> {
  return db.getAllAsync<Transaction>(
    `SELECT
       t.id,
       t.type,
       t.amount,
       t.category_id AS categoryId,
       c.name AS categoryName,
       c.icon AS categoryIcon,
       t.note,
       t.date,
       t.created_at AS createdAt
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id
     ORDER BY t.date DESC, t.id DESC
     LIMIT ?`,
    limit
  );
}

export async function getTransactionById(
  db: SQLiteDatabase,
  id: number
): Promise<Transaction | null> {
  const row = await db.getFirstAsync<Transaction>(
    `SELECT
       t.id,
       t.type,
       t.amount,
       t.category_id AS categoryId,
       c.name AS categoryName,
       c.icon AS categoryIcon,
       t.note,
       t.date,
       t.created_at AS createdAt
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id
     WHERE t.id = ?`,
    id
  );
  return row ?? null;
}

export async function addExpense(
  db: SQLiteDatabase,
  input: { amountKobo: number; categoryId: number; note?: string; date?: string }
): Promise<number> {
  const amount = Math.trunc(input.amountKobo);
  if (amount <= 0) {
    throw new Error('Expense amount must be greater than zero.');
  }
  const date = input.date ?? getTodayISODate();
  const note = (input.note ?? '').trim();
  const now = new Date().toISOString();

  let insertedId = 0;
  await db.withTransactionAsync(async () => {
    const result = await db.runAsync(
      `INSERT INTO transactions (type, amount, category_id, note, date, created_at)
       VALUES ('expense', ?, ?, ?, ?, ?)`,
      amount,
      input.categoryId,
      note,
      date,
      now
    );
    insertedId = result.lastInsertRowId;

    await db.runAsync(
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)`,
      META_LAST_EXPENSE_CATEGORY_ID,
      String(input.categoryId)
    );
  });

  return insertedId;
}

export async function addIncome(
  db: SQLiteDatabase,
  input: {
    amountKobo: number;
    source: string;
    note?: string;
    date?: string;
    nextIncomeDate?: string;
    expectedNextAmountKobo?: number;
  }
): Promise<number> {
  const amount = Math.trunc(input.amountKobo);
  if (amount <= 0) {
    throw new Error('Income amount must be greater than zero.');
  }
  const date = input.date ?? getTodayISODate();
  const note = (input.note ?? '').trim();
  const source = input.source.trim() || 'Allowance';
  const now = new Date().toISOString();

  let insertedId = 0;
  await db.withTransactionAsync(async () => {
    const cat = await db.getFirstAsync<{ id: number }>(
      `SELECT id FROM categories WHERE kind = 'income' AND name = ? LIMIT 1`,
      source
    );
    const fallbackCat =
      cat ??
      (await db.getFirstAsync<{ id: number }>(
        `SELECT id FROM categories WHERE kind = 'income' ORDER BY id ASC LIMIT 1`
      ));

    const result = await db.runAsync(
      `INSERT INTO transactions (type, amount, category_id, note, date, created_at)
       VALUES ('income', ?, ?, ?, ?, ?)`,
      amount,
      fallbackCat?.id ?? null,
      note || source,
      date,
      now
    );
    insertedId = result.lastInsertRowId;

    if (input.nextIncomeDate) {
      await db.runAsync('DELETE FROM income_schedules');
      await db.runAsync(
        `INSERT INTO income_schedules (expected_amount, next_date, source, updated_at)
         VALUES (?, ?, ?, ?)`,
        Math.trunc(input.expectedNextAmountKobo ?? amount),
        input.nextIncomeDate,
        source,
        now
      );
    }
  });

  return insertedId;
}

export async function adjustBalance(
  db: SQLiteDatabase,
  targetBalanceKobo: number,
  todayISO: string = getTodayISODate()
): Promise<void> {
  const target = Math.trunc(targetBalanceKobo);
  if (target < 0) {
    throw new Error('Balance cannot be negative.');
  }
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    const { balanceKobo } = await getRawBalanceTotals(db);
    const diff = target - balanceKobo;
    if (diff === 0) {
      return;
    }

    const type: TransactionType = diff > 0 ? 'income' : 'expense';
    const fallbackCategoryName = diff > 0 ? 'Other' : 'Misc';
    const cat = await db.getFirstAsync<{ id: number }>(
      `SELECT id FROM categories WHERE kind = ? AND name = ? LIMIT 1`,
      type,
      fallbackCategoryName
    );

    await db.runAsync(
      `INSERT INTO transactions (type, amount, category_id, note, date, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      type,
      Math.abs(diff),
      cat?.id ?? null,
      'Balance correction',
      todayISO,
      now
    );
  });
}

export async function updateTransaction(
  db: SQLiteDatabase,
  id: number,
  patch: {
    type: TransactionType;
    amountKobo: number;
    categoryId: number | null;
    note: string;
    date: string;
  }
): Promise<void> {
  const amount = Math.trunc(patch.amountKobo);
  if (amount <= 0) {
    throw new Error('Amount must be greater than zero.');
  }

  await db.runAsync(
    `UPDATE transactions
     SET type = ?, amount = ?, category_id = ?, note = ?, date = ?
     WHERE id = ?`,
    patch.type,
    amount,
    patch.categoryId,
    patch.note.trim(),
    patch.date,
    id
  );
}

export async function deleteTransaction(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM transactions WHERE id = ?', id);
}

export async function listGoals(db: SQLiteDatabase): Promise<Goal[]> {
  return db.getAllAsync<Goal>(
    `SELECT
       id,
       name,
       target_amount AS targetAmount,
       target_date AS targetDate,
       saved_amount AS savedAmount,
       created_at AS createdAt
     FROM goals
     ORDER BY id DESC`
  );
}

export async function getGoalById(db: SQLiteDatabase, goalId: number): Promise<Goal | null> {
  const row = await db.getFirstAsync<Goal>(
    `SELECT
       id,
       name,
       target_amount AS targetAmount,
       target_date AS targetDate,
       saved_amount AS savedAmount,
       created_at AS createdAt
     FROM goals
     WHERE id = ?`,
    goalId
  );
  return row ?? null;
}

export async function listGoalContributions(
  db: SQLiteDatabase,
  goalId: number
): Promise<GoalContribution[]> {
  return db.getAllAsync<GoalContribution>(
    `SELECT
       id,
       goal_id AS goalId,
       amount,
       date,
       created_at AS createdAt
     FROM goal_contributions
     WHERE goal_id = ?
     ORDER BY date DESC, id DESC`,
    goalId
  );
}

export async function createGoal(
  db: SQLiteDatabase,
  input: { name: string; targetAmountKobo: number; targetDate?: string | null }
): Promise<number> {
  const trimmed = input.name.trim();
  const target = Math.trunc(input.targetAmountKobo);
  if (!trimmed) {
    throw new Error('Goal name is required.');
  }
  if (target <= 0) {
    throw new Error('Target amount must be greater than zero.');
  }
  const now = new Date().toISOString();
  const result = await db.runAsync(
    `INSERT INTO goals (name, target_amount, target_date, saved_amount, created_at)
     VALUES (?, ?, ?, 0, ?)`,
    trimmed,
    target,
    input.targetDate || null,
    now
  );
  return result.lastInsertRowId;
}

export async function updateGoal(
  db: SQLiteDatabase,
  goalId: number,
  patch: { name: string; targetAmountKobo: number; targetDate: string | null }
): Promise<void> {
  const trimmed = patch.name.trim();
  const target = Math.trunc(patch.targetAmountKobo);
  if (!trimmed) {
    throw new Error('Goal name is required.');
  }
  if (target <= 0) {
    throw new Error('Target amount must be greater than zero.');
  }
  await db.runAsync(
    `UPDATE goals SET name = ?, target_amount = ?, target_date = ? WHERE id = ?`,
    trimmed,
    target,
    patch.targetDate || null,
    goalId
  );
}

export async function deleteGoal(db: SQLiteDatabase, goalId: number): Promise<void> {
  await db.runAsync('DELETE FROM goals WHERE id = ?', goalId);
}

async function syncGoalSavedAmount(db: SQLiteDatabase, goalId: number): Promise<void> {
  await db.runAsync(
    `UPDATE goals
     SET saved_amount = COALESCE((SELECT SUM(amount) FROM goal_contributions WHERE goal_id = ?), 0)
     WHERE id = ?`,
    goalId,
    goalId
  );
}

export async function addGoalContribution(
  db: SQLiteDatabase,
  input: { goalId: number; amountKobo: number; date?: string }
): Promise<number> {
  const amount = Math.trunc(input.amountKobo);
  if (amount === 0) {
    throw new Error('Contribution amount cannot be zero.');
  }
  const date = input.date ?? getTodayISODate();
  const now = new Date().toISOString();

  let insertedId = 0;
  await db.withTransactionAsync(async () => {
    const goal = await db.getFirstAsync<{ savedAmount: number }>(
      'SELECT saved_amount AS savedAmount FROM goals WHERE id = ?',
      input.goalId
    );
    if (!goal) {
      throw new Error('Goal not found.');
    }
    if (amount < 0 && Math.abs(amount) > goal.savedAmount) {
      throw new Error('Cannot withdraw more than saved in this goal.');
    }

    const result = await db.runAsync(
      `INSERT INTO goal_contributions (goal_id, amount, date, created_at)
       VALUES (?, ?, ?, ?)`,
      input.goalId,
      amount,
      date,
      now
    );
    insertedId = result.lastInsertRowId;
    await syncGoalSavedAmount(db, input.goalId);
  });

  return insertedId;
}

export async function deleteGoalContribution(
  db: SQLiteDatabase,
  contributionId: number
): Promise<void> {
  await db.withTransactionAsync(async () => {
    const row = await db.getFirstAsync<{ goalId: number }>(
      'SELECT goal_id AS goalId FROM goal_contributions WHERE id = ?',
      contributionId
    );
    if (!row) {
      return;
    }
    await db.runAsync('DELETE FROM goal_contributions WHERE id = ?', contributionId);
    await syncGoalSavedAmount(db, row.goalId);
  });
}

export async function resetAllData(db: SQLiteDatabase): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM goal_contributions');
    await db.runAsync('DELETE FROM goals');
    await db.runAsync('DELETE FROM transactions');
    await db.runAsync('DELETE FROM income_schedules');
    await db.runAsync('DELETE FROM app_meta');
    await db.runAsync('DELETE FROM categories WHERE is_default = 0');
  });
  await seedDefaultCategories(db);
}
