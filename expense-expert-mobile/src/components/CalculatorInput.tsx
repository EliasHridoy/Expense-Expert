import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextStyle,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { useSettings } from '../context/SettingsContext';
import { evaluateMathExpression, isMathExpression } from '../utils/mathEvaluator';
import { lightTap } from '../utils/haptics';

interface CalculatorInputProps {
  value: number | null;
  onChangeValue: (val: number | null) => void;
  placeholder?: string;
  hero?: boolean;
  showOperatorBar?: boolean;
  style?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
  autoFocus?: boolean;
  testID?: string;
}

const OPERATORS = ['+', '-', '*', '/', '(', ')'];

export function CalculatorInput({
  value,
  onChangeValue,
  placeholder = '0',
  hero = false,
  showOperatorBar = true,
  style,
  inputStyle,
  autoFocus = false,
  testID,
}: CalculatorInputProps) {
  const { colors } = useTheme();
  const { currencySymbol } = useSettings();
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [text, setText] = useState(value != null && value !== 0 ? String(value) : '');
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setText(value != null && value !== 0 ? String(value) : '');
    }
  }, [value, focused]);

  const evaluated = useMemo(() => {
    if (!text.trim()) return null;
    if (isMathExpression(text)) {
      return evaluateMathExpression(text);
    }
    const n = Number(text);
    return Number.isFinite(n) ? n : null;
  }, [text]);

  const isExpr = isMathExpression(text);

  const handleChangeText = (next: string) => {
    setText(next);
    if (!next.trim()) {
      onChangeValue(null);
      return;
    }
    const val = isMathExpression(next) ? evaluateMathExpression(next) : Number(next);
    if (val !== null && Number.isFinite(val)) {
      onChangeValue(val);
    }
  };

  const commitEvaluation = () => {
    if (!text.trim()) {
      onChangeValue(null);
      return;
    }
    const val = isMathExpression(text) ? evaluateMathExpression(text) : Number(text);
    if (val !== null && Number.isFinite(val)) {
      setText(String(val));
      onChangeValue(val);
    }
  };

  const appendToken = (token: string) => {
    lightTap();
    const next = `${text}${token}`;
    handleChangeText(next);
    inputRef.current?.focus();
  };

  const handleClear = () => {
    lightTap();
    setText('');
    onChangeValue(null);
    inputRef.current?.focus();
  };

  // Prevent web mousedown from blurring TextInput and unmounting the operator bar before onPress fires.
  const preventBlurOnWeb =
    Platform.OS === 'web'
      ? ({ onMouseDown: (e: { preventDefault: () => void }) => e.preventDefault() } as object)
      : {};

  return (
    <View style={style}>
      <View
        style={[
          styles.inputWrapper,
          hero ? styles.heroWrapper : styles.standardWrapper,
          {
            backgroundColor: colors.surfaceSecondary,
            borderColor: focused ? colors.primary : colors.border,
          },
        ]}
      >
        {currencySymbol ? (
          <Text
            style={[
              hero ? styles.heroCurrency : styles.stdCurrency,
              { color: colors.textMuted },
            ]}
          >
            {currencySymbol}
          </Text>
        ) : null}

        <TextInput
          ref={inputRef}
          testID={testID}
          value={text}
          onChangeText={handleChangeText}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            commitEvaluation();
          }}
          onSubmitEditing={commitEvaluation}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          keyboardType="numbers-and-punctuation"
          autoFocus={autoFocus}
          style={[
            hero ? styles.heroInput : styles.stdInput,
            { color: colors.text },
            inputStyle,
          ]}
        />

        {isExpr && evaluated !== null && (
          <TouchableOpacity
            {...preventBlurOnWeb}
            onPress={() => {
              lightTap();
              commitEvaluation();
            }}
            style={[styles.previewPill, { backgroundColor: colors.primaryLight }]}
          >
            <Text style={[styles.previewText, { color: colors.primaryText }]}>
              = {evaluated}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {showOperatorBar && focused && (
        <View style={styles.operatorRow} {...preventBlurOnWeb}>
          {OPERATORS.map((op) => (
            <TouchableOpacity
              key={op}
              onPress={() => appendToken(op)}
              style={[
                styles.opPill,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.opText, { color: colors.text }]}>
                {op === '*' ? '×' : op === '/' ? '÷' : op}
              </Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            onPress={handleClear}
            style={[
              styles.opPill,
              { backgroundColor: colors.dangerLight, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.opText, { color: colors.danger }]}>C</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  heroWrapper: {
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  standardWrapper: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  heroCurrency: {
    fontSize: 22,
    fontWeight: '700',
    marginRight: 6,
  },
  stdCurrency: {
    fontSize: 15,
    fontWeight: '600',
    marginRight: 4,
  },
  heroInput: {
    flex: 1,
    minWidth: 0,
    width: '100%',
    fontSize: 30,
    fontWeight: '800',
    textAlign: 'center',
    padding: 0,
  },
  stdInput: {
    flex: 1,
    minWidth: 0,
    width: '100%',
    fontSize: 16,
    fontWeight: '600',
    padding: 0,
  },
  previewPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    marginLeft: 6,
  },
  previewText: {
    fontSize: 12,
    fontWeight: '700',
  },
  operatorRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
    justifyContent: 'center',
  },
  opPill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  opText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
