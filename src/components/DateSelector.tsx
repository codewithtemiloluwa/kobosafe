import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  addDaysToISODate,
  formatShortDate,
  getEndOfMonthISODate,
  getFirstOfNextMonthISODate,
  getTodayISODate,
} from '@/domain/dates';
import { Colors, MIN_TAP_HEIGHT, Radii, Spacing } from '@/theme/tokens';

interface DateSelectorProps {
  value: string;
  onChange: (nextISO: string) => void;
  mode: 'past' | 'future';
  label?: string;
}

export function DateSelector({ value, onChange, mode, label }: DateSelectorProps) {
  const today = getTodayISODate();

  const presets =
    mode === 'past'
      ? [
          { label: 'Today', date: today },
          { label: 'Yesterday', date: addDaysToISODate(today, -1) },
        ]
      : [
          { label: 'In 7 days', date: addDaysToISODate(today, 7) },
          { label: 'In 14 days', date: addDaysToISODate(today, 14) },
          { label: 'End of month', date: getEndOfMonthISODate() },
          { label: '1st next mo', date: getFirstOfNextMonthISODate() },
        ];

  return (
    <View style={styles.container}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.stepperRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous day"
          style={({ pressed }) => [styles.stepBtn, pressed && styles.stepBtnPressed]}
          onPress={() => onChange(addDaysToISODate(value, -1))}
        >
          <Ionicons name="chevron-back" size={20} color={Colors.textPrimary} />
        </Pressable>

        <View style={styles.dateBadge}>
          <Ionicons name="calendar-outline" size={16} color={Colors.primary} />
          <Text style={styles.dateText}>
            {formatShortDate(value, today)} ({value})
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next day"
          style={({ pressed }) => [styles.stepBtn, pressed && styles.stepBtnPressed]}
          onPress={() => onChange(addDaysToISODate(value, 1))}
        >
          <Ionicons name="chevron-forward" size={20} color={Colors.textPrimary} />
        </Pressable>
      </View>

      <View style={styles.presetRow}>
        {presets.map((preset) => {
          const active = value === preset.date;
          return (
            <Pressable
              key={preset.label}
              accessibilityRole="button"
              style={[styles.presetChip, active && styles.presetChipActive]}
              onPress={() => onChange(preset.date)}
            >
              <Text style={[styles.presetText, active && styles.presetTextActive]}>
                {preset.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.sm,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  stepBtn: {
    width: MIN_TAP_HEIGHT,
    height: MIN_TAP_HEIGHT,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnPressed: {
    backgroundColor: Colors.primarySoft,
    borderColor: Colors.primary,
  },
  dateBadge: {
    flex: 1,
    minHeight: MIN_TAP_HEIGHT,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
  },
  dateText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  presetChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  presetChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  presetText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  presetTextActive: {
    color: Colors.primaryTextOnColor,
  },
});
