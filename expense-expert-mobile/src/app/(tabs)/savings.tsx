import React, { useEffect, useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  BottomSheetModal,
  CalculatorInput,
  ConfirmModal,
  EmptyState,
  LoadingView,
  MonthPicker,
  ProgressBar,
  ScreenContainer,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import { useSelectedMonth } from '../../context/MonthContext';
import { useSettings } from '../../context/SettingsContext';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../theme/ThemeContext';
import { ExpenseCategory } from '../../models/expense.model';
import { BankAccount, BankAccountWithTotal, SavingEntry, SavingGoal } from '../../models/saving.model';
import { addExpense } from '../../services/expenseService';
import {
  addSavingEntry,
  deleteBankAccount,
  deleteGoal,
  subscribeAllGoals,
  subscribeAllSavingEntries,
  subscribeBankAccounts,
} from '../../services/savingService';
import { goalsAsOf, isGoalVisible } from '../../utils/asOf';
import { defaultDateForMonth, formatMonthLabel, getCurrentMonth } from '../../utils/dateUtils';
import { successNotification } from '../../utils/haptics';

export default function SavingsScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const { formatCurrency } = useSettings();
  const { showToast } = useToast();
  const router = useRouter();

  const { selectedMonth: currentMonth, setSelectedMonth: setCurrentMonth } = useSelectedMonth();
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [allGoals, setAllGoals] = useState<SavingGoal[]>([]);
  const [entries, setEntries] = useState<SavingEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Quick Save Modal
  const [saveGoalTarget, setSaveGoalTarget] = useState<SavingGoal | null>(null);
  const [saveAmount, setSaveAmount] = useState<number | null>(null);
  const [saveNote, setSaveNote] = useState('');
  const [markAsExpense, setMarkAsExpense] = useState(true);

  // Withdraw Modal
  const [withdrawTarget, setWithdrawTarget] = useState<SavingGoal | null>(null);
  const [withdrawAmount, setWithdrawAmount] = useState<number | null>(null);
  const [withdrawNote, setWithdrawNote] = useState('');

  // Delete Confirmations
  const [accountToDelete, setAccountToDelete] = useState<BankAccount | null>(null);
  const [goalToDelete, setGoalToDelete] = useState<SavingGoal | null>(null);

  useEffect(() => {
    if (!user) return;
    let aDone = false;
    let gDone = false;
    const u1 = subscribeBankAccounts(user.uid, (accs) => {
      setAccounts(accs);
      aDone = true;
      if (gDone) setIsLoading(false);
    });
    const u2 = subscribeAllGoals(user.uid, (goals) => {
      setAllGoals(goals);
      gDone = true;
      if (aDone) setIsLoading(false);
    });
    return () => {
      u1();
      u2();
    };
  }, [user]);

  useEffect(() => {
    if (!user) return;
    return subscribeAllSavingEntries(user.uid, setEntries);
  }, [user]);

  const goalViews = useMemo(
    () => goalsAsOf(allGoals, entries, currentMonth, getCurrentMonth()),
    [allGoals, entries, currentMonth]
  );

  const activeGoals = useMemo(
    () => goalViews.filter((g) => isGoalVisible(g, currentMonth)),
    [goalViews, currentMonth]
  );

  const accountsWithTotals = useMemo<BankAccountWithTotal[]>(() => {
    return accounts.map((acc) => {
      const totalSaved = goalViews
        .filter((g) => g.bankAccountId === acc.id)
        .reduce((sum, g) => sum + g.balance, 0);
      return { ...acc, totalSaved };
    });
  }, [accounts, goalViews]);

  // Never more than the goal held that month, nor more than it holds today.
  const withdrawView = goalViews.find((g) => g.id === withdrawTarget?.id);
  const available = withdrawView ? Math.min(withdrawView.balance, withdrawView.savedAmount) : 0;

  const handleConfirmSave = async () => {
    if (!user || !saveGoalTarget || !saveAmount || saveAmount <= 0) return;
    try {
      await addSavingEntry(
        user.uid,
        {
          goalId: saveGoalTarget.id,
          amount: saveAmount,
          type: 'deposit',
          date: defaultDateForMonth(currentMonth),
          note: saveNote.trim(),
        },
        currentMonth
      );

      if (markAsExpense) {
        await addExpense(user.uid, {
          title: `Saving: ${saveGoalTarget.purpose}`,
          description: saveNote.trim() || `Saving deposit for ${saveGoalTarget.purpose}`,
          amount: saveAmount,
          category: ExpenseCategory.Savings,
          date: defaultDateForMonth(currentMonth),
          isLoan: false,
          loanPersonId: null,
        });
      }

      successNotification();
      showToast('Saved successfully', 'success');
      setSaveGoalTarget(null);
    } catch {
      showToast('Failed to save', 'error');
    }
  };

  const handleConfirmWithdraw = async () => {
    if (!user || !withdrawTarget || !withdrawAmount || withdrawAmount <= 0) return;
    if (withdrawAmount > available) {
      showToast('Cannot withdraw more than saved amount', 'error');
      return;
    }
    try {
      await addSavingEntry(
        user.uid,
        {
          goalId: withdrawTarget.id,
          amount: withdrawAmount,
          type: 'withdrawal',
          date: defaultDateForMonth(currentMonth),
          note: withdrawNote.trim(),
        },
        currentMonth
      );
      successNotification();
      showToast('Withdrawal recorded', 'success');
      setWithdrawTarget(null);
    } catch {
      showToast('Failed to withdraw', 'error');
    }
  };

  const confirmDeleteAccount = async () => {
    if (!user || !accountToDelete) return;
    try {
      await deleteBankAccount(user.uid, accountToDelete.id);
      showToast('Account deleted', 'success');
    } catch {
      showToast('Failed to delete account', 'error');
    } finally {
      setAccountToDelete(null);
    }
  };

  const confirmDeleteGoal = async () => {
    if (!user || !goalToDelete) return;
    try {
      await deleteGoal(user.uid, goalToDelete.id);
      showToast('Saving goal deleted', 'success');
    } catch {
      showToast('Failed to delete goal', 'error');
    } finally {
      setGoalToDelete(null);
    }
  };

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.headerRow}>
          <Text style={[styles.title, { color: colors.text }]}>Savings</Text>
          <TouchableOpacity
            onPress={() => router.push('/savings/history')}
            style={[
              styles.historyBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="time-outline" size={16} color={colors.text} />
            <Text style={[styles.historyText, { color: colors.text }]}>History</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.controlsRow}>
          <MonthPicker currentMonth={currentMonth} onMonthChange={setCurrentMonth} />
          <View style={styles.addButtons}>
            <TouchableOpacity
              onPress={() => router.push('/savings/account-form')}
              style={[
                styles.secondaryBtn,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.secondaryBtnText, { color: colors.text }]}>+ Bank</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.push('/savings/goal-form')}
              style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={styles.primaryBtnText}>+ Goal</Text>
            </TouchableOpacity>
          </View>
        </View>

        {isLoading ? (
          <LoadingView />
        ) : (
          <View style={styles.sections}>
            {/* Bank Accounts Carousel */}
            <View>
              <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
                Bank Accounts
              </Text>
              {accountsWithTotals.length === 0 ? (
                <EmptyState
                  icon="🏦"
                  message="No bank accounts yet."
                  actionLabel="Add Bank Account"
                  onAction={() => router.push('/savings/account-form')}
                />
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.accountsCarousel}
                >
                  {accountsWithTotals.map((acc) => (
                    <View
                      key={acc.id}
                      style={[
                        styles.bankCard,
                        { backgroundColor: colors.surface, borderColor: colors.border },
                      ]}
                    >
                      <View style={styles.bankTop}>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.bankName, { color: colors.textMuted }]}>
                            {acc.bankName}
                          </Text>
                          <Text
                            style={[styles.accName, { color: colors.text }]}
                            numberOfLines={1}
                          >
                            {acc.accountName}
                          </Text>
                        </View>
                        <Text style={[styles.accNum, { color: colors.textMuted }]}>
                          •••• {acc.accountNumber}
                        </Text>
                      </View>

                      <Text style={[styles.bankTotal, { color: colors.success }]}>
                        {formatCurrency(acc.totalSaved)}
                      </Text>

                      <View
                        style={[styles.bankActions, { borderTopColor: colors.borderSubtle }]}
                      >
                        <TouchableOpacity
                          onPress={() =>
                            router.push({
                              pathname: '/savings/account-form',
                              params: { id: acc.id },
                            })
                          }
                        >
                          <Text style={[styles.actionLink, { color: colors.primary }]}>
                            Edit
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => setAccountToDelete(acc)}>
                          <Text style={[styles.actionLink, { color: colors.danger }]}>
                            Delete
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </ScrollView>
              )}
            </View>

            {/* Saving Goals */}
            <View>
              <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
                Saving Goals ({activeGoals.length})
              </Text>
              {activeGoals.length === 0 ? (
                <EmptyState
                  icon="🎯"
                  message="No active saving goals for this month."
                  actionLabel="Create Saving Goal"
                  onAction={() => router.push('/savings/goal-form')}
                />
              ) : (
                <View style={styles.goalsList}>
                  {activeGoals.map((goal) => {
                    const pct =
                      goal.targetAmount > 0
                        ? Math.min((goal.balance / goal.targetAmount) * 100, 100)
                        : 0;
                    return (
                      <View
                        key={goal.id}
                        style={[
                          styles.goalCard,
                          { backgroundColor: colors.surface, borderColor: colors.border },
                        ]}
                      >
                        <View style={styles.goalHeader}>
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.goalTitle, { color: colors.text }]}>
                              {goal.purpose}
                            </Text>
                            <Text style={[styles.goalPeriod, { color: colors.textMuted }]}>
                              {formatMonthLabel(goal.startMonth, true)} →{' '}
                              {formatMonthLabel(goal.endMonth, true)} (
                              {goal.durationValue} {goal.durationUnit})
                            </Text>
                          </View>
                          <Text style={[styles.goalPct, { color: colors.success }]}>
                            {pct.toFixed(0)}%
                          </Text>
                        </View>

                        <View style={styles.goalAmountsRow}>
                          <Text style={[styles.goalSaved, { color: colors.text }]}>
                            {formatCurrency(goal.balance)}
                          </Text>
                          <Text style={[styles.goalTarget, { color: colors.textMuted }]}>
                            of {formatCurrency(goal.targetAmount)}
                          </Text>
                        </View>

                        <ProgressBar percent={pct} color={colors.success} height={8} />

                        <View
                          style={[
                            styles.goalActions,
                            { borderTopColor: colors.borderSubtle },
                          ]}
                        >
                          <TouchableOpacity
                            onPress={() => {
                              setSaveGoalTarget(goal);
                              setSaveAmount(null);
                              setSaveNote('');
                              setMarkAsExpense(true);
                            }}
                            style={[
                              styles.goalActionBtn,
                              { backgroundColor: colors.primaryLight },
                            ]}
                          >
                            <Text
                              style={[
                                styles.goalActionText,
                                { color: colors.primaryText },
                              ]}
                            >
                              + Save
                            </Text>
                          </TouchableOpacity>

                          {Math.min(goal.balance, goal.savedAmount) > 0 && (
                            <TouchableOpacity
                              onPress={() => {
                                setWithdrawTarget(goal);
                                setWithdrawAmount(null);
                                setWithdrawNote('');
                              }}
                              style={[
                                styles.goalActionBtn,
                                { backgroundColor: colors.warningLight },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.goalActionText,
                                  { color: colors.warning },
                                ]}
                              >
                                - Withdraw
                              </Text>
                            </TouchableOpacity>
                          )}

                          <View style={{ flex: 1 }} />

                          <TouchableOpacity
                            accessibilityLabel={`Edit ${goal.purpose}`}
                            onPress={() =>
                              router.push({
                                pathname: '/savings/goal-form',
                                params: { id: goal.id },
                              })
                            }
                            style={styles.iconAction}
                          >
                            <Ionicons
                              name="create-outline"
                              size={18}
                              color={colors.textSecondary}
                            />
                          </TouchableOpacity>
                          <TouchableOpacity
                            accessibilityLabel={`Delete ${goal.purpose}`}
                            onPress={() => setGoalToDelete(goal)}
                            style={styles.iconAction}
                          >
                            <Ionicons
                              name="trash-outline"
                              size={18}
                              color={colors.danger}
                            />
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          </View>
        )}
      </ScrollView>

      {/* Quick Save Modal */}
      <BottomSheetModal
        visible={saveGoalTarget !== null}
        onClose={() => setSaveGoalTarget(null)}
        title={`Save to "${saveGoalTarget?.purpose ?? ''}"`}
      >
        <CalculatorInput
          testID="quick-save-amount"
          value={saveAmount}
          onChangeValue={setSaveAmount}
          hero
          autoFocus
        />

        <TextInput
          value={saveNote}
          onChangeText={setSaveNote}
          placeholder="Note (optional)"
          placeholderTextColor={colors.textMuted}
          style={[
            styles.modalInput,
            {
              backgroundColor: colors.surfaceSecondary,
              borderColor: colors.border,
              color: colors.text,
            },
          ]}
        />

        <View style={styles.switchRow}>
          <Text style={[styles.switchLabel, { color: colors.text }]}>
            Also record as expense
          </Text>
          <Switch
            testID="quick-save-expense-switch"
            value={markAsExpense}
            onValueChange={setMarkAsExpense}
            trackColor={{ false: colors.border, true: colors.primary }}
          />
        </View>

        <TouchableOpacity
          onPress={handleConfirmSave}
          disabled={!saveAmount || saveAmount <= 0}
          style={[
            styles.modalSubmit,
            {
              backgroundColor: colors.primary,
              opacity: !saveAmount || saveAmount <= 0 ? 0.5 : 1,
            },
          ]}
        >
          <Text style={styles.modalSubmitText}>Save Deposit</Text>
        </TouchableOpacity>
      </BottomSheetModal>

      {/* Withdraw Modal */}
      <BottomSheetModal
        visible={withdrawTarget !== null}
        onClose={() => setWithdrawTarget(null)}
        title={`Withdraw from "${withdrawTarget?.purpose ?? ''}"`}
      >
        <Text style={[styles.availableHint, { color: colors.textMuted }]}>
          Available: {formatCurrency(available)}
        </Text>
        <CalculatorInput
          testID="withdraw-amount"
          value={withdrawAmount}
          onChangeValue={setWithdrawAmount}
          hero
          autoFocus
        />

        <TextInput
          value={withdrawNote}
          onChangeText={setWithdrawNote}
          placeholder="Reason (optional)"
          placeholderTextColor={colors.textMuted}
          style={[
            styles.modalInput,
            {
              backgroundColor: colors.surfaceSecondary,
              borderColor: colors.border,
              color: colors.text,
            },
          ]}
        />

        <TouchableOpacity
          onPress={handleConfirmWithdraw}
          disabled={
            !withdrawAmount ||
            withdrawAmount <= 0 ||
            withdrawAmount > available
          }
          style={[
            styles.modalSubmit,
            {
              backgroundColor: colors.warning,
              opacity:
                !withdrawAmount ||
                withdrawAmount <= 0 ||
                withdrawAmount > available
                  ? 0.5
                  : 1,
            },
          ]}
        >
          <Text style={styles.modalSubmitText}>Withdraw</Text>
        </TouchableOpacity>
      </BottomSheetModal>

      <ConfirmModal
        visible={accountToDelete !== null}
        title="Delete Bank Account"
        message="Are you sure you want to delete this bank account?"
        confirmLabel="Delete"
        destructive
        onConfirm={confirmDeleteAccount}
        onCancel={() => setAccountToDelete(null)}
      />

      <ConfirmModal
        visible={goalToDelete !== null}
        title="Delete Saving Goal"
        message="Are you sure you want to delete this saving goal?"
        confirmLabel="Delete"
        destructive
        onConfirm={confirmDeleteGoal}
        onCancel={() => setGoalToDelete(null)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
  },
  historyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  historyText: {
    fontSize: 13,
    fontWeight: '600',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 20,
    flexWrap: 'wrap',
  },
  addButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  secondaryBtn: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  primaryBtn: {
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  sections: {
    gap: 24,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  accountsCarousel: {
    gap: 12,
  },
  bankCard: {
    width: 220,
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  bankTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  bankName: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  accName: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 2,
  },
  accNum: {
    fontSize: 11,
    fontWeight: '600',
  },
  bankTotal: {
    fontSize: 22,
    fontWeight: '800',
  },
  bankActions: {
    flexDirection: 'row',
    gap: 16,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  actionLink: {
    fontSize: 12,
    fontWeight: '700',
  },
  goalsList: {
    gap: 12,
  },
  goalCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  goalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  goalTitle: {
    fontSize: 16,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  goalPeriod: {
    fontSize: 12,
    marginTop: 2,
  },
  goalPct: {
    fontSize: 15,
    fontWeight: '800',
  },
  goalAmountsRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  goalSaved: {
    fontSize: 18,
    fontWeight: '800',
  },
  goalTarget: {
    fontSize: 13,
  },
  goalActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  goalActionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  goalActionText: {
    fontSize: 12,
    fontWeight: '700',
  },
  iconAction: {
    padding: 6,
  },
  modalInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    marginTop: 14,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  switchLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  modalSubmit: {
    marginTop: 18,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  modalSubmitText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  availableHint: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 10,
  },
});
