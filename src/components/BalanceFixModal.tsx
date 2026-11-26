import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { formatNaira, koboToInputString, nairaInputToKobo } from '@/domain/money';
import { Colors, MIN_TAP_HEIGHT, Radii, Spacing } from '@/theme/tokens';

interface BalanceFixModalProps {
  visible: boolean;
  currentBalanceKobo: number;
  onClose: () => void;
  onSave: (newBalanceKobo: number) => Promise<void>;
}

function BalanceFixContent({
  currentBalanceKobo,
  onClose,
  onSave,
}: Omit<BalanceFixModalProps, 'visible'>) {
  const [input, setInput] = useState(() =>
    currentBalanceKobo >= 0 ? koboToInputString(currentBalanceKobo) : '0'
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleConfirm = async () => {
    const kobo = nairaInputToKobo(input);
    if (kobo === null) {
      setError('Enter a valid non-negative Naira amount.');
      return;
    }
    setSaving(true);
    try {
      await onSave(kobo);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update balance.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Fix current balance</Text>
      <Text style={styles.subtitle}>
        Current tracked balance is {formatNaira(currentBalanceKobo)}. Enter how much cash + bank
        money you actually have right now.
      </Text>

      <View style={styles.inputRow}>
        <Text style={styles.currencyPrefix}>₦</Text>
        <TextInput
          value={input}
          onChangeText={(text) => {
            setInput(text);
            setError(null);
          }}
          keyboardType="decimal-pad"
          placeholder="0"
          placeholderTextColor={Colors.textMuted}
          style={styles.input}
          autoFocus
        />
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.actions}>
        <Pressable style={styles.cancelBtn} onPress={onClose} disabled={saving}>
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
        <Pressable
          style={[styles.saveBtn, saving && styles.disabledBtn]}
          onPress={handleConfirm}
          disabled={saving}
        >
          <Text style={styles.saveText}>{saving ? 'Saving...' : 'Update Balance'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function BalanceFixModal({
  visible,
  currentBalanceKobo,
  onClose,
  onSave,
}: BalanceFixModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        {visible ? (
          <BalanceFixContent
            currentBalanceKobo={currentBalanceKobo}
            onClose={onClose}
            onSave={onSave}
          />
        ) : null}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    padding: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.md,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: Colors.textSecondary,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: Colors.primary,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.background,
    minHeight: 54,
  },
  currencyPrefix: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.primary,
    marginRight: Spacing.xs,
  },
  input: {
    flex: 1,
    fontSize: 24,
    fontWeight: '800',
    color: Colors.textPrimary,
    paddingVertical: Spacing.sm,
  },
  error: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.danger,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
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
  saveBtn: {
    flex: 1.4,
    minHeight: MIN_TAP_HEIGHT,
    borderRadius: Radii.md,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledBtn: {
    opacity: 0.6,
  },
  saveText: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.primaryTextOnColor,
  },
});
