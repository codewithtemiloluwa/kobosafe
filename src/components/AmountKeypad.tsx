import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { appendKeypadChar } from '@/domain/keypad';
import { Colors, MIN_TAP_HEIGHT, Radii, Spacing } from '@/theme/tokens';

interface AmountKeypadProps {
  value: string;
  onChange: (next: string) => void;
  quickAmountsNaira?: number[];
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'backspace'] as const;

export function AmountKeypad({
  value,
  onChange,
  quickAmountsNaira = [200, 500, 1000, 2000],
}: AmountKeypadProps) {
  const handleKey = (key: string) => {
    Haptics.selectionAsync().catch(() => {});
    onChange(appendKeypadChar(value, key));
  };

  return (
    <View style={styles.wrapper}>
      {quickAmountsNaira.length > 0 && (
        <View style={styles.quickRow}>
          {quickAmountsNaira.map((amt) => (
            <Pressable
              key={amt}
              accessibilityRole="button"
              accessibilityLabel={`Set ${amt} Naira`}
              style={({ pressed }) => [styles.quickChip, pressed && styles.chipPressed]}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onChange(String(amt));
              }}
            >
              <Text style={styles.quickChipText}>₦{amt.toLocaleString('en-NG')}</Text>
            </Pressable>
          ))}
        </View>
      )}

      <View style={styles.grid}>
        {KEYS.map((key) => {
          const isBackspace = key === 'backspace';
          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={isBackspace ? 'Backspace' : key}
              onPress={() => handleKey(key)}
              onLongPress={
                isBackspace
                  ? () => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                      onChange('');
                    }
                  : undefined
              }
              style={({ pressed }) => [
                styles.keyButton,
                isBackspace && styles.backspaceButton,
                pressed && styles.keyPressed,
              ]}
            >
              {isBackspace ? (
                <Ionicons name="backspace-outline" size={24} color={Colors.textPrimary} />
              ) : (
                <Text style={styles.keyText}>{key}</Text>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: Spacing.sm,
  },
  quickRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  quickChip: {
    flex: 1,
    minHeight: 40,
    backgroundColor: Colors.surfaceAlt,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.sm,
  },
  chipPressed: {
    backgroundColor: Colors.primarySoft,
    borderColor: Colors.primary,
  },
  quickChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  keyButton: {
    width: '31.6%',
    height: Math.max(MIN_TAP_HEIGHT, 54),
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backspaceButton: {
    backgroundColor: Colors.surfaceAlt,
  },
  keyPressed: {
    backgroundColor: Colors.primarySoft,
    borderColor: Colors.primary,
  },
  keyText: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
});
