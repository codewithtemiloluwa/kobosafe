export type TransactionType = 'income' | 'expense';

export type CategoryKind = 'expense' | 'income';

export type IncomeSource = 'Allowance' | 'Gig' | 'Gift' | 'Other';

export interface Category {
  id: number;
  name: string;
  icon: string;
  kind: CategoryKind;
  isDefault: boolean;
  createdAt: string;
}

export interface Transaction {
  id: number;
  type: TransactionType;
  /** Integer amount in kobo (100 kobo = 1 Naira) */
  amount: number;
  categoryId: number | null;
  categoryName: string | null;
  categoryIcon: string | null;
  note: string;
  /** Local ISO calendar date: YYYY-MM-DD */
  date: string;
  createdAt: string;
}

export interface Goal {
  id: number;
  name: string;
  /** Integer target amount in kobo */
  targetAmount: number;
  /** Optional local ISO calendar date: YYYY-MM-DD */
  targetDate: string | null;
  /** Integer saved amount in kobo */
  savedAmount: number;
  createdAt: string;
}

export interface GoalContribution {
  id: number;
  goalId: number;
  /** Integer amount in kobo; negative represents a withdrawal */
  amount: number;
  /** Local ISO calendar date: YYYY-MM-DD */
  date: string;
  createdAt: string;
}

export interface IncomeSchedule {
  id: number;
  /** Integer expected amount in kobo */
  expectedAmount: number;
  /** Local ISO calendar date: YYYY-MM-DD */
  nextDate: string;
  source: string;
  updatedAt: string;
}

export interface BudgetSummary {
  totalIncomeKobo: number;
  totalExpenseKobo: number;
  balanceKobo: number;
  reservedInGoalsKobo: number;
  spendableKobo: number;
  daysUntilNextIncome: number;
  divisorDays: number;
  safePerDayKobo: number;
  schedule: IncomeSchedule | null;
  isOvercommitted: boolean;
}
