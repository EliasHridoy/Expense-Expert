import React, { useEffect, useState } from 'react';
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
import { LoadingView, ScreenContainer } from '../../components';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../theme/ThemeContext';
import {
  addBankAccount,
  getBankAccountById,
  updateBankAccount,
} from '../../services/savingService';
import { successNotification } from '../../utils/haptics';

export default function BankAccountFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const { showToast } = useToast();
  const router = useRouter();

  const isEditMode = Boolean(id);
  const [step, setStep] = useState<1 | 2>(1);
  const [isLoading, setIsLoading] = useState(isEditMode);
  const [isSaving, setIsSaving] = useState(false);

  const [accountName, setAccountName] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');

  useEffect(() => {
    if (!user || !id) return;
    getBankAccountById(user.uid, id)
      .then((acc) => {
        if (acc) {
          setAccountName(acc.accountName);
          setBankName(acc.bankName);
          setAccountNumber(acc.accountNumber);
        }
      })
      .finally(() => setIsLoading(false));
  }, [user, id]);

  const canProceed = Boolean(accountName.trim()) && Boolean(bankName.trim());

  const handleSubmit = async () => {
    if (!user || !canProceed || !accountNumber.trim()) return;
    setIsSaving(true);
    try {
      const dto = {
        accountName: accountName.trim(),
        bankName: bankName.trim(),
        accountNumber: accountNumber.trim(),
      };
      if (isEditMode && id) {
        await updateBankAccount(user.uid, id, dto);
        showToast('Account updated', 'success');
      } else {
        await addBankAccount(user.uid, dto);
        showToast('Account added', 'success');
      }
      successNotification();
      router.back();
    } catch {
      showToast('Failed to save account', 'error');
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
            {isEditMode ? 'Edit Account' : 'Add Bank Account'}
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
                What account is this?
              </Text>
              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.label, { color: colors.textSecondary }]}>
                  Account Name
                </Text>
                <TextInput
                  value={accountName}
                  onChangeText={setAccountName}
                  placeholder="e.g., Savings Account"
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
                  Bank Name
                </Text>
                <TextInput
                  value={bankName}
                  onChangeText={setBankName}
                  placeholder="e.g., City Bank"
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
              </View>
            </View>
          ) : (
            <View style={styles.stepContent}>
              <Text style={[styles.stepHeading, { color: colors.text }]}>
                Account Details
              </Text>
              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.label, { color: colors.textSecondary }]}>
                  Account Number (last 4 digits)
                </Text>
                <TextInput
                  value={accountNumber}
                  onChangeText={setAccountNumber}
                  maxLength={4}
                  keyboardType="number-pad"
                  placeholder="••••"
                  placeholderTextColor={colors.textMuted}
                  style={[
                    styles.digitsInput,
                    {
                      backgroundColor: colors.surfaceSecondary,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                />

                <View
                  style={[
                    styles.summaryBox,
                    {
                      backgroundColor: colors.surfaceSecondary,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.summaryTitle, { color: colors.text }]}>
                    {accountName} • {bankName}
                  </Text>
                  <Text style={[styles.summarySub, { color: colors.textMuted }]}>
                    •••• {accountNumber || '----'}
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
              disabled={!accountNumber.trim() || isSaving}
              style={[
                styles.ctaBtn,
                {
                  backgroundColor: colors.success,
                  opacity: !accountNumber.trim() || isSaving ? 0.5 : 1,
                },
              ]}
            >
              <Text style={styles.ctaText}>
                {isSaving
                  ? 'Saving...'
                  : isEditMode
                  ? 'Update Account'
                  : 'Add Account'}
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
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  digitsInput: {
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 16,
    fontSize: 24,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: 8,
  },
  summaryBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginTop: 16,
    gap: 4,
  },
  summaryTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  summarySub: {
    fontSize: 12,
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
