import React, { useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { toDateInputString } from '../utils/dateUtils';
import { selectionTap } from '../utils/haptics';

interface DateFieldProps {
  value: Date;
  onChange: (date: Date) => void;
  label?: string;
}

export function DateField({ value, onChange, label = 'Date' }: DateFieldProps) {
  const { colors, isDark } = useTheme();
  const [showNativePicker, setShowNativePicker] = useState(false);

  const todayStr = toDateInputString(new Date());
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterdayStr = toDateInputString(yesterdayDate);
  const currentStr = toDateInputString(value);

  const handleNativeChange = (_event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') {
      setShowNativePicker(false);
    }
    if (selected) {
      onChange(selected);
    }
  };

  return (
    <View>
      <View style={styles.headerRow}>
        <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
        <View style={styles.quickRow}>
          <TouchableOpacity
            onPress={() => {
              selectionTap();
              onChange(new Date());
            }}
            style={[
              styles.quickPill,
              {
                backgroundColor:
                  currentStr === todayStr ? colors.primaryLight : colors.surfaceSecondary,
              },
            ]}
          >
            <Text
              style={[
                styles.quickText,
                {
                  color: currentStr === todayStr ? colors.primaryText : colors.textSecondary,
                },
              ]}
            >
              Today
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              selectionTap();
              onChange(yesterdayDate);
            }}
            style={[
              styles.quickPill,
              {
                backgroundColor:
                  currentStr === yesterdayStr ? colors.primaryLight : colors.surfaceSecondary,
              },
            ]}
          >
            <Text
              style={[
                styles.quickText,
                {
                  color:
                    currentStr === yesterdayStr ? colors.primaryText : colors.textSecondary,
                },
              ]}
            >
              Yesterday
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {Platform.OS === 'web' ? (
        <input
          type="date"
          aria-label={label}
          value={currentStr}
          onChange={(e) => {
            const txt = e.target.value;
            if (/^\d{4}-\d{2}-\d{2}$/.test(txt)) {
              const parsed = new Date(`${txt}T00:00:00`);
              if (!isNaN(parsed.getTime())) onChange(parsed);
            }
          }}
          style={{
            width: '100%',
            boxSizing: 'border-box',
            backgroundColor: colors.surfaceSecondary,
            border: `1px solid ${colors.border}`,
            borderRadius: 12,
            padding: '12px 14px',
            color: colors.text,
            fontSize: 15,
            fontWeight: 500,
            fontFamily: 'inherit',
            outline: 'none',
            colorScheme: isDark ? 'dark' : 'light',
          }}
        />
      ) : (
        <>
          <TouchableOpacity
            onPress={() => setShowNativePicker((v) => !v)}
            style={[
              styles.fieldBtn,
              {
                backgroundColor: colors.surfaceSecondary,
                borderColor: colors.border,
              },
            ]}
          >
            <Ionicons name="calendar-outline" size={18} color={colors.textSecondary} />
            <Text style={[styles.fieldText, { color: colors.text }]}>
              {value.toLocaleDateString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}
            </Text>
          </TouchableOpacity>

          {showNativePicker && (
            <DateTimePicker
              value={value}
              mode="date"
              display={Platform.OS === 'ios' ? 'inline' : 'default'}
              themeVariant={isDark ? 'dark' : 'light'}
              onChange={handleNativeChange}
            />
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  quickRow: {
    flexDirection: 'row',
    gap: 6,
  },
  quickPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  quickText: {
    fontSize: 11,
    fontWeight: '600',
  },
  fieldBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  fieldText: {
    fontSize: 15,
    fontWeight: '500',
  },
});
