import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import {
  getBudgetSummary,
  getLastExpenseCategoryId,
  isOnboardingCompleted,
  listCategories,
  listGoals,
  listRecentTransactions,
} from './repository';
import type { BudgetSummary, Category, Goal, Transaction } from '@/types/models';

interface BudgetSnapshot {
  onboardingCompleted: boolean;
  summary: BudgetSummary;
  recentTransactions: Transaction[];
  expenseCategories: Category[];
  incomeCategories: Category[];
  goals: Goal[];
  lastExpenseCategoryId: number | null;
}

interface BudgetContextValue extends BudgetSnapshot {
  loading: boolean;
  refresh: () => Promise<void>;
}

const EMPTY_SUMMARY: BudgetSummary = {
  totalIncomeKobo: 0,
  totalExpenseKobo: 0,
  balanceKobo: 0,
  reservedInGoalsKobo: 0,
  spendableKobo: 0,
  daysUntilNextIncome: 1,
  divisorDays: 1,
  safePerDayKobo: 0,
  schedule: null,
  isOvercommitted: false,
};

const INITIAL_SNAPSHOT: BudgetSnapshot = {
  onboardingCompleted: false,
  summary: EMPTY_SUMMARY,
  recentTransactions: [],
  expenseCategories: [],
  incomeCategories: [],
  goals: [],
  lastExpenseCategoryId: null,
};

async function loadBudgetSnapshot(db: SQLiteDatabase): Promise<BudgetSnapshot> {
  const [onboarded, summary, recentTransactions, allCategories, goals, lastCategoryId] =
    await Promise.all([
      isOnboardingCompleted(db),
      getBudgetSummary(db),
      listRecentTransactions(db, 40),
      listCategories(db),
      listGoals(db),
      getLastExpenseCategoryId(db),
    ]);

  const expenseCategories = allCategories.filter((c) => c.kind === 'expense');
  const incomeCategories = allCategories.filter((c) => c.kind === 'income');

  return {
    onboardingCompleted: onboarded,
    summary,
    recentTransactions,
    expenseCategories,
    incomeCategories,
    goals,
    lastExpenseCategoryId: lastCategoryId ?? expenseCategories[0]?.id ?? null,
  };
}

const BudgetContext = createContext<BudgetContextValue | null>(null);

export function BudgetStateProvider({ children }: { children: React.ReactNode }) {
  const db = useSQLiteContext();
  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<BudgetSnapshot>(INITIAL_SNAPSHOT);

  const refresh = useCallback(async () => {
    const next = await loadBudgetSnapshot(db);
    setSnapshot(next);
    setLoading(false);
  }, [db]);

  useEffect(() => {
    let active = true;
    loadBudgetSnapshot(db)
      .then((next) => {
        if (active) {
          setSnapshot(next);
          setLoading(false);
        }
      })
      .catch((err) => {
        console.error('Failed to load budget state:', err);
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [db]);

  return (
    <BudgetContext.Provider
      value={{
        loading,
        ...snapshot,
        refresh,
      }}
    >
      {children}
    </BudgetContext.Provider>
  );
}

export function useBudgetState(): BudgetContextValue {
  const ctx = useContext(BudgetContext);
  if (!ctx) {
    throw new Error('useBudgetState must be used inside BudgetStateProvider');
  }
  return ctx;
}
