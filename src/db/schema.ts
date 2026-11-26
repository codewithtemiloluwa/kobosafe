import type { CategoryKind } from '@/types/models';

export const DATABASE_NAME = 'kobosafe.db';
export const DATABASE_VERSION = 1;

export interface DefaultCategorySeed {
  name: string;
  icon: string;
  kind: CategoryKind;
}

export const DEFAULT_CATEGORIES: DefaultCategorySeed[] = [
  // Expense categories (F8 defaults)
  { name: 'Food', icon: 'fast-food-outline', kind: 'expense' },
  { name: 'Transport', icon: 'bus-outline', kind: 'expense' },
  { name: 'Data', icon: 'wifi-outline', kind: 'expense' },
  { name: 'Hostel', icon: 'bed-outline', kind: 'expense' },
  { name: 'Books', icon: 'book-outline', kind: 'expense' },
  { name: 'Airtime', icon: 'call-outline', kind: 'expense' },
  { name: 'Misc', icon: 'ellipsis-horizontal-circle-outline', kind: 'expense' },
  // Income categories / sources (F2)
  { name: 'Allowance', icon: 'wallet-outline', kind: 'income' },
  { name: 'Gig', icon: 'briefcase-outline', kind: 'income' },
  { name: 'Gift', icon: 'gift-outline', kind: 'income' },
  { name: 'Other', icon: 'cash-outline', kind: 'income' },
];

export const SCHEMA_V1_SQL = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  icon TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('expense', 'income')),
  is_default INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  UNIQUE(name, kind)
);

CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
  amount INTEGER NOT NULL CHECK(amount > 0),
  category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  note TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_type ON transactions(type);

CREATE TABLE IF NOT EXISTS goals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  target_amount INTEGER NOT NULL CHECK(target_amount > 0),
  target_date TEXT,
  saved_amount INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS goal_contributions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  goal_id INTEGER NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL CHECK(amount != 0),
  date TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_goal_contributions_goal_id ON goal_contributions(goal_id, id DESC);

CREATE TABLE IF NOT EXISTS income_schedules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  expected_amount INTEGER NOT NULL CHECK(expected_amount >= 0),
  next_date TEXT NOT NULL,
  source TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;
