import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { formatMonthLabel, getCurrentMonth, shiftMonth } from '../utils/dateUtils';
import { selectionTap } from '../utils/haptics';

interface MonthPickerProps {
  currentMonth: string;
  onMonthChange: (month: string) => void;
  shortLabel?: boolean;
}

export function MonthPicker({
  currentMonth,
  onMonthChange,
  shortLabel = true,
}: MonthPickerProps) {
  const { colors } = useTheme();
  const isCurrent = currentMonth === getCurrentMonth();

  const handleShift = (delta: number) => {
    selectionTap();
    onMonthChange(shiftMonth(currentMonth, delta));
  };

  const handleReset = () => {
    if (!isCurrent) {
      selectionTap();
      onMonthChange(getCurrentMonth());
    }
  };

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <TouchableOpacity
        onPress={() => handleShift(-1)}
        style={styles.arrowBtn}
        hitSlop={8}
        accessibilityLabel="Previous month"
      >
        <Ionicons name="chevron-back" size={18} color={colors.textSecondary} />
      </TouchableOpacity>

      <TouchableOpacity
        onPress={handleReset}
        activeOpacity={isCurrent ? 1 : 0.7}
        style={styles.labelBtn}
      >
        <Text style={[styles.label, { color: colors.text }]}>
          {formatMonthLabel(currentMonth, shortLabel)}
        </Text>
        {!isCurrent && (
          <View style={[styles.dot, { backgroundColor: colors.primary }]} />
        )}
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => handleShift(1)}
        style={styles.arrowBtn}
        hitSlop={8}
        accessibilityLabel="Next month"
      >
        <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 4,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  arrowBtn: {
    padding: 6,
    borderRadius: 8,
  },
  labelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    gap: 6,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});
