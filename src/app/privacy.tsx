import React from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSQLiteContext } from 'expo-sqlite';
import { useRouter } from 'expo-router';
import { useBudgetState } from '@/db/BudgetProvider';
import { resetAllData } from '@/db/repository';
import { Colors, MIN_TAP_HEIGHT, Radii, Spacing } from '@/theme/tokens';

export default function PrivacyScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { refresh } = useBudgetState();

  const handleDeleteAll = () => {
    Alert.alert(
      'Delete all local data?',
      'This permanently erases all transactions, goals, and schedules stored on this phone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Everything',
          style: 'destructive',
          onPress: async () => {
            await resetAllData(db);
            await refresh();
            router.replace('/onboarding');
          },
        },
      ]
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <View style={styles.badgeRow}>
          <Ionicons name="shield-checkmark" size={24} color={Colors.primary} />
          <Text style={styles.title}>Offline-First Privacy</Text>
        </View>
        <Text style={styles.body}>
          In this MVP, zero financial data leaves your device. All balances, expenses, income
          dates, and goals are stored locally in an on-device SQLite database.
        </Text>
        <Text style={styles.body}>
          • No bank account linking{'\n'}
          • No SMS permissions or automatic SMS reading{'\n'}
          • No background network requests{'\n'}
          • Aligned with Nigeria Data Protection Act (2023) data minimization principles
        </Text>
      </View>

      <View style={styles.dangerCard}>
        <Text style={styles.dangerTitle}>Erase Device Data</Text>
        <Text style={styles.dangerBody}>
          Want a fresh start or handing over your phone? You can delete all saved entries and
          restart onboarding anytime.
        </Text>
        <Pressable style={styles.deleteBtn} onPress={handleDeleteAll}>
          <Ionicons name="trash-outline" size={18} color={Colors.primaryTextOnColor} />
          <Text style={styles.deleteText}>Delete All Data</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    gap: Spacing.lg,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  body: {
    fontSize: 14,
    lineHeight: 22,
    color: Colors.textSecondary,
  },
  dangerCard: {
    backgroundColor: Colors.dangerSoft,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.danger,
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  dangerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.danger,
  },
  dangerBody: {
    fontSize: 14,
    lineHeight: 20,
    color: Colors.textPrimary,
  },
  deleteBtn: {
    minHeight: MIN_TAP_HEIGHT,
    borderRadius: Radii.md,
    backgroundColor: Colors.danger,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  deleteText: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.primaryTextOnColor,
  },
});
