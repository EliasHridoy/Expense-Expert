import React from 'react';
import { StyleProp, StyleSheet, Text, TextStyle } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { useSettings } from '../context/SettingsContext';

interface AmountTextProps {
  amount: number;
  type?: 'expense' | 'income' | 'neutral';
  decimals?: number;
  showPrefix?: boolean;
  style?: StyleProp<TextStyle>;
}

export function AmountText({
  amount,
  type = 'neutral',
  decimals = 0,
  showPrefix = true,
  style,
}: AmountTextProps) {
  const { colors } = useTheme();
  const { formatCurrency } = useSettings();

  const prefix =
    showPrefix && type === 'expense' ? '-' : showPrefix && type === 'income' ? '+' : '';

  const color =
    type === 'expense'
      ? colors.danger
      : type === 'income'
      ? colors.success
      : colors.text;

  return (
    <Text style={[styles.text, { color }, style]}>
      {prefix}
      {formatCurrency(Math.abs(amount), decimals)}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: {
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
