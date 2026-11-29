import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  CalculatorInput,
  EmptyState,
  LoadingView,
  ProgressBar,
  ScreenContainer,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../theme/ThemeContext';
import {
  DraftApplication,
  DraftApplicationStatus,
  ExpenseDraft,
} from '../../models/expense-draft.model';
import {
  recordInstallmentPayment,
  subscribeApplicationById,
  subscribeDraftById,
} from '../../services/expenseDraftService';
import { computeSuggestedInstallment } from '../../utils/calculations';
import { formatMonthLabel } from '../../utils/dateUtils';
import { successNotification } from '../../utils/haptics';

export default function DraftApplyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const { formatCurrency } = useSettings();
  const { showToast } = useToast();
  const router = useRouter();

  const [application, setApplication] = useState<DraftApplication | null>(null);
  const [draft, setDraft] = useState<ExpenseDraft | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [paymentAmount, setPaymentAmount] = useState<number | null>(null);
  const [isRecording, setIsRecording] = useState(false);

  useEffect(() => {
    if (!user || !id) return;
    return subscribeApplicationById(user.uid, id, (app) => {
      setApplication(app);
      if (!app) setIsLoading(false);
    });
  }, [user, id]);

  useEffect(() => {
    if (!user || !application?.draftId) return;
    return subscribeDraftById(user.uid, application.draftId, (d) => {
      setDraft(d);
      setIsLoading(false);
    });
  }, [user, application?.draftId]);

  const suggested = useMemo(
    () => (application ? computeSuggestedInstallment(application) : 0),
    [application]
  );

  const handlePay = async () => {
    if (!user || !application || !draft || !paymentAmount || paymentAmount <= 0) return;
    setIsRecording(true);
    try {
      await recordInstallmentPayment(user.uid, application, paymentAmount, draft);
      successNotification();
      showToast('Payment recorded', 'success');
      setPaymentAmount(null);
    } catch {
      showToast('Failed to record payment', 'error');
    } finally {
      setIsRecording(false);
    }
  };

  const pct =
    application && application.targetAmount > 0
      ? Math.min((application.paidAmount / application.targetAmount) * 100, 100)
      : 0;

  return (
    <ScreenContainer keyboardAvoiding>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
          {draft?.title || 'Draft Payment'}
        </Text>
        <View style={{ width: 38 }} />
      </View>

      {isLoading ? (
        <LoadingView />
      ) : !application || !draft ? (
        <View style={styles.pad}>
          <EmptyState icon="📋" message="Draft application not found." />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={[styles.monthLabel, { color: colors.textMuted }]}>
            {formatMonthLabel(application.month, false)}
          </Text>

          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.rowBetween}>
              <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                {application.installmentsPaid}/{application.totalInstallments} installments
              </Text>
              <Text style={[styles.metaText, { color: colors.text }]}>
                {pct.toFixed(0)}%
              </Text>
            </View>
            <ProgressBar
              percent={pct}
              color={
                application.status === DraftApplicationStatus.Completed
                  ? colors.success
                  : colors.primary
              }
              height={8}
            />

            <View style={styles.stats}>
              <View style={styles.rowBetween}>
                <Text style={[styles.statLabel, { color: colors.textMuted }]}>Target</Text>
                <Text style={[styles.statVal, { color: colors.text }]}>
                  {formatCurrency(application.targetAmount)}
                </Text>
              </View>
              <View style={styles.rowBetween}>
                <Text style={[styles.statLabel, { color: colors.textMuted }]}>Paid</Text>
                <Text style={[styles.statVal, { color: colors.success }]}>
                  {formatCurrency(application.paidAmount)}
                </Text>
              </View>
              <View style={styles.rowBetween}>
                <Text style={[styles.statLabel, { color: colors.text }]}>Remaining</Text>
                <Text style={[styles.statVal, { color: colors.danger }]}>
                  {formatCurrency(Math.max(0, application.targetAmount - application.paidAmount))}
                </Text>
              </View>
            </View>
          </View>

          {application.status !== DraftApplicationStatus.Completed && (
            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.rowBetween}>
                <Text style={[styles.cardTitle, { color: colors.text }]}>
                  Record Payment
                </Text>
                <TouchableOpacity
                  onPress={() => setPaymentAmount(suggested)}
                  style={[
                    styles.suggestedPill,
                    { backgroundColor: colors.primaryLight },
                  ]}
                >
                  <Text style={[styles.suggestedText, { color: colors.primaryText }]}>
                    Use {formatCurrency(suggested)}
                  </Text>
                </TouchableOpacity>
              </View>

              <CalculatorInput
                value={paymentAmount}
                onChangeValue={setPaymentAmount}
                placeholder={`Suggested: ${suggested}`}
              />

              <TouchableOpacity
                onPress={handlePay}
                disabled={!paymentAmount || paymentAmount <= 0 || isRecording}
                style={[
                  styles.payBtn,
                  {
                    backgroundColor: colors.primary,
                    opacity:
                      !paymentAmount || paymentAmount <= 0 || isRecording ? 0.5 : 1,
                  },
                ]}
              >
                <Text style={styles.payBtnText}>
                  {isRecording ? 'Recording...' : 'Record Payment'}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {application.payments.length > 0 && (
            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                Payment History
              </Text>
              {application.payments.map((p, idx) => (
                <View
                  key={`${p.expenseId}-${idx}`}
                  style={[
                    styles.historyRow,
                    { borderBottomColor: colors.borderSubtle },
                  ]}
                >
                  <Text style={[styles.historyLabel, { color: colors.textSecondary }]}>
                    Installment {idx + 1}
                  </Text>
                  <Text style={[styles.historyAmt, { color: colors.text }]}>
                    {formatCurrency(p.amount)}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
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
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 8,
  },
  pad: { padding: 16 },
  scrollContent: {
    padding: 16,
    gap: 16,
  },
  monthLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metaText: {
    fontSize: 13,
    fontWeight: '600',
  },
  stats: {
    gap: 8,
    marginTop: 4,
  },
  statLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  statVal: {
    fontSize: 15,
    fontWeight: '700',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  suggestedPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  suggestedText: {
    fontSize: 12,
    fontWeight: '700',
  },
  payBtn: {
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  payBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  historyLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  historyAmt: {
    fontSize: 14,
    fontWeight: '700',
  },
});
