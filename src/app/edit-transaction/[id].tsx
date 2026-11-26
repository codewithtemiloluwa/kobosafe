import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSQLiteContext } from 'expo-sqlite';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { DateSelector } from '@/components/DateSelector';
import { useBudgetState } from '@/db/BudgetProvider';
import {
  deleteTransaction,
  getTransactionById,
  updateTransaction,
} from '@/db/repository';
import { koboToInputString, nairaInputToKobo } from '@/domain/money';
import { Colors, MIN_TAP_HEIGHT, Radii, Spacing } from '@/theme/tokens';
import type { TransactionType } from '@/types/models';

export default function EditTransactionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const txId = Number(id);
  const db = useSQLiteContext();
  const router = useRouter();
  const { expenseCategories, incomeCategories, refresh } = useBudgetState();

  const [loading, setLoading] = useState(true);
  const [type, setType] = useState<TransactionType>('expense');
  const [amountInput, setAmountInput] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [dateISO, setDateISO] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      if (!Number.isInteger(txId)) {
        setLoading(false);
        return;
      }
      const tx = await getTransactionById(db, txId);
      if (mounted && tx) {
        setType(tx.type);
        setAmountInput(koboToInputString(tx.amount));
        setCategoryId(tx.categoryId);
        setNote(tx.note);
        setDateISO(tx.date);
      }
      if (mounted) {
        setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [db, txId]);

  const categories = type === 'expense' ? expenseCategories : incomeCategories;

  const handleSave = async () => {
    const kobo = nairaInputToKobo(amountInput);
    if (kobo === null || kobo <= 0) {
      setError('Enter an amount greater than ₦0.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await updateTransaction(db, txId, {
        type,
        amountKobo: kobo,
        categoryId,
        note,
        date: dateISO,
      });
      await refresh();
      router.back();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save changes.');
      setSaving(false);
    }
  };

  const handleDelete = () => {
    Alert.alert('Delete entry?', 'Your balance and safe-to-spend will recalculate immediately.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteTransaction(db, txId);
          await refresh();
          router.back();
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (!dateISO) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Entry not found.</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.typeRow}>
          {(['expense', 'income'] as const).map((t) => {
            const active = type === t;
            return (
              <Pressable
                key={t}
                style={[styles.typeBtn, active && styles.typeBtnActive]}
                onPress={() => {
                  setType(t);
                  const nextList = t === 'expense' ? expenseCategories : incomeCategories;
                  setCategoryId(nextList[0]?.id ?? null);
                }}
              >
                <Text style={[styles.typeText, active && styles.typeTextActive]}>
                  {t === 'expense' ? 'Expense' : 'Income'}
                </Text>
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
            placeholder="0"
            placeholderTextColor={Colors.textMuted}
            style={styles.amountInput}
          />
        </View>

        <Text style={styles.label}>Category</Text>
        <View style={styles.chipWrap}>
          {categories.map((cat) => {
            const active = cat.id === categoryId;
            return (
              <Pressable
                key={cat.id}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setCategoryId(cat.id)}
              >
                <Ionicons
                  name={cat.icon as keyof typeof Ionicons.glyphMap}
                  size={16}
                  color={active ? Colors.primaryTextOnColor : Colors.textPrimary}
                />
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{cat.name}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>Note</Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Optional note"
          placeholderTextColor={Colors.textMuted}
          style={styles.noteInput}
          maxLength={80}
        />

        <DateSelector label="Date" mode="past" value={dateISO} onChange={setDateISO} />

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <Pressable
          style={[styles.saveBtn, saving && styles.disabled]}
          onPress={handleSave}
          disabled={saving}
        >
          <Text style={styles.saveText}>{saving ? 'Saving...' : 'Save Changes'}</Text>
        </Pressable>

        <Pressable style={styles.deleteBtn} onPress={handleDelete} disabled={saving}>
          <Ionicons name="trash-outline" size={18} color={Colors.danger} />
          <Text style={styles.deleteText}>Delete Entry</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background,
  },
  container: {
    padding: Spacing.lg,
    gap: Spacing.md,
    paddingBottom: Spacing.xxl,
  },
  typeRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  typeBtn: {
    flex: 1,
    minHeight: MIN_TAP_HEIGHT,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeBtnActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  typeText: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.textSecondary,
  },
  typeTextActive: {
    color: Colors.primaryTextOnColor,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: Colors.primary,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    minHeight: 56,
    backgroundColor: Colors.surface,
  },
  currency: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.primary,
    marginRight: Spacing.xs,
  },
  amountInput: {
    flex: 1,
    fontSize: 24,
    fontWeight: '800',
    color: Colors.textPrimary,
    paddingVertical: Spacing.sm,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    minHeight: 42,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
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
  noteInput: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    fontSize: 15,
    color: Colors.textPrimary,
    backgroundColor: Colors.surface,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.danger,
  },
  saveBtn: {
    minHeight: 54,
    borderRadius: Radii.md,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.sm,
  },
  disabled: {
    opacity: 0.6,
  },
  saveText: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.primaryTextOnColor,
  },
  deleteBtn: {
    minHeight: MIN_TAP_HEIGHT,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.danger,
    backgroundColor: Colors.dangerSoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  deleteText: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.danger,
  },
});
