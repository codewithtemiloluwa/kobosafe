import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useSQLiteContext } from 'expo-sqlite';
import { useRouter } from 'expo-router';
import { DateSelector } from '@/components/DateSelector';
import { useBudgetState } from '@/db/BudgetProvider';
import { completeOnboarding } from '@/db/repository';
import { calculateSafeToSpend } from '@/domain/budget';
import { addDaysToISODate, getTodayISODate } from '@/domain/dates';
import { formatNaira, nairaInputToKobo } from '@/domain/money';
import { Colors, MIN_TAP_HEIGHT, Radii, Spacing } from '@/theme/tokens';
import type { IncomeSource } from '@/types/models';

const SOURCES: IncomeSource[] = ['Allowance', 'Gig', 'Gift', 'Other'];
const BALANCE_PRESETS = [0, 5000, 15000, 30000];

export default function OnboardingScreen() {
  const db = useSQLiteContext();
  const { refresh } = useBudgetState();
  const router = useRouter();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [balanceInput, setBalanceInput] = useState('');
  const [nextAmountInput, setNextAmountInput] = useState('');
  const [incomeSource, setIncomeSource] = useState<IncomeSource>('Allowance');
  const [nextIncomeDate, setNextIncomeDate] = useState(() =>
    addDaysToISODate(getTodayISODate(), 14)
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const balanceKobo = useMemo(() => nairaInputToKobo(balanceInput || '0') ?? 0, [balanceInput]);
  const expectedIncomeKobo = useMemo(
    () => nairaInputToKobo(nextAmountInput || '0') ?? 0,
    [nextAmountInput]
  );

  const preview = useMemo(
    () =>
      calculateSafeToSpend({
        balanceKobo,
        reservedInGoalsKobo: 0,
        nextIncomeDateISO: nextIncomeDate,
      }),
    [balanceKobo, nextIncomeDate]
  );

  const handleNextFromStep1 = () => {
    const parsed = nairaInputToKobo(balanceInput === '' ? '0' : balanceInput);
    if (parsed === null) {
      setError('Enter a valid amount (e.g. 15000).');
      return;
    }
    setError(null);
    setStep(2);
  };

  const handleNextFromStep2 = () => {
    const parsed = nairaInputToKobo(nextAmountInput === '' ? '0' : nextAmountInput);
    if (parsed === null) {
      setError('Enter a valid expected amount (or 0 if unsure).');
      return;
    }
    setError(null);
    setStep(3);
  };

  const handleFinish = async () => {
    setSaving(true);
    setError(null);
    try {
      await completeOnboarding(db, {
        currentBalanceKobo: balanceKobo,
        expectedIncomeKobo,
        nextIncomeDate,
        incomeSource,
      });
      await refresh();
      router.replace('/(tabs)');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save setup.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.brandHeader}>
            <View style={styles.logoPill}>
              <Ionicons name="shield-checkmark" size={18} color={Colors.primary} />
              <Text style={styles.logoText}>KoboSafe · 100% Offline</Text>
            </View>
            <Text style={styles.stepIndicator}>Step {step} of 3</Text>
          </View>

          {step === 1 && (
            <View style={styles.card}>
              <Text style={styles.title}>How much do you have right now?</Text>
              <Text style={styles.subtitle}>
                Count cash and bank balance you can spend from today. No account linking needed.
              </Text>

              <View style={styles.inputBox}>
                <Text style={styles.nairaSign}>₦</Text>
                <TextInput
                  value={balanceInput}
                  onChangeText={(t) => {
                    setBalanceInput(t);
                    setError(null);
                  }}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={Colors.textMuted}
                  style={styles.amountInput}
                  autoFocus
                />
              </View>

              <View style={styles.presetRow}>
                {BALANCE_PRESETS.map((preset) => (
                  <Pressable
                    key={preset}
                    style={styles.presetChip}
                    onPress={() => {
                      setBalanceInput(String(preset));
                      setError(null);
                    }}
                  >
                    <Text style={styles.presetChipText}>₦{preset.toLocaleString('en-NG')}</Text>
                  </Pressable>
                ))}
              </View>

              {error ? <Text style={styles.errorText}>{error}</Text> : null}

              <Pressable style={styles.primaryBtn} onPress={handleNextFromStep1}>
                <Text style={styles.primaryBtnText}>Continue</Text>
                <Ionicons name="arrow-forward" size={18} color={Colors.primaryTextOnColor} />
              </Pressable>
            </View>
          )}

          {step === 2 && (
            <View style={styles.card}>
              <Text style={styles.title}>When is your next money arriving?</Text>
              <Text style={styles.subtitle}>
                This sets your spending window so KoboSafe tells you what is safe to spend daily.
              </Text>

              <Text style={styles.fieldLabel}>Source</Text>
              <View style={styles.sourceRow}>
                {SOURCES.map((src) => {
                  const active = incomeSource === src;
                  return (
                    <Pressable
                      key={src}
                      style={[styles.sourceChip, active && styles.sourceChipActive]}
                      onPress={() => setIncomeSource(src)}
                    >
                      <Text style={[styles.sourceChipText, active && styles.sourceChipTextActive]}>
                        {src}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>Expected amount (optional)</Text>
              <View style={styles.inputBox}>
                <Text style={styles.nairaSign}>₦</Text>
                <TextInput
                  value={nextAmountInput}
                  onChangeText={(t) => {
                    setNextAmountInput(t);
                    setError(null);
                  }}
                  keyboardType="decimal-pad"
                  placeholder="e.g. 40000"
                  placeholderTextColor={Colors.textMuted}
                  style={styles.amountInput}
                />
              </View>

              <DateSelector
                label="Expected arrival date"
                mode="future"
                value={nextIncomeDate}
                onChange={setNextIncomeDate}
              />

              {error ? <Text style={styles.errorText}>{error}</Text> : null}

              <View style={styles.navRow}>
                <Pressable style={styles.secondaryBtn} onPress={() => setStep(1)}>
                  <Text style={styles.secondaryBtnText}>Back</Text>
                </Pressable>
                <Pressable style={[styles.primaryBtn, styles.flex]} onPress={handleNextFromStep2}>
                  <Text style={styles.primaryBtnText}>See Daily Limit</Text>
                  <Ionicons name="arrow-forward" size={18} color={Colors.primaryTextOnColor} />
                </Pressable>
              </View>
            </View>
          )}

          {step === 3 && (
            <View style={styles.card}>
              <Text style={styles.title}>Your first safe-to-spend</Text>
              <Text style={styles.subtitle}>
                Updates automatically in milliseconds whenever you log an expense, income, or goal.
              </Text>

              <View style={styles.previewBox}>
                <Text style={styles.previewLabel}>SAFE TO SPEND TODAY</Text>
                <Text style={styles.previewAmount}>{formatNaira(preview.safePerDayKobo)}</Text>
                <Text style={styles.previewMeta}>
                  {formatNaira(balanceKobo)} divided across {preview.divisorDays}{' '}
                  {preview.divisorDays === 1 ? 'day' : 'days'} until {incomeSource}
                </Text>
              </View>

              <View style={styles.privacyNote}>
                <Ionicons name="lock-closed-outline" size={18} color={Colors.primary} />
                <Text style={styles.privacyText}>
                  Everything stays on your phone. Works with zero mobile data. You can add savings
                  goals anytime from the Goals tab.
                </Text>
              </View>

              {error ? <Text style={styles.errorText}>{error}</Text> : null}

              <View style={styles.navRow}>
                <Pressable
                  style={styles.secondaryBtn}
                  onPress={() => setStep(2)}
                  disabled={saving}
                >
                  <Text style={styles.secondaryBtnText}>Back</Text>
                </Pressable>
                <Pressable
                  style={[styles.primaryBtn, styles.flex, saving && styles.disabledBtn]}
                  onPress={handleFinish}
                  disabled={saving}
                >
                  <Text style={styles.primaryBtnText}>
                    {saving ? 'Starting...' : 'Start Tracking'}
                  </Text>
                </Pressable>
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scroll: {
    flexGrow: 1,
    padding: Spacing.lg,
    justifyContent: 'center',
    gap: Spacing.lg,
  },
  brandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  logoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.primarySoft,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  logoText: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.primaryDark,
  },
  stepIndicator: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textMuted,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.md,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: Colors.textPrimary,
    lineHeight: 30,
  },
  subtitle: {
    fontSize: 15,
    color: Colors.textSecondary,
    lineHeight: 21,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: Colors.primary,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.background,
    minHeight: 58,
  },
  nairaSign: {
    fontSize: 24,
    fontWeight: '800',
    color: Colors.primary,
    marginRight: Spacing.xs,
  },
  amountInput: {
    flex: 1,
    fontSize: 26,
    fontWeight: '800',
    color: Colors.textPrimary,
    paddingVertical: Spacing.sm,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  presetChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceAlt,
  },
  presetChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  sourceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  sourceChip: {
    paddingHorizontal: Spacing.md,
    minHeight: 42,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
  },
  sourceChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  sourceChipText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  sourceChipTextActive: {
    color: Colors.primaryTextOnColor,
  },
  previewBox: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.lg,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.xs,
  },
  previewLabel: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: Colors.primarySoft,
  },
  previewAmount: {
    fontSize: 38,
    fontWeight: '900',
    color: Colors.primaryTextOnColor,
  },
  previewMeta: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.primarySoft,
    textAlign: 'center',
  },
  privacyNote: {
    flexDirection: 'row',
    gap: Spacing.sm,
    backgroundColor: Colors.surfaceAlt,
    borderRadius: Radii.md,
    padding: Spacing.md,
    alignItems: 'flex-start',
  },
  privacyText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    color: Colors.textSecondary,
  },
  navRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  primaryBtn: {
    minHeight: MIN_TAP_HEIGHT + 4,
    borderRadius: Radii.md,
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.primaryTextOnColor,
  },
  secondaryBtn: {
    minHeight: MIN_TAP_HEIGHT + 4,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
  },
  secondaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  disabledBtn: {
    opacity: 0.6,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.danger,
  },
});
