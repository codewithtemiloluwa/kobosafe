import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSQLiteContext } from 'expo-sqlite';
import { useRouter } from 'expo-router';
import { AmountKeypad } from '@/components/AmountKeypad';
import { DateSelector } from '@/components/DateSelector';
import { useBudgetState } from '@/db/BudgetProvider';
import { addExpense } from '@/db/repository';
import { formatShortDate, getTodayISODate } from '@/domain/dates';
import { formatNaira, nairaInputToKobo } from '@/domain/money';
import { Colors, MIN_TAP_HEIGHT, Radii, Spacing } from '@/theme/tokens';

export default function AddExpenseScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { expenseCategories, lastExpenseCategoryId, summary, refresh } = useBudgetState();

  const [amountInput, setAmountInput] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [dateISO, setDateISO] = useState(() => getTodayISODate());
  const [note, setNote] = useState('');
  const [showExtras, setShowExtras] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const effectiveCategoryId =
    selectedCategoryId ?? lastExpenseCategoryId ?? expenseCategories[0]?.id ?? null;

  const parsedKobo = nairaInputToKobo(amountInput) ?? 0;

  const handleSave = async () => {
    if (parsedKobo <= 0) {
      setError('Enter an amount greater than ₦0.');
      return;
    }
    if (!effectiveCategoryId) {
      setError('Pick a category.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await addExpense(db, {
        amountKobo: parsedKobo,
        categoryId: effectiveCategoryId,
        note,
        date: dateISO,
      });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await refresh();
      router.back();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save expense.');
      setSaving(false);
    }
  };

  const formattedDisplay = amountInput
    ? `₦${amountInput.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`
    : '₦0';

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          style={styles.closeBtn}
          onPress={() => router.back()}
        >
          <Ionicons name="close" size={24} color={Colors.textPrimary} />
        </Pressable>
        <Text style={styles.screenTitle}>Add Expense</Text>
        <Pressable
          accessibilityRole="button"
          style={styles.extraToggle}
          onPress={() => setShowExtras((prev) => !prev)}
        >
          <Ionicons name="options-outline" size={18} color={Colors.primary} />
          <Text style={styles.extraToggleText}>{formatShortDate(dateISO)}</Text>
        </Pressable>
      </View>

      <View style={styles.amountHeader}>
        <Text style={styles.amountText} numberOfLines={1} adjustsFontSizeToFit>
          {formattedDisplay}
        </Text>
        <Text style={styles.safeContext}>
          Daily limit now: {formatNaira(summary.safePerDayKobo)}
        </Text>
      </View>

      {showExtras && (
        <View style={styles.extrasCard}>
          <DateSelector value={dateISO} onChange={setDateISO} mode="past" label="Date" />
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Optional note (e.g. Jollof & chicken)"
            placeholderTextColor={Colors.textMuted}
            style={styles.noteInput}
            maxLength={80}
          />
        </View>
      )}

      <View style={styles.categorySection}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryRow}
        >
          {expenseCategories.map((cat) => {
            const active = cat.id === effectiveCategoryId;
            return (
              <Pressable
                key={cat.id}
                accessibilityRole="button"
                style={[styles.catChip, active && styles.catChipActive]}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setSelectedCategoryId(cat.id);
                  setError(null);
                }}
              >
                <Ionicons
                  name={cat.icon as keyof typeof Ionicons.glyphMap}
                  size={17}
                  color={active ? Colors.primaryTextOnColor : Colors.textPrimary}
                />
                <Text style={[styles.catText, active && styles.catTextActive]}>{cat.name}</Text>
              </Pressable>
            );
          })}

          <Pressable
            accessibilityRole="button"
            style={styles.manageChip}
            onPress={() => router.push('/categories')}
          >
            <Ionicons name="add-circle-outline" size={17} color={Colors.primary} />
            <Text style={styles.manageChipText}>Custom</Text>
          </Pressable>
        </ScrollView>
      </View>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <View style={styles.keypadWrap}>
        <AmountKeypad
          value={amountInput}
          onChange={(next) => {
            setAmountInput(next);
            setError(null);
          }}
        />
      </View>

      <View style={styles.footer}>
        <Pressable
          accessibilityRole="button"
          style={[
            styles.saveBtn,
            (parsedKobo <= 0 || saving) && styles.saveBtnDisabled,
          ]}
          onPress={handleSave}
          disabled={saving}
        >
          <Ionicons name="checkmark-circle" size={22} color={Colors.primaryTextOnColor} />
          <Text style={styles.saveBtnText}>
            {saving ? 'Saving...' : parsedKobo > 0 ? `Save ${formatNaira(parsedKobo)}` : 'Save Expense'}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
  },
  closeBtn: {
    width: MIN_TAP_HEIGHT,
    height: MIN_TAP_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.pill,
  },
  screenTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  extraToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: Spacing.md,
    minHeight: 38,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  extraToggleText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
  },
  amountHeader: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    gap: 4,
  },
  amountText: {
    fontSize: 44,
    fontWeight: '900',
    color: Colors.textPrimary,
  },
  safeContext: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  extrasCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  noteInput: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    fontSize: 14,
    color: Colors.textPrimary,
    backgroundColor: Colors.background,
  },
  categorySection: {
    marginBottom: Spacing.sm,
  },
  categoryRow: {
    gap: Spacing.sm,
    paddingVertical: 4,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  catChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  catText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  catTextActive: {
    color: Colors.primaryTextOnColor,
  },
  manageChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 44,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.primary,
    backgroundColor: Colors.surface,
  },
  manageChipText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.primary,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.danger,
    textAlign: 'center',
    marginBottom: Spacing.xs,
  },
  keypadWrap: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  footer: {
    paddingTop: Spacing.md,
  },
  saveBtn: {
    minHeight: 56,
    borderRadius: Radii.lg,
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  saveBtnDisabled: {
    opacity: 0.55,
  },
  saveBtnText: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.primaryTextOnColor,
  },
});
