import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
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
import { DateSelector } from '@/components/DateSelector';
import { useBudgetState } from '@/db/BudgetProvider';
import {
  addGoalContribution,
  createGoal,
  deleteGoal,
  deleteGoalContribution,
  listGoalContributions,
  updateGoal,
} from '@/db/repository';
import { calculateGoalProgress, calculateRequiredDailySaving } from '@/domain/budget';
import { addDaysToISODate, formatShortDate, getTodayISODate } from '@/domain/dates';
import { formatNaira, koboToInputString, nairaInputToKobo } from '@/domain/money';
import { Colors, MIN_TAP_HEIGHT, Radii, Spacing } from '@/theme/tokens';
import type { Goal, GoalContribution } from '@/types/models';

export default function GoalsScreen() {
  const db = useSQLiteContext();
  const { goals, summary, refresh } = useBudgetState();

  // Create / Edit Goal modal state
  const [goalModalVisible, setGoalModalVisible] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [goalName, setGoalName] = useState('');
  const [goalTargetInput, setGoalTargetInput] = useState('');
  const [hasTargetDate, setHasTargetDate] = useState(false);
  const [goalTargetDate, setGoalTargetDate] = useState(() =>
    addDaysToISODate(getTodayISODate(), 60)
  );
  const [goalError, setGoalError] = useState<string | null>(null);

  // Add / Withdraw modal state
  const [contribGoal, setContribGoal] = useState<Goal | null>(null);
  const [contribMode, setContribMode] = useState<'add' | 'withdraw'>('add');
  const [contribAmountInput, setContribAmountInput] = useState('');
  const [contribError, setContribError] = useState<string | null>(null);

  // Contribution history modal state
  const [historyGoal, setHistoryGoal] = useState<Goal | null>(null);
  const [historyItems, setHistoryItems] = useState<GoalContribution[]>([]);

  const [saving, setSaving] = useState(false);

  const openCreateGoal = () => {
    setEditingGoal(null);
    setGoalName('');
    setGoalTargetInput('');
    setHasTargetDate(false);
    setGoalTargetDate(addDaysToISODate(getTodayISODate(), 60));
    setGoalError(null);
    setGoalModalVisible(true);
  };

  const openEditGoal = (goal: Goal) => {
    setEditingGoal(goal);
    setGoalName(goal.name);
    setGoalTargetInput(koboToInputString(goal.targetAmount));
    setHasTargetDate(Boolean(goal.targetDate));
    setGoalTargetDate(goal.targetDate ?? addDaysToISODate(getTodayISODate(), 60));
    setGoalError(null);
    setGoalModalVisible(true);
  };

  const handleSaveGoal = async () => {
    const trimmed = goalName.trim();
    const targetKobo = nairaInputToKobo(goalTargetInput);
    if (!trimmed) {
      setGoalError('Give your goal a name (e.g. Laptop or Next Semester Fees).');
      return;
    }
    if (targetKobo === null || targetKobo <= 0) {
      setGoalError('Enter a target amount greater than ₦0.');
      return;
    }

    setSaving(true);
    setGoalError(null);
    try {
      if (editingGoal) {
        await updateGoal(db, editingGoal.id, {
          name: trimmed,
          targetAmountKobo: targetKobo,
          targetDate: hasTargetDate ? goalTargetDate : null,
        });
      } else {
        await createGoal(db, {
          name: trimmed,
          targetAmountKobo: targetKobo,
          targetDate: hasTargetDate ? goalTargetDate : null,
        });
      }
      await refresh();
      setGoalModalVisible(false);
    } catch (err) {
      setGoalError(err instanceof Error ? err.message : 'Failed to save goal.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDeleteGoal = (goal: Goal) => {
    Alert.alert(
      'Delete goal?',
      `Deleting "${goal.name}" releases ${formatNaira(goal.savedAmount)} back into your spendable balance.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteGoal(db, goal.id);
            await refresh();
          },
        },
      ]
    );
  };

  const openContribution = (goal: Goal, mode: 'add' | 'withdraw') => {
    setContribGoal(goal);
    setContribMode(mode);
    setContribAmountInput('');
    setContribError(null);
  };

  const handleSaveContribution = async () => {
    if (!contribGoal) {
      return;
    }
    const kobo = nairaInputToKobo(contribAmountInput);
    if (kobo === null || kobo <= 0) {
      setContribError('Enter an amount greater than ₦0.');
      return;
    }
    if (contribMode === 'withdraw' && kobo > contribGoal.savedAmount) {
      setContribError(`You only have ${formatNaira(contribGoal.savedAmount)} saved in this goal.`);
      return;
    }

    setSaving(true);
    setContribError(null);
    try {
      await addGoalContribution(db, {
        goalId: contribGoal.id,
        amountKobo: contribMode === 'add' ? kobo : -kobo,
      });
      await refresh();
      setContribGoal(null);
    } catch (err) {
      setContribError(err instanceof Error ? err.message : 'Could not update goal.');
    } finally {
      setSaving(false);
    }
  };

  const openHistory = async (goal: Goal) => {
    const items = await listGoalContributions(db, goal.id);
    setHistoryGoal(goal);
    setHistoryItems(items);
  };

  const handleDeleteContribution = async (contribId: number) => {
    await deleteGoalContribution(db, contribId);
    await refresh();
    if (historyGoal) {
      const updated = await listGoalContributions(db, historyGoal.id);
      setHistoryItems(updated);
    }
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.summaryBanner}>
          <View>
            <Text style={styles.bannerLabel}>TOTAL RESERVED IN GOALS</Text>
            <Text style={styles.bannerAmount}>{formatNaira(summary.reservedInGoalsKobo)}</Text>
            <Text style={styles.bannerSub}>
              Spendable cash left: {formatNaira(summary.spendableKobo)}
            </Text>
          </View>
          <Pressable style={styles.newGoalBtn} onPress={openCreateGoal}>
            <Ionicons name="add" size={20} color={Colors.primaryTextOnColor} />
            <Text style={styles.newGoalText}>New Goal</Text>
          </Pressable>
        </View>

        {goals.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="flag-outline" size={34} color={Colors.primary} />
            <Text style={styles.emptyTitle}>Set your first savings goal</Text>
            <Text style={styles.emptyText}>
              Save toward school fees, a laptop, or emergency buffer. Money reserved in goals is
              excluded from your daily safe-to-spend.
            </Text>
            <Pressable style={styles.emptyCta} onPress={openCreateGoal}>
              <Text style={styles.emptyCtaText}>Create a Goal</Text>
            </Pressable>
          </View>
        ) : (
          goals.map((goal) => {
            const progress = calculateGoalProgress(goal.savedAmount, goal.targetAmount);
            const pct = Math.round(progress * 100);
            const dailyNeeded = calculateRequiredDailySaving(
              goal.savedAmount,
              goal.targetAmount,
              goal.targetDate
            );

            return (
              <View key={goal.id} style={styles.goalCard}>
                <View style={styles.goalTopRow}>
                  <View style={styles.goalTitleWrap}>
                    <Text style={styles.goalName}>{goal.name}</Text>
                    <Text style={styles.goalDates}>
                      {goal.targetDate
                        ? `Target: ${formatShortDate(goal.targetDate)} (${goal.targetDate})`
                        : 'No target date'}
                      {dailyNeeded !== null && dailyNeeded > 0
                        ? ` · ${formatNaira(dailyNeeded)}/day needed`
                        : ''}
                    </Text>
                  </View>

                  <View style={styles.iconActions}>
                    <Pressable
                      accessibilityLabel="Contribution history"
                      style={styles.smallIconBtn}
                      onPress={() => openHistory(goal)}
                    >
                      <Ionicons name="list-outline" size={18} color={Colors.textSecondary} />
                    </Pressable>
                    <Pressable
                      accessibilityLabel="Edit goal"
                      style={styles.smallIconBtn}
                      onPress={() => openEditGoal(goal)}
                    >
                      <Ionicons name="create-outline" size={18} color={Colors.textSecondary} />
                    </Pressable>
                    <Pressable
                      accessibilityLabel="Delete goal"
                      style={styles.smallIconBtn}
                      onPress={() => confirmDeleteGoal(goal)}
                    >
                      <Ionicons name="trash-outline" size={18} color={Colors.danger} />
                    </Pressable>
                  </View>
                </View>

                <View style={styles.amountRow}>
                  <Text style={styles.savedText}>{formatNaira(goal.savedAmount)}</Text>
                  <Text style={styles.targetText}>
                    of {formatNaira(goal.targetAmount)} ({pct}%)
                  </Text>
                </View>

                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${pct}%` }]} />
                </View>

                <View style={styles.goalBtnRow}>
                  <Pressable
                    style={styles.addMoneyBtn}
                    onPress={() => openContribution(goal, 'add')}
                  >
                    <Ionicons name="add-circle-outline" size={18} color={Colors.primaryTextOnColor} />
                    <Text style={styles.addMoneyText}>Add Money</Text>
                  </Pressable>
                  <Pressable
                    style={[
                      styles.withdrawBtn,
                      goal.savedAmount <= 0 && styles.disabledBtn,
                    ]}
                    disabled={goal.savedAmount <= 0}
                    onPress={() => openContribution(goal, 'withdraw')}
                  >
                    <Ionicons name="arrow-down-circle-outline" size={18} color={Colors.textPrimary} />
                    <Text style={styles.withdrawText}>Withdraw</Text>
                  </Pressable>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Create / Edit Goal Modal */}
      <Modal
        visible={goalModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setGoalModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.backdrop}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {editingGoal ? 'Edit Goal' : 'New Savings Goal'}
            </Text>

            <TextInput
              value={goalName}
              onChangeText={(t) => {
                setGoalName(t);
                setGoalError(null);
              }}
              placeholder="Goal name (e.g. Laptop, Semester Fees)"
              placeholderTextColor={Colors.textMuted}
              style={styles.textInput}
              maxLength={50}
            />

            <View style={styles.inputRow}>
              <Text style={styles.currency}>₦</Text>
              <TextInput
                value={goalTargetInput}
                onChangeText={(t) => {
                  setGoalTargetInput(t);
                  setGoalError(null);
                }}
                keyboardType="decimal-pad"
                placeholder="Target amount"
                placeholderTextColor={Colors.textMuted}
                style={styles.modalAmountInput}
              />
            </View>

            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Set a target date (optional)</Text>
              <Switch
                value={hasTargetDate}
                onValueChange={setHasTargetDate}
                trackColor={{ false: Colors.border, true: Colors.primarySoft }}
                thumbColor={hasTargetDate ? Colors.primary : Colors.surface}
              />
            </View>

            {hasTargetDate && (
              <DateSelector mode="future" value={goalTargetDate} onChange={setGoalTargetDate} />
            )}

            {goalError ? <Text style={styles.errorText}>{goalError}</Text> : null}

            <View style={styles.modalActions}>
              <Pressable style={styles.cancelBtn} onPress={() => setGoalModalVisible(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.confirmBtn, saving && styles.disabledBtn]}
                onPress={handleSaveGoal}
                disabled={saving}
              >
                <Text style={styles.confirmText}>{saving ? 'Saving...' : 'Save Goal'}</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Add / Withdraw Contribution Modal */}
      <Modal
        visible={contribGoal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setContribGoal(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.backdrop}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {contribMode === 'add' ? 'Add to' : 'Withdraw from'} {contribGoal?.name}
            </Text>
            <Text style={styles.modalSub}>
              {contribMode === 'add'
                ? `Spendable balance available: ${formatNaira(summary.spendableKobo)}`
                : `Saved in goal: ${formatNaira(contribGoal?.savedAmount ?? 0)}`}
            </Text>

            <View style={styles.inputRow}>
              <Text style={styles.currency}>₦</Text>
              <TextInput
                value={contribAmountInput}
                onChangeText={(t) => {
                  setContribAmountInput(t);
                  setContribError(null);
                }}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={Colors.textMuted}
                style={styles.modalAmountInput}
                autoFocus
              />
            </View>

            <View style={styles.quickContribRow}>
              {[1000, 2000, 5000, 10000].map((amt) => (
                <Pressable
                  key={amt}
                  style={styles.quickChip}
                  onPress={() => {
                    setContribAmountInput(String(amt));
                    setContribError(null);
                  }}
                >
                  <Text style={styles.quickChipText}>₦{amt.toLocaleString('en-NG')}</Text>
                </Pressable>
              ))}
            </View>

            {contribError ? <Text style={styles.errorText}>{contribError}</Text> : null}

            <View style={styles.modalActions}>
              <Pressable style={styles.cancelBtn} onPress={() => setContribGoal(null)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.confirmBtn, saving && styles.disabledBtn]}
                onPress={handleSaveContribution}
                disabled={saving}
              >
                <Text style={styles.confirmText}>
                  {saving ? 'Saving...' : contribMode === 'add' ? 'Add Money' : 'Withdraw'}
                </Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Contribution History Modal */}
      <Modal
        visible={historyGoal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setHistoryGoal(null)}
      >
        <View style={styles.backdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{historyGoal?.name} History</Text>
            <ScrollView style={styles.historyScroll}>
              {historyItems.length === 0 ? (
                <Text style={styles.modalSub}>No contributions yet.</Text>
              ) : (
                historyItems.map((c) => (
                  <View key={c.id} style={styles.contribRow}>
                    <View>
                      <Text style={styles.contribAmt}>
                        {formatNaira(c.amount, { signed: true })}
                      </Text>
                      <Text style={styles.contribDate}>{formatShortDate(c.date)}</Text>
                    </View>
                    <Pressable
                      accessibilityLabel="Delete contribution"
                      style={styles.smallIconBtn}
                      onPress={() => handleDeleteContribution(c.id)}
                    >
                      <Ionicons name="trash-outline" size={18} color={Colors.danger} />
                    </Pressable>
                  </View>
                ))
              )}
            </ScrollView>
            <Pressable style={styles.confirmBtn} onPress={() => setHistoryGoal(null)}>
              <Text style={styles.confirmText}>Done</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  container: {
    padding: Spacing.lg,
    gap: Spacing.md,
    paddingBottom: Spacing.xxl,
  },
  summaryBanner: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  bannerLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: Colors.primary,
  },
  bannerAmount: {
    fontSize: 26,
    fontWeight: '900',
    color: Colors.textPrimary,
    marginTop: 2,
  },
  bannerSub: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginTop: 2,
  },
  newGoalBtn: {
    minHeight: MIN_TAP_HEIGHT,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.md,
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  newGoalText: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.primaryTextOnColor,
  },
  emptyCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xxl,
    alignItems: 'center',
    gap: Spacing.md,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  emptyText: {
    fontSize: 14,
    lineHeight: 20,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  emptyCta: {
    minHeight: MIN_TAP_HEIGHT,
    paddingHorizontal: Spacing.xl,
    borderRadius: Radii.md,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCtaText: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.primaryTextOnColor,
  },
  goalCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  goalTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  goalTitleWrap: {
    flex: 1,
  },
  goalName: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  goalDates: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textMuted,
    marginTop: 2,
  },
  iconActions: {
    flexDirection: 'row',
    gap: 4,
  },
  smallIconBtn: {
    width: 36,
    height: 36,
    borderRadius: Radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surfaceAlt,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.xs,
  },
  savedText: {
    fontSize: 22,
    fontWeight: '900',
    color: Colors.primaryDark,
  },
  targetText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  progressTrack: {
    height: 10,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceAlt,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: Radii.pill,
    backgroundColor: Colors.primary,
  },
  goalBtnRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  addMoneyBtn: {
    flex: 1,
    minHeight: MIN_TAP_HEIGHT,
    borderRadius: Radii.md,
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  addMoneyText: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.primaryTextOnColor,
  },
  withdrawBtn: {
    flex: 1,
    minHeight: MIN_TAP_HEIGHT,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceAlt,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  withdrawText: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  disabledBtn: {
    opacity: 0.45,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  modalCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    padding: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.md,
    maxHeight: '85%',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  modalSub: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  textInput: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    fontSize: 15,
    color: Colors.textPrimary,
    backgroundColor: Colors.background,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: Colors.primary,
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
  modalAmountInput: {
    flex: 1,
    fontSize: 22,
    fontWeight: '800',
    color: Colors.textPrimary,
    paddingVertical: Spacing.sm,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  switchLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  quickContribRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  quickChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceAlt,
  },
  quickChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.danger,
  },
  modalActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  cancelBtn: {
    flex: 1,
    minHeight: MIN_TAP_HEIGHT,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  confirmBtn: {
    flex: 1.3,
    minHeight: MIN_TAP_HEIGHT,
    borderRadius: Radii.md,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.primaryTextOnColor,
  },
  historyScroll: {
    maxHeight: 260,
  },
  contribRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  contribAmt: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  contribDate: {
    fontSize: 12,
    color: Colors.textMuted,
  },
});
