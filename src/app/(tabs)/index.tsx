import React, { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useSQLiteContext } from 'expo-sqlite';
import { useRouter } from 'expo-router';
import { BalanceFixModal } from '@/components/BalanceFixModal';
import { useBudgetState } from '@/db/BudgetProvider';
import { adjustBalance } from '@/db/repository';
import { calculateGoalProgress } from '@/domain/budget';
import { formatShortDate } from '@/domain/dates';
import { formatNaira } from '@/domain/money';
import { Colors, MIN_TAP_HEIGHT, Radii, Spacing } from '@/theme/tokens';
import type { Transaction } from '@/types/models';

export default function HomeScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { summary, recentTransactions, goals, refresh } = useBudgetState();
  const [balanceModalVisible, setBalanceModalVisible] = useState(false);

  const handleSaveBalanceFix = async (newBalanceKobo: number) => {
    await adjustBalance(db, newBalanceKobo);
    await refresh();
  };

  const daysLabel =
    summary.daysUntilNextIncome <= 0
      ? 'Next income expected today / overdue'
      : `${summary.daysUntilNextIncome} ${
          summary.daysUntilNextIncome === 1 ? 'day' : 'days'
        } until next income`;

  const topGoal = goals[0] ?? null;

  const renderTransaction = ({ item }: { item: Transaction }) => {
    const isIncome = item.type === 'income';
    const iconName = (item.categoryIcon || (isIncome ? 'cash-outline' : 'pricetag-outline')) as
      | keyof typeof Ionicons.glyphMap;
    const title = item.categoryName || (isIncome ? 'Income' : 'Expense');

    return (
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          router.push({
            pathname: '/edit-transaction/[id]',
            params: { id: String(item.id) },
          })
        }
        style={({ pressed }) => [styles.txRow, pressed && styles.txRowPressed]}
      >
        <View style={[styles.txIconWrap, isIncome && styles.txIconIncome]}>
          <Ionicons
            name={iconName}
            size={20}
            color={isIncome ? Colors.success : Colors.primaryDark}
          />
        </View>

        <View style={styles.txInfo}>
          <Text style={styles.txTitle} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.txMeta} numberOfLines={1}>
            {formatShortDate(item.date)}
            {item.note ? ` · ${item.note}` : ''}
          </Text>
        </View>

        <View style={styles.txRight}>
          <Text style={[styles.txAmount, isIncome ? styles.incomeAmt : styles.expenseAmt]}>
            {formatNaira(isIncome ? item.amount : -item.amount, { signed: true })}
          </Text>
          <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
        </View>
      </Pressable>
    );
  };

  const listHeader = (
    <View style={styles.headerBlock}>
      <View style={styles.topBar}>
        <View>
          <Text style={styles.appTitle}>KoboSafe</Text>
          <Text style={styles.offlineBadge}>Offline · Stored on device</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Offline privacy and data settings"
          style={styles.iconBtn}
          onPress={() => router.push('/privacy')}
        >
          <Ionicons name="shield-checkmark-outline" size={22} color={Colors.textPrimary} />
        </Pressable>
      </View>

      <View
        style={[
          styles.heroCard,
          summary.isOvercommitted && styles.heroCardDanger,
        ]}
      >
        <Text style={styles.heroEyebrow}>
          {summary.isOvercommitted ? 'OVER BUDGET TODAY' : 'SAFE TO SPEND TODAY'}
        </Text>
        <Text style={styles.heroAmount}>{formatNaira(summary.safePerDayKobo)}</Text>

        <Pressable
          accessibilityRole="button"
          style={styles.windowPill}
          onPress={() => router.push('/(tabs)/income')}
        >
          <Ionicons name="calendar-outline" size={15} color={Colors.primaryTextOnColor} />
          <Text style={styles.windowPillText}>
            {daysLabel}
            {summary.schedule ? ` (${formatShortDate(summary.schedule.nextDate)})` : ''}
          </Text>
          <Ionicons name="chevron-forward" size={14} color={Colors.primarySoft} />
        </Pressable>

        <View style={styles.statsDivider} />

        <View style={styles.statsRow}>
          <View style={styles.statCol}>
            <Text style={styles.statLabel}>Balance</Text>
            <Text style={styles.statValue}>{formatNaira(summary.balanceKobo)}</Text>
          </View>
          <View style={styles.statCol}>
            <Text style={styles.statLabel}>In Goals</Text>
            <Text style={styles.statValue}>{formatNaira(summary.reservedInGoalsKobo)}</Text>
          </View>
          <View style={styles.statCol}>
            <Text style={styles.statLabel}>Spendable</Text>
            <Text style={styles.statValue}>{formatNaira(summary.spendableKobo)}</Text>
          </View>
        </View>

        <View style={styles.heroActions}>
          <Pressable
            accessibilityRole="button"
            style={styles.fixBalanceBtn}
            onPress={() => setBalanceModalVisible(true)}
          >
            <Ionicons name="create-outline" size={16} color={Colors.primaryTextOnColor} />
            <Text style={styles.fixBalanceText}>Fix Balance</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            style={styles.fixBalanceBtn}
            onPress={() => router.push('/(tabs)/income')}
          >
            <Ionicons name="add-circle-outline" size={16} color={Colors.primaryTextOnColor} />
            <Text style={styles.fixBalanceText}>Add Income</Text>
          </Pressable>
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        style={styles.goalTeaser}
        onPress={() => router.push('/(tabs)/goals')}
      >
        <View style={styles.goalTeaserLeft}>
          <Ionicons name="flag" size={18} color={Colors.primary} />
          {topGoal ? (
            <View style={styles.goalTextWrap}>
              <Text style={styles.goalTeaserTitle}>
                Goal: {topGoal.name} ({Math.round(calculateGoalProgress(topGoal.savedAmount, topGoal.targetAmount) * 100)}%)
              </Text>
              <Text style={styles.goalTeaserSub}>
                {formatNaira(topGoal.savedAmount)} of {formatNaira(topGoal.targetAmount)}
              </Text>
            </View>
          ) : (
            <View style={styles.goalTextWrap}>
              <Text style={styles.goalTeaserTitle}>Saving for a laptop or school fees?</Text>
              <Text style={styles.goalTeaserSub}>Tap to set up your first savings goal</Text>
            </View>
          )}
        </View>
        <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
      </Pressable>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Recent Entries</Text>
        <Text style={styles.sectionHint}>Tap any entry to edit</Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <FlatList
        data={recentTransactions}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderTransaction}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>No entries yet</Text>
            <Text style={styles.emptyText}>
              Tap + Add below to log your first expense in 2 taps.
            </Text>
          </View>
        }
        contentContainerStyle={styles.listContent}
      />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add expense"
        style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
        onPress={() => router.push('/add-expense')}
      >
        <Ionicons name="add" size={26} color={Colors.primaryTextOnColor} />
        <Text style={styles.fabLabel}>Add</Text>
      </Pressable>

      <BalanceFixModal
        visible={balanceModalVisible}
        currentBalanceKobo={summary.balanceKobo}
        onClose={() => setBalanceModalVisible(false)}
        onSave={handleSaveBalanceFix}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  listContent: {
    padding: Spacing.lg,
    paddingBottom: 100,
    gap: Spacing.sm,
  },
  headerBlock: {
    gap: Spacing.md,
    marginBottom: Spacing.xs,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  appTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: Colors.textPrimary,
  },
  offlineBadge: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  iconBtn: {
    width: MIN_TAP_HEIGHT,
    height: MIN_TAP_HEIGHT,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCard: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.xl,
    padding: Spacing.xl,
    gap: Spacing.sm,
  },
  heroCardDanger: {
    backgroundColor: Colors.danger,
  },
  heroEyebrow: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.9,
    color: Colors.primarySoft,
  },
  heroAmount: {
    fontSize: 40,
    fontWeight: '900',
    color: Colors.primaryTextOnColor,
  },
  windowPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: Radii.pill,
  },
  windowPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primaryTextOnColor,
  },
  statsDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    marginVertical: Spacing.xs,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  statCol: {
    flex: 1,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.primarySoft,
  },
  statValue: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.primaryTextOnColor,
    marginTop: 2,
  },
  heroActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  fixBalanceBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: Radii.md,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  fixBalanceText: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.primaryTextOnColor,
  },
  goalTeaser: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: MIN_TAP_HEIGHT,
  },
  goalTeaserLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
  },
  goalTextWrap: {
    flex: 1,
  },
  goalTeaserTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  goalTeaserSub: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: Spacing.xs,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  sectionHint: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textMuted,
  },
  txRow: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 62,
  },
  txRowPressed: {
    backgroundColor: Colors.surfaceAlt,
  },
  txIconWrap: {
    width: 40,
    height: 40,
    borderRadius: Radii.md,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txIconIncome: {
    backgroundColor: Colors.successSoft,
  },
  txInfo: {
    flex: 1,
  },
  txTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  txMeta: {
    fontSize: 13,
    color: Colors.textMuted,
    marginTop: 2,
  },
  txRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  txAmount: {
    fontSize: 15,
    fontWeight: '800',
  },
  incomeAmt: {
    color: Colors.success,
  },
  expenseAmt: {
    color: Colors.textPrimary,
  },
  emptyBox: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.xs,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  emptyText: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  fab: {
    position: 'absolute',
    right: Spacing.lg,
    bottom: Spacing.lg,
    minHeight: 58,
    paddingHorizontal: Spacing.xl,
    borderRadius: Radii.pill,
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    elevation: 5,
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  fabPressed: {
    backgroundColor: Colors.primaryDark,
  },
  fabLabel: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.primaryTextOnColor,
  },
});
