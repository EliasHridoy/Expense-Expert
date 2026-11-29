import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { formatMonthLabel, shiftMonth } from '../utils/dateUtils';
import { selectionTap } from '../utils/haptics';

interface MonthFieldProps {
  value: string;
  onChange: (month: string) => void;
  label?: string;
}

export function MonthField({ value, onChange, label = 'Start Month' }: MonthFieldProps) {
  const { colors } = useTheme();

  return (
    <View>
      <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
      <View
        style={[
          styles.row,
          { backgroundColor: colors.surfaceSecondary, borderColor: colors.border },
        ]}
      >
        <TouchableOpacity
          onPress={() => {
            selectionTap();
            onChange(shiftMonth(value, -1));
          }}
          style={styles.btn}
        >
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </TouchableOpacity>

        <Text style={[styles.monthText, { color: colors.text }]}>
          {formatMonthLabel(value, false)}
        </Text>

        <TouchableOpacity
          onPress={() => {
            selectionTap();
            onChange(shiftMonth(value, 1));
          }}
          style={styles.btn}
        >
          <Ionicons name="chevron-forward" size={20} color={colors.text} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  btn: {
    padding: 6,
  },
  monthText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
