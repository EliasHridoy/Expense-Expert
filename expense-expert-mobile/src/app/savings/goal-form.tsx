import React, { useEffect, useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  CalculatorInput,
  LoadingView,
  MonthField,
  ScreenContainer,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import { useSelectedMonth } from '../../context/MonthContext';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../theme/ThemeContext';
import { BankAccount, DurationUnit } from '../../models/saving.model';
import {
  addGoal,
  getSavingGoalById,
  subscribeBankAccounts,
  updateGoal,
} from '../../services/savingService';
import {
  computeEndMonth,
  formatMonthLabel,
} from '../../utils/dateUtils';
import { selectionTap, successNotification } from '../../utils/haptics';

const DURATION_PRESETS: Array<{ label: string; value: number; unit: DurationUnit }> = [
  { label: '1 Month', value: 1, unit: 'months' },
  { label: '3 Months', value: 3, unit: 'months' },
  { label: '6 Months', value: 6, unit: 'months' },
  { label: '1 Year', value: 1, unit: 'years' },
  { label: '2 Years', value: 2, unit: 'years' },
  { label: '3 Years', value: 3, unit: 'years' },
];

export default function SavingGoalFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const { showToast } = useToast();
  const router = useRouter();

  const { selectedMonth } = useSelectedMonth();
  const isEditMode = Boolean(id);
  const [step, setStep] = useState<1 | 2>(1);
  const [isLoading, setIsLoading] = useState(isEditMode);
  const [isSaving, setIsSaving] = useState(false);

  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [purpose, setPurpose] = useState('');
  const [targetAmount, setTargetAmount] = useState<number | null>(null);
  const [bankAccountId, setBankAccountId] = useState('');
  const [startMonth, setStartMonth] = useState(selectedMonth);
  const [durationValue, setDurationValue] = useState(6);
  const [durationUnit, setDurationUnit] = useState<DurationUnit>('months');

  useEffect(() => {
    if (!user) return;
    return subscribeBankAccounts(user.uid, (accs) => {
      setAccounts(accs);
      if (!isEditMode && accs.length > 0 && !bankAccountId) {
        setBankAccountId(accs[0].id);
      }
    });
  }, [user, isEditMode, bankAccountId]);

  useEffect(() => {
    if (!user || !id) return;
    getSavingGoalById(user.uid, id)
      .then((goal) => {
        if (goal) {
          setPurpose(goal.purpose);
          setTargetAmount(goal.targetAmount);
          setBankAccountId(goal.bankAccountId);
          setStartMonth(goal.startMonth);
          setDurationValue(goal.durationValue);
          setDurationUnit(goal.durationUnit);
        }
      })
      .finally(() => setIsLoading(false));
  }, [user, id]);

  const endMonthLabel = useMemo(() => {
    const end = computeEndMonth(startMonth, Math.max(1, durationValue), durationUnit);
    return formatMonthLabel(end, false);
  }, [startMonth, durationValue, durationUnit]);

  const canProceed = Boolean(purpose.trim()) && targetAmount !== null && targetAmount > 0;

  const handleSubmit = async () => {
    if (!user || !canProceed || !bankAccountId) return;
    setIsSaving(true);
    try {
      const dto = {
        purpose: purpose.trim(),
        targetAmount: targetAmount!,
        bankAccountId,
        startMonth,
        durationValue: Math.max(1, durationValue),
        durationUnit,
      };
      if (isEditMode && id) {
        await updateGoal(user.uid, id, dto);
        showToast('Goal updated', 'success');
      } else {
        await addGoal(user.uid, dto);
        showToast('Goal created', 'success');
      }
      successNotification();
      router.back();
    } catch {
      showToast('Failed to save goal', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <ScreenContainer keyboardAvoiding edges={['top', 'bottom']}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          {step > 1 && (
            <TouchableOpacity
              onPress={() => setStep(1)}
              style={[styles.circleBtn, { backgroundColor: colors.surfaceSecondary }]}
            >
              <Ionicons name="chevron-back" size={20} color={colors.text} />
            </TouchableOpacity>
          )}
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            {isEditMode ? 'Edit Saving Goal' : 'New Saving Goal'}
          </Text>
        </View>
        <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="close" size={24} color={colors.textMuted} />
        </TouchableOpacity>
      </View>

      <View style={styles.stepBar}>
        {[1, 2].map((s) => (
          <View
            key={s}
            style={[
              styles.stepSegment,
              {
                backgroundColor:
                  step >= s ? colors.primary : colors.surfaceSecondary,
              },
            ]}
          />
        ))}
      </View>

      {isLoading ? (
        <LoadingView />
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {step === 1 ? (
            <View style={styles.stepContent}>
              <Text style={[styles.stepHeading, { color: colors.text }]}>
                What are you saving for?
              </Text>
              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.label, { color: colors.textSecondary }]}>
                  Purpose
                </Text>
                <TextInput
                  value={purpose}
                  onChangeText={setPurpose}
                  placeholder="e.g., Travel, Emergency Fund"
                  placeholderTextColor={colors.textMuted}
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.surfaceSecondary,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                />

                <Text
                  style={[styles.label, { color: colors.textSecondary, marginTop: 14 }]}
                >
                  Target Amount
                </Text>
                <CalculatorInput
                  value={targetAmount}
                  onChangeValue={setTargetAmount}
                  hero
                />
              </View>
            </View>
          ) : (
            <View style={styles.stepContent}>
              <Text style={[styles.stepHeading, { color: colors.text }]}>
                Account & Timeline
              </Text>
              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.label, { color: colors.textSecondary }]}>
                  Bank Account
                </Text>
                {accounts.length === 0 ? (
                  <TouchableOpacity
                    onPress={() => router.push('/savings/account-form')}
                    style={[
                      styles.addAccBtn,
                      { backgroundColor: colors.primaryLight },
                    ]}
                  >
                    <Text style={[styles.addAccText, { color: colors.primaryText }]}>
                      + Add a Bank Account First
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.accRow}
                  >
                    {accounts.map((acc) => {
                      const active = bankAccountId === acc.id;
                      return (
                        <TouchableOpacity
                          key={acc.id}
                          onPress={() => {
                            selectionTap();
                            setBankAccountId(acc.id);
                          }}
                          style={[
                            styles.accChip,
                            {
                              backgroundColor: active
                                ? colors.primaryLight
                                : colors.surfaceSecondary,
                              borderColor: active ? colors.primary : colors.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.accChipText,
                              { color: active ? colors.primaryText : colors.text },
                            ]}
                          >
                            {acc.accountName} ({acc.bankName})
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                )}

                <View style={{ marginTop: 16 }}>
                  <MonthField value={startMonth} onChange={setStartMonth} />
                </View>

                <Text
                  style={[styles.label, { color: colors.textSecondary, marginTop: 16 }]}
                >
                  Duration
                </Text>
                <View style={styles.presetGrid}>
                  {DURATION_PRESETS.map((p) => {
                    const active =
                      durationValue === p.value && durationUnit === p.unit;
                    return (
                      <TouchableOpacity
                        key={p.label}
                        onPress={() => {
                          selectionTap();
                          setDurationValue(p.value);
                          setDurationUnit(p.unit);
                        }}
                        style={[
                          styles.presetBtn,
                          {
                            backgroundColor: active
                              ? colors.primary
                              : colors.surfaceSecondary,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.presetText,
                            { color: active ? '#FFFFFF' : colors.text },
                          ]}
                        >
                          {p.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View
                  style={[
                    styles.periodBox,
                    {
                      backgroundColor: colors.primaryLight,
                      borderColor: colors.primary,
                    },
                  ]}
                >
                  <Text style={[styles.periodText, { color: colors.primaryText }]}>
                    {formatMonthLabel(startMonth, true)} → {endMonthLabel}
                  </Text>
                </View>
              </View>
            </View>
          )}
        </ScrollView>
      )}

      {!isLoading && (
        <View
          style={[
            styles.footer,
            { backgroundColor: colors.background, borderTopColor: colors.border },
          ]}
        >
          {step === 1 ? (
            <TouchableOpacity
              onPress={() => setStep(2)}
              disabled={!canProceed}
              style={[
                styles.ctaBtn,
                { backgroundColor: colors.primary, opacity: canProceed ? 1 : 0.5 },
              ]}
            >
              <Text style={styles.ctaText}>Continue</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={handleSubmit}
              disabled={!bankAccountId || isSaving}
              style={[
                styles.ctaBtn,
                {
                  backgroundColor: colors.success,
                  opacity: !bankAccountId || isSaving ? 0.5 : 1,
                },
              ]}
            >
              <Text style={styles.ctaText}>
                {isSaving
                  ? 'Saving...'
                  : isEditMode
                  ? 'Update Goal'
                  : 'Create Goal'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  circleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  stepBar: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  stepSegment: {
    flex: 1,
    height: 5,
    borderRadius: 3,
  },
  scrollContent: {
    padding: 16,
  },
  stepContent: {
    gap: 18,
  },
  stepHeading: {
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  addAccBtn: {
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
  },
  addAccText: {
    fontSize: 13,
    fontWeight: '700',
  },
  accRow: {
    gap: 8,
  },
  accChip: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  accChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  presetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetBtn: {
    width: '31%',
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  presetText: {
    fontSize: 12,
    fontWeight: '700',
  },
  periodBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginTop: 16,
    alignItems: 'center',
  },
  periodText: {
    fontSize: 13,
    fontWeight: '700',
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
  },
  ctaBtn: {
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: 'center',
  },
  ctaText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
});
