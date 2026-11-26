import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSQLiteContext } from 'expo-sqlite';
import { useBudgetState } from '@/db/BudgetProvider';
import { createCategory, deleteCategory } from '@/db/repository';
import { Colors, MIN_TAP_HEIGHT, Radii, Spacing } from '@/theme/tokens';

const ICON_OPTIONS = [
  'pricetag-outline',
  'shirt-outline',
  'medkit-outline',
  'cafe-outline',
  'car-outline',
  'flash-outline',
  'cut-outline',
  'cart-outline',
] as const;

export default function CategoriesScreen() {
  const db = useSQLiteContext();
  const { expenseCategories, refresh } = useBudgetState();

  const [name, setName] = useState('');
  const [icon, setIcon] = useState<string>(ICON_OPTIONS[0]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAdd = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Enter a category name.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await createCategory(db, {
        name: trimmed,
        icon,
        kind: 'expense',
      });
      await refresh();
      setName('');
    } catch (err) {
      setError(
        err instanceof Error && err.message.includes('UNIQUE')
          ? 'That category already exists.'
          : 'Could not create category.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: number, catName: string) => {
    Alert.alert(
      'Delete category?',
      `Remove "${catName}"? Existing entries keep their amount and date.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteCategory(db, id);
            await refresh();
          },
        },
      ]
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.card}>
        <Text style={styles.title}>Add Custom Category</Text>
        <TextInput
          value={name}
          onChangeText={(t) => {
            setName(t);
            setError(null);
          }}
          placeholder="e.g. Laundry, Printouts, Haircut"
          placeholderTextColor={Colors.textMuted}
          style={styles.input}
          maxLength={24}
        />

        <View style={styles.iconRow}>
          {ICON_OPTIONS.map((opt) => {
            const active = opt === icon;
            return (
              <Pressable
                key={opt}
                style={[styles.iconOption, active && styles.iconOptionActive]}
                onPress={() => setIcon(opt)}
              >
                <Ionicons
                  name={opt}
                  size={20}
                  color={active ? Colors.primaryTextOnColor : Colors.textPrimary}
                />
              </Pressable>
            );
          })}
        </View>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <Pressable
          style={[styles.addBtn, saving && styles.disabled]}
          onPress={handleAdd}
          disabled={saving}
        >
          <Text style={styles.addBtnText}>{saving ? 'Adding...' : 'Add Category'}</Text>
        </Pressable>
      </View>

      <View style={styles.listSection}>
        <Text style={styles.sectionTitle}>All Expense Categories</Text>
        {expenseCategories.map((cat) => (
          <View key={cat.id} style={styles.row}>
            <View style={styles.rowLeft}>
              <View style={styles.iconWrap}>
                <Ionicons
                  name={cat.icon as keyof typeof Ionicons.glyphMap}
                  size={18}
                  color={Colors.primaryDark}
                />
              </View>
              <Text style={styles.catName}>{cat.name}</Text>
            </View>
            {cat.isDefault ? (
              <Text style={styles.defaultTag}>Default</Text>
            ) : (
              <Pressable
                accessibilityLabel={`Delete ${cat.name}`}
                style={styles.deleteIconBtn}
                onPress={() => handleDelete(cat.id, cat.name)}
              >
                <Ionicons name="trash-outline" size={18} color={Colors.danger} />
              </Pressable>
            )}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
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
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    fontSize: 15,
    color: Colors.textPrimary,
    backgroundColor: Colors.background,
  },
  iconRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  iconOption: {
    width: 44,
    height: 44,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconOptionActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.danger,
  },
  addBtn: {
    minHeight: MIN_TAP_HEIGHT,
    borderRadius: Radii.md,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.6,
  },
  addBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.primaryTextOnColor,
  },
  listSection: {
    gap: Spacing.sm,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  row: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 54,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: Radii.sm,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catName: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  defaultTag: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textMuted,
  },
  deleteIconBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
