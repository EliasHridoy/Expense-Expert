import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { useCategories } from '../context/CategoryContext';
import { selectionTap } from '../utils/haptics';

interface SubcategoryPickerProps {
  value: string;
  onChangeValue: (val: string) => void;
  label?: string;
  placeholder?: string;
}

export function SubcategoryPicker({
  value,
  onChangeValue,
  label = 'Subcategory (Optional)',
  placeholder = 'e.g. Groceries, Fuel, Coffee...',
}: SubcategoryPickerProps) {
  const { colors } = useTheme();
  const { allSubcategories } = useCategories();
  const [focused, setFocused] = useState(false);

  const suggestions = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return allSubcategories.slice(0, 8);
    return allSubcategories
      .filter((s) => s.toLowerCase().includes(q))
      .slice(0, 8);
  }, [allSubcategories, value]);

  return (
    <View>
      <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeValue}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        style={[
          styles.input,
          {
            backgroundColor: colors.surface,
            borderColor: focused ? colors.primary : colors.border,
            color: colors.text,
          },
        ]}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
        keyboardShouldPersistTaps="handled"
      >
        {suggestions.map((sub) => {
          const active = value.trim().toLowerCase() === sub.toLowerCase();
          return (
            <TouchableOpacity
              key={sub}
              onPress={() => {
                selectionTap();
                onChangeValue(active ? '' : sub);
              }}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.primaryLight : colors.surfaceSecondary,
                  borderColor: active ? colors.primary : 'transparent',
                },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  { color: active ? colors.primaryText : colors.textSecondary },
                ]}
              >
                {sub}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
  },
  chipsRow: {
    gap: 8,
    paddingTop: 10,
    paddingBottom: 2,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
