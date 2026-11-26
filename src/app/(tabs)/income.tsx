import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSQLiteContext } from 'expo-sqlite';
import { useRouter } from 'expo-router';
import { DateSelector } from '@/components/DateSelector';
import { useBudgetState } from '@/db/BudgetProvider';
import { addIncome, upsertIncomeSchedule } from '@/db/repository';
import { addDaysToISODate, formatShortDate, getTodayISODate } from '@/domain/dates';
import { formatNaira, koboToInputString, nairaInputToKobo } from '@/domain/money';
import { Colors, MIN_TAP_HEIGHT, Radii, Spacing } from '@/theme/tokens';
import type { IncomeSource } from '@/types/models';

const SOURCES: IncomeSource[] = ['Allowance', 'Gig', 'Gift', 'Other'];

export default function IncomeScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { summary, recentTransactions, refresh } = useBudgetState();

  // Spending window editor state
  const [editingWindow, setEditingWindow] = useState(false);
  const [scheduleAmount, setScheduleAmount] = useState('');
  const [scheduleDate, setScheduleDate] = useState(() =>
    addDaysToISODate(getTodayISODate(), 14)
  );
  const [scheduleSource, setScheduleSource] = useState<string>('Allowance');

  // Log received income form state
  const [amountInput, setAmountInput] = useState('');
  const [source, setSource] = useState<IncomeSource>('Allowance');
  const [receivedDate, setReceivedDate] = useState(() => getTodayISODate());
  const [note, setNote] = useState('');
  const [alsoUpdateWindow, setAlsoUpdateWindow] = useState(true);
  const [nextWindowDate, setNextWindowDate] = useState(() =>
    addDaysToISODate(getTodayISODate(), 30)
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const openOrToggleWindowEditor = () => {
    if (!editingWindow && summary.schedule) {
      setScheduleAmount(
        summary.schedule.expectedAmount > 0
          ? koboToInputString(summary.schedule.expectedAmount)
          : ''
      );
      setScheduleDate(summary.schedule.nextDate);
      setScheduleSource(summary.schedule.source);
    }
    setEditingWindow((prev) => !prev);
  };

  const incomeEntries = recentTransactions.filter((t) => t.type === 'income');

  const handleSaveWindow = async () => {
    const kobo = nairaInputToKobo(scheduleAmount === '' ? '0' : scheduleAmount);
    if (kobo === null) {
      setError('Enter a valid expected amount (or 0).');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await upsertIncomeSchedule(db, {
        expectedAmountKobo: kobo,
        nextDate: scheduleDate,
        source: scheduleSource,
      });
      await refresh();
      setEditingWindow(false);
      setFeedback('Spending window updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update schedule.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogIncome = async () => {
    const kobo = nairaInputToKobo(amountInput);
    if (kobo === null || kobo <= 0) {
      setError('Enter an income amount greater than ₦0.');
      return;
    }
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      await addIncome(db, {
        amountKobo: kobo,
        source,
        note,
        date: receivedDate,
        nextIncomeDate: alsoUpdateWindow ? nextWindowDate : undefined,
        expectedNextAmountKobo: alsoUpdateWindow ? kobo : undefined,
      });
      await refresh();
      setAmountInput('');
      setNote('');
      setFeedback(`Logged ${formatNaira(kobo)} (${source}). Safe-to-spend updated.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to log income.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.cardEyebrow}>SPENDING WINDOW</Text>
              <Text style={styles.cardTitle}>
                {summary.schedule
                  ? `${summary.schedule.source} · ${formatShortDate(summary.schedule.nextDate)}`
                  : 'No next income date set'}
              </Text>
              <Text style={styles.cardSub}>
                {summary.daysUntilNextIncome <= 0
                  ? 'Due today or overdue (dividing by 1 day)'
                  : `${summary.daysUntilNextIncome} ${
                      summary.daysUntilNextIncome === 1 ? 'day' : 'days'
                    } remaining`}
                {summary.schedule && summary.schedule.expectedAmount > 0
                  ? ` · Expecting ${formatNaira(summary.schedule.expectedAmount)}`
                  : ''}
              </Text>
            </View>

            <Pressable
              style={styles.editWindowBtn}
              onPress={openOrToggleWindowEditor}
            >
              <Text style={styles.editWindowText}>{editingWindow ? 'Cancel' : 'Edit'}</Text>
            </Pressable>
          </View>

          {editingWindow && (
            <View style={styles.editWindowBox}>
              <Text style={styles.label}>Source</Text>
              <View style={styles.chipRow}>
                {SOURCES.map((src) => {
                  const active = scheduleSource === src;
                  return (
                    <Pressable
                      key={src}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => setScheduleSource(src)}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{src}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.label}>Expected Amount</Text>
              <View style={styles.inputRow}>
                <Text style={styles.currency}>₦</Text>
                <TextInput
                  value={scheduleAmount}
                  onChangeText={setScheduleAmount}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={Colors.textMuted}
                  style={styles.input}
                />
              </View>

              <DateSelector
                label="Next Expected Date"
                mode="future"
                value={scheduleDate}
                onChange={setScheduleDate}
              />

              <Pressable
                style={[styles.primaryBtn, saving && styles.disabled]}
                onPress={handleSaveWindow}
                disabled={saving}
              >
                <Text style={styles.primaryBtnText}>Save Spending Window</Text>
              </Pressable>
            </View>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Log Money Received</Text>

          <View style={styles.chipRow}>
            {SOURCES.map((src) => {
              const active = source === src;
              return (
                <Pressable
                  key={src}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => setSource(src)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{src}</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.inputRow}>
            <Text style={styles.currency}>₦</Text>
            <TextInput
              value={amountInput}
              onChangeText={(t) => {
                setAmountInput(t);
                setError(null);
              }}
              keyboardType="decimal-pad"
              placeholder="Amount received"
              placeholderTextColor={Colors.textMuted}
              style={styles.input}
            />
          </View>

          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Note (optional, e.g. Monthly upkeep)"
            placeholderTextColor={Colors.textMuted}
            style={styles.noteInput}
            maxLength={80}
          />

          <DateSelector
            label="Received Date"
            mode="past"
            value={receivedDate}
            onChange={setReceivedDate}
          />

          <View style={styles.switchRow}>
            <View style={styles.switchTextWrap}>
              <Text style={styles.switchTitle}>Set next expected income date</Text>
              <Text style={styles.switchSub}>Reset your daily spending window from today</Text>
            </View>
            <Switch
              value={alsoUpdateWindow}
              onValueChange={setAlsoUpdateWindow}
              trackColor={{ false: Colors.border, true: Colors.primarySoft }}
              thumbColor={alsoUpdateWindow ? Colors.primary : Colors.surface}
            />
          </View>

          {alsoUpdateWindow && (
            <DateSelector
              label="Next Income Expected On"
              mode="future"
              value={nextWindowDate}
              onChange={setNextWindowDate}
            />
          )}

          {error ? <Text style={styles.errorText}>{error}</Text> : null}
          {feedback ? <Text style={styles.feedbackText}>{feedback}</Text> : null}

          <Pressable
            style={[styles.primaryBtn, saving && styles.disabled]}
            onPress={handleLogIncome}
            disabled={saving}
          >
            <Ionicons name="add-circle-outline" size={20} color={Colors.primaryTextOnColor} />
            <Text style={styles.primaryBtnText}>{saving ? 'Saving...' : 'Save Income'}</Text>
          </Pressable>
        </View>

        <View style={styles.historyBlock}>
          <Text style={styles.sectionTitle}>Recent Income</Text>
          {incomeEntries.length === 0 ? (
            <Text style={styles.emptyText}>No income entries recorded yet.</Text>
          ) : (
            incomeEntries.map((item) => (
              <Pressable
                key={item.id}
                style={styles.historyRow}
                onPress={() =>
                  router.push({
                    pathname: '/edit-transaction/[id]',
                    params: { id: String(item.id) },
                  })
                }
              >
                <View style={styles.flex}>
                  <Text style={styles.historyTitle}>
                    {item.categoryName || 'Income'}
                    {item.note ? ` · ${item.note}` : ''}
                  </Text>
                  <Text style={styles.historyDate}>{formatShortDate(item.date)}</Text>
                </View>
                <Text style={styles.historyAmt}>{formatNaira(item.amount, { signed: true })}</Text>
              </Pressable>
            ))
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  cardEyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: Colors.primary,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginTop: 2,
  },
  cardSub: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginTop: 2,
  },
  editWindowBtn: {
    paddingHorizontal: Spacing.md,
    minHeight: 38,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editWindowText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
  },
  editWindowBox: {
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
    paddingTop: Spacing.md,
    gap: Spacing.md,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  chip: {
    paddingHorizontal: Spacing.md,
    minHeight: 40,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  chipTextActive: {
    color: Colors.primaryTextOnColor,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    minHeight: 52,
    backgroundColor: Colors.background,
  },
  currency: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.primary,
    marginRight: Spacing.xs,
  },
  input: {
    flex: 1,
    fontSize: 20,
    fontWeight: '800',
    color: Colors.textPrimary,
    paddingVertical: Spacing.sm,
  },
  noteInput: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    fontSize: 14,
    color: Colors.textPrimary,
    backgroundColor: Colors.background,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  switchTextWrap: {
    flex: 1,
  },
  switchTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  switchSub: {
    fontSize: 12,
    color: Colors.textMuted,
  },
  primaryBtn: {
    minHeight: MIN_TAP_HEIGHT + 4,
    borderRadius: Radii.md,
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  disabled: {
    opacity: 0.6,
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.primaryTextOnColor,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.danger,
  },
  feedbackText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.success,
  },
  historyBlock: {
    gap: Spacing.sm,
  },
  emptyText: {
    fontSize: 14,
    color: Colors.textMuted,
  },
  historyRow: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 58,
  },
  historyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  historyDate: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 2,
  },
  historyAmt: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.success,
  },
});
