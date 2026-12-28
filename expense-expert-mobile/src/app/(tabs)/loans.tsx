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
  DateField,
  EmptyState,
  LoadingView,
  MonthPicker,
  PersonPicker,
  ScreenContainer,
  SegmentedControl,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import { useSelectedMonth } from '../../context/MonthContext';
import { useSettings } from '../../context/SettingsContext';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../theme/ThemeContext';
import { Expense } from '../../models/expense.model';
import { LoanTaken } from '../../models/loan.model';
import { Person } from '../../models/person.model';
import {
  addExpense,
  clearLoanGiven,
  recordLoanGivenRepayment,
  subscribeAllLoansGiven,
} from '../../services/expenseService';
import {
  addLoanTaken,
  recordLoanTakenRepayment,
  subscribeAllLoansTaken,
  subscribeLoanGivenReturns,
  subscribeLoanTakenRepayments,
} from '../../services/loanService';
import { addPersonIfNotExists, subscribePersons } from '../../services/personService';
import { allocateFifoRepayment } from '../../utils/calculations';
import { AsOfLoan, DatedAmount, loansGivenAsOf, loansTakenAsOf } from '../../utils/asOf';
import { defaultDateForMonth, getCurrentMonth, toDate } from '../../utils/dateUtils';
import { selectionTap, successNotification } from '../../utils/haptics';

type LoanTab = 'taken' | 'given';

interface LoanPersonRow<T> {
  person: Person;
  totalAmount: number;
  totalRepaid: number;
  outstanding: number;
  payable: number;
  loans: AsOfLoan<T>[];
}

function buildRows<T extends { amount: number; date: Date }>(
  views: AsOfLoan<T>[],
  personIdOf: (loan: T) => string | null,
  persons: Map<string, Person>
): LoanPersonRow<T>[] {
  const map = new Map<string, LoanPersonRow<T>>();
  for (const view of views) {
    const personId = personIdOf(view.loan);
    const person = personId ? persons.get(personId) : undefined;
    if (!personId || !person) continue;
    const row = map.get(personId) || {
      person,
      totalAmount: 0,
      totalRepaid: 0,
      outstanding: 0,
      payable: 0,
      loans: [],
    };
    row.totalAmount += view.loan.amount;
    row.totalRepaid += view.repaid;
    row.outstanding += view.outstanding;
    row.payable += view.payable;
    row.loans.push(view);
    map.set(personId, row);
  }
  const rows = Array.from(map.values());
  rows.forEach((r) =>
    r.loans.sort((a, b) => toDate(a.loan.date).getTime() - toDate(b.loan.date).getTime())
  );
  return rows;
}

export default function LoansScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const { formatCurrency } = useSettings();
  const { showToast } = useToast();
  const router = useRouter();
  const { selectedMonth, setSelectedMonth } = useSelectedMonth();

  const [activeTab, setActiveTab] = useState<LoanTab>('taken');
  const [isLoading, setIsLoading] = useState(true);
  const [persons, setPersons] = useState<Person[]>([]);
  const [takenLoans, setTakenLoans] = useState<LoanTaken[]>([]);
  const [givenLoans, setGivenLoans] = useState<Expense[]>([]);
  const [takenRepayments, setTakenRepayments] = useState<DatedAmount[]>([]);
  const [givenReturns, setGivenReturns] = useState<DatedAmount[]>([]);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  // Add Loan Modal State
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [modalStep, setModalStep] = useState<1 | 2>(1);
  const [formAmount, setFormAmount] = useState<number | null>(null);
  const [formDate, setFormDate] = useState<Date>(new Date());
  const [formPersonId, setFormPersonId] = useState<string>('');
  const [formNote, setFormNote] = useState('');
  const [formIsPrevious, setFormIsPrevious] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Per-person repayment inputs
  const [repayAmounts, setRepayAmounts] = useState<Record<string, number | null>>({});
  const [repayDates, setRepayDates] = useState<Record<string, Date>>({});
  const [clearTarget, setClearTarget] = useState<LoanPersonRow<Expense> | null>(null);

  useEffect(() => {
    if (!user) return;
    let pDone = false;
    let tDone = false;
    let gDone = false;
    const checkDone = () => {
      if (pDone && tDone && gDone) setIsLoading(false);
    };

    const u1 = subscribePersons(user.uid, (list) => {
      setPersons(list);
      pDone = true;
      checkDone();
    });
    const u2 = subscribeAllLoansTaken(user.uid, (list) => {
      setTakenLoans(list);
      tDone = true;
      checkDone();
    });
    const u3 = subscribeAllLoansGiven(user.uid, (list) => {
      setGivenLoans(list);
      gDone = true;
      checkDone();
    });

    const u4 = subscribeLoanTakenRepayments(user.uid, setTakenRepayments);
    const u5 = subscribeLoanGivenReturns(user.uid, setGivenReturns);

    return () => {
      u1();
      u2();
      u3();
      u4();
      u5();
    };
  }, [user]);

  // Repayment dates typed for one month should not carry over to another.
  useEffect(() => setRepayDates({}), [selectedMonth]);

  const personMap = useMemo(() => {
    const m = new Map<string, Person>();
    persons.forEach((p) => m.set(p.id, p));
    return m;
  }, [persons]);

  const takenRows = useMemo(
    () =>
      buildRows(
        loansTakenAsOf(takenLoans, takenRepayments, selectedMonth, getCurrentMonth()),
        (loan) => loan.personId,
        personMap
      ),
    [takenLoans, takenRepayments, selectedMonth, personMap]
  );

  const givenRows = useMemo(
    () =>
      buildRows(
        loansGivenAsOf(givenLoans, givenReturns, selectedMonth, getCurrentMonth()),
        (loan) => loan.loanPersonId,
        personMap
      ),
    [givenLoans, givenReturns, selectedMonth, personMap]
  );

  const takenTotals = useMemo(
    () => ({
      total: takenRows.reduce((s, r) => s + r.totalAmount, 0),
      outstanding: takenRows.reduce((s, r) => s + r.outstanding, 0),
      repaid: takenRows.reduce((s, r) => s + r.totalRepaid, 0),
    }),
    [takenRows]
  );

  const givenTotals = useMemo(
    () => ({
      total: givenRows.reduce((s, r) => s + r.totalAmount, 0),
      outstanding: givenRows.reduce((s, r) => s + r.outstanding, 0),
      repaid: givenRows.reduce((s, r) => s + r.totalRepaid, 0),
    }),
    [givenRows]
  );

  const toggleExpand = (key: string) => {
    selectionTap();
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const openAddModal = () => {
    setModalStep(1);
    setFormAmount(null);
    setFormDate(defaultDateForMonth(selectedMonth));
    setFormPersonId('');
    setFormNote('');
    setFormIsPrevious(false);
    setAddModalOpen(true);
  };

  const handleAddPerson = async (name: string) => {
    if (!user) return;
    try {
      const id = await addPersonIfNotExists(user.uid, name);
      setFormPersonId(id);
      showToast(`Added "${name}"`, 'success');
    } catch {
      showToast('Failed to add person', 'error');
    }
  };

  const handleSaveLoan = async () => {
    if (!user || !formAmount || formAmount <= 0 || !formPersonId) return;
    setIsSaving(true);
    try {
      if (activeTab === 'taken') {
        await addLoanTaken(user.uid, {
          personId: formPersonId,
          amount: formAmount,
          note: formNote.trim(),
          date: formDate,
          isPreviousLoan: formIsPrevious,
        });
      } else {
        const personName = personMap.get(formPersonId)?.name ?? formPersonId;
        await addExpense(user.uid, {
          title: formIsPrevious
            ? `Previous Loan to ${personName}`
            : `Loan Given to ${personName}`,
          description: formNote.trim(),
          amount: formAmount,
          category: 'other',
          date: formDate,
          isLoan: true,
          isPreviousLoan: formIsPrevious,
          loanPersonId: formPersonId,
        });
      }
      successNotification();
      showToast('Loan recorded', 'success');
      setAddModalOpen(false);
    } catch {
      showToast('Failed to save loan', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleTakenRepay = async (row: LoanPersonRow<LoanTaken>) => {
    if (!user) return;
    const amt = repayAmounts[`taken:${row.person.id}`];
    const date = repayDates[`taken:${row.person.id}`] || defaultDateForMonth(selectedMonth);
    if (!amt || amt <= 0) return;
    if (amt > row.payable) {
      showToast(`Max repayment is ${formatCurrency(row.payable)}`, 'error');
      return;
    }

    try {
      const activeLoans = row.loans.filter((v) => v.payable > 0).map((v) => v.loan);
      const allocations = allocateFifoRepayment(
        activeLoans.map((l) => ({ ...l, repaid: l.repaid ?? 0 })),
        amt
      );
      for (const { loan, paymentAmount } of allocations) {
        await recordLoanTakenRepayment(
          user.uid,
          loan,
          paymentAmount,
          date,
          row.person.name
        );
      }
      successNotification();
      setRepayAmounts((prev) => ({ ...prev, [`taken:${row.person.id}`]: null }));
      showToast('Repayment recorded', 'success');
    } catch {
      showToast('Failed to record repayment', 'error');
    }
  };

  const handleGivenRepay = async (row: LoanPersonRow<Expense>) => {
    if (!user) return;
    const key = `given:${row.person.id}`;
    const amt = repayAmounts[key];
    const date = repayDates[key] || defaultDateForMonth(selectedMonth);
    if (!amt || amt <= 0) return;
    if (amt > row.payable) {
      showToast(`Max is ${formatCurrency(row.payable)}`, 'error');
      return;
    }

    try {
      const activeLoans = row.loans.filter((v) => v.payable > 0).map((v) => v.loan);
      const allocations = allocateFifoRepayment(
        activeLoans.map((l) => ({ ...l, repaid: l.loanRepaid ?? 0 })),
        amt
      );
      for (const { loan, paymentAmount } of allocations) {
        await recordLoanGivenRepayment(
          user.uid,
          loan,
          paymentAmount,
          date,
          row.person.name
        );
      }
      successNotification();
      setRepayAmounts((prev) => ({ ...prev, [key]: null }));
      showToast('Payment recorded', 'success');
    } catch {
      showToast('Failed to record payment', 'error');
    }
  };

  const confirmClearGiven = async () => {
    if (!user || !clearTarget) return;
    try {
      const now = defaultDateForMonth(selectedMonth);
      for (const { loan } of clearTarget.loans.filter((v) => !v.loan.loanCleared)) {
        const outstanding = Math.max(0, loan.amount - (loan.loanRepaid ?? 0));
        if (outstanding > 0) {
          await recordLoanGivenRepayment(
            user.uid,
            loan,
            outstanding,
            now,
            clearTarget.person.name
          );
        } else {
          await clearLoanGiven(user.uid, loan.id);
        }
      }
      successNotification();
      showToast('Loans cleared', 'success');
    } catch {
      showToast('Failed to clear loans', 'error');
    } finally {
      setClearTarget(null);
    }
  };

  const activeTotals = activeTab === 'taken' ? takenTotals : givenTotals;

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.headerRow}>
          <Text style={[styles.title, { color: colors.text }]}>Loans</Text>
          <View style={styles.headerActions}>
            <TouchableOpacity
              testID="loans-previous-btn"
              onPress={() => router.push('/previous-loans')}
              style={[
                styles.prevBtn,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.prevBtnText, { color: colors.textSecondary }]}>
                Previous
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              testID="loans-add-btn"
              onPress={openAddModal}
              style={[
                styles.addBtn,
                {
                  backgroundColor:
                    activeTab === 'taken' ? colors.danger : colors.primary,
                },
              ]}
            >
              <Text style={styles.addBtnText}>
                {activeTab === 'taken' ? '+ Borrowed' : '+ Lent'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <SegmentedControl
          options={[
            { value: 'taken', label: '💸 Loan Taken' },
            { value: 'given', label: '🤝 Loan Given' },
          ]}
          value={activeTab}
          onChange={setActiveTab}
        />

        <View style={styles.monthRow}>
          <MonthPicker currentMonth={selectedMonth} onMonthChange={setSelectedMonth} />
        </View>

        {isLoading ? (
          <LoadingView />
        ) : (
          <View style={styles.body}>
            {/* Summary Cards */}
            <View style={styles.kpiRow}>
              <View
                style={[
                  styles.kpiCard,
                  {
                    backgroundColor:
                      activeTab === 'taken' ? colors.dangerLight : colors.primaryLight,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.kpiLabel,
                    { color: activeTab === 'taken' ? colors.danger : colors.primaryText },
                  ]}
                >
                  {activeTab === 'taken' ? 'Borrowed' : 'Lent'}
                </Text>
                <Text
                  style={[
                    styles.kpiValue,
                    { color: activeTab === 'taken' ? colors.danger : colors.primaryText },
                  ]}
                >
                  {formatCurrency(activeTotals.total)}
                </Text>
              </View>

              <View
                style={[styles.kpiCard, { backgroundColor: colors.warningLight }]}
              >
                <Text style={[styles.kpiLabel, { color: colors.warning }]}>
                  Outstanding
                </Text>
                <Text style={[styles.kpiValue, { color: colors.warning }]}>
                  {formatCurrency(activeTotals.outstanding)}
                </Text>
              </View>

              <View
                style={[styles.kpiCard, { backgroundColor: colors.successLight }]}
              >
                <Text style={[styles.kpiLabel, { color: colors.success }]}>
                  {activeTab === 'taken' ? 'Repaid' : 'Received'}
                </Text>
                <Text style={[styles.kpiValue, { color: colors.success }]}>
                  {formatCurrency(activeTotals.repaid)}
                </Text>
              </View>
            </View>

            {/* Person Rows */}
            {activeTab === 'taken' ? (
              takenRows.length === 0 ? (
                <EmptyState icon="💸" message="No loans taken up to this month." />
              ) : (
                takenRows.map((row) => {
                  const key = `taken:${row.person.id}`;
                  const expanded = expandedIds.has(key);
                  const repayDate = repayDates[key] || defaultDateForMonth(selectedMonth);
                  return (
                    <View
                      key={row.person.id}
                      style={[
                        styles.personCard,
                        { backgroundColor: colors.surface, borderColor: colors.border },
                      ]}
                    >
                      <TouchableOpacity
                        onPress={() => toggleExpand(key)}
                        style={styles.personHeader}
                      >
                        <View style={styles.personLeft}>
                          <View
                            style={[
                              styles.avatar,
                              { backgroundColor: colors.dangerLight },
                            ]}
                          >
                            <Text style={[styles.avatarText, { color: colors.danger }]}>
                              {row.person.name.charAt(0).toUpperCase()}
                            </Text>
                          </View>
                          <View>
                            <Text style={[styles.personName, { color: colors.text }]}>
                              {row.person.name}
                            </Text>
                            <Text style={[styles.loanCount, { color: colors.textMuted }]}>
                              {row.loans.length} loan{row.loans.length !== 1 ? 's' : ''}
                            </Text>
                          </View>
                        </View>
                        <View style={styles.personRight}>
                          <View style={{ alignItems: 'flex-end' }}>
                            <Text style={[styles.outLabel, { color: colors.textMuted }]}>
                              Outstanding
                            </Text>
                            <Text
                              style={[
                                styles.outValue,
                                {
                                  color:
                                    row.outstanding > 0 ? colors.danger : colors.success,
                                },
                              ]}
                            >
                              {formatCurrency(row.outstanding)}
                            </Text>
                          </View>
                          <Ionicons
                            name={expanded ? 'chevron-up' : 'chevron-down'}
                            size={18}
                            color={colors.textMuted}
                          />
                        </View>
                      </TouchableOpacity>

                      {expanded && (
                        <View
                          style={[
                            styles.expandedBody,
                            {
                              backgroundColor: colors.surfaceSecondary,
                              borderTopColor: colors.border,
                            },
                          ]}
                        >
                          {row.payable > 0 && (
                            <View
                              style={[
                                styles.repayBox,
                                { borderBottomColor: colors.border },
                              ]}
                            >
                              <DateField
                                label="Repayment Date"
                                value={repayDate}
                                onChange={(d) =>
                                  setRepayDates((prev) => ({ ...prev, [key]: d }))
                                }
                              />
                              <View style={styles.repayRow}>
                                <CalculatorInput
                                  value={repayAmounts[key] ?? null}
                                  onChangeValue={(val) =>
                                    setRepayAmounts((prev) => ({ ...prev, [key]: val }))
                                  }
                                  placeholder="Pay amount"
                                  showOperatorBar={false}
                                  style={{ flex: 1 }}
                                />
                                <TouchableOpacity
                                  onPress={() => handleTakenRepay(row)}
                                  disabled={!repayAmounts[key] || (repayAmounts[key] ?? 0) <= 0}
                                  style={[
                                    styles.payBtn,
                                    {
                                      backgroundColor: colors.success,
                                      opacity:
                                        !repayAmounts[key] || (repayAmounts[key] ?? 0) <= 0
                                          ? 0.5
                                          : 1,
                                    },
                                  ]}
                                >
                                  <Text style={styles.payBtnText}>Pay</Text>
                                </TouchableOpacity>
                              </View>
                            </View>
                          )}

                          <Text style={[styles.historyLabel, { color: colors.textMuted }]}>
                            Transaction History
                          </Text>
                          {row.loans.map(({ loan, repaid, outstanding }) => (
                            <View
                              key={loan.id}
                              style={[
                                styles.txRow,
                                {
                                  backgroundColor: colors.surface,
                                  borderColor: colors.border,
                                },
                              ]}
                            >
                              <View style={{ flex: 1 }}>
                                <Text style={[styles.txTitle, { color: colors.text }]}>
                                  {loan.note || 'Loan taken'}
                                </Text>
                                <Text style={[styles.txDate, { color: colors.textMuted }]}>
                                  {toDate(loan.date).toLocaleDateString()}
                                </Text>
                              </View>
                              <View style={{ alignItems: 'flex-end' }}>
                                <Text style={[styles.txAmt, { color: colors.text }]}>
                                  {formatCurrency(loan.amount)}
                                </Text>
                                {repaid > 0 && (
                                  <Text style={[styles.txRepaid, { color: colors.success }]}>
                                    Repaid: {formatCurrency(repaid)}
                                  </Text>
                                )}
                                {loan.isPreviousLoan && (
                                  <View
                                    style={[
                                      styles.clearedPill,
                                      { backgroundColor: colors.violetLight },
                                    ]}
                                  >
                                    <Text
                                      style={[
                                        styles.clearedText,
                                        { color: colors.violet },
                                      ]}
                                    >
                                      PREVIOUS
                                    </Text>
                                  </View>
                                )}
                                {outstanding <= 0 && (
                                  <View
                                    style={[
                                      styles.clearedPill,
                                      { backgroundColor: colors.successLight },
                                    ]}
                                  >
                                    <Text
                                      style={[
                                        styles.clearedText,
                                        { color: colors.success },
                                      ]}
                                    >
                                      CLEARED
                                    </Text>
                                  </View>
                                )}
                              </View>
                            </View>
                          ))}
                        </View>
                      )}
                    </View>
                  );
                })
              )
            ) : givenRows.length === 0 ? (
              <EmptyState
                icon="🤝"
                message="No loans given up to this month. Record a loan or tag an expense as a loan."
              />
            ) : (
              givenRows.map((row) => {
                const key = `given:${row.person.id}`;
                const expanded = expandedIds.has(key);
                const repayDate = repayDates[key] || defaultDateForMonth(selectedMonth);
                return (
                  <View
                    key={row.person.id}
                    style={[
                      styles.personCard,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <TouchableOpacity
                      onPress={() => toggleExpand(key)}
                      style={styles.personHeader}
                    >
                      <View style={styles.personLeft}>
                        <View
                          style={[
                            styles.avatar,
                            { backgroundColor: colors.primaryLight },
                          ]}
                        >
                          <Text
                            style={[styles.avatarText, { color: colors.primaryText }]}
                          >
                            {row.person.name.charAt(0).toUpperCase()}
                          </Text>
                        </View>
                        <View>
                          <Text style={[styles.personName, { color: colors.text }]}>
                            {row.person.name}
                          </Text>
                          <Text style={[styles.loanCount, { color: colors.textMuted }]}>
                            {row.loans.length} loan{row.loans.length !== 1 ? 's' : ''}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.personRight}>
                        <View style={{ alignItems: 'flex-end' }}>
                          <Text style={[styles.outLabel, { color: colors.textMuted }]}>
                            Outstanding
                          </Text>
                          <Text
                            style={[
                              styles.outValue,
                              {
                                color:
                                  row.outstanding > 0 ? colors.danger : colors.success,
                              },
                            ]}
                          >
                            {formatCurrency(row.outstanding)}
                          </Text>
                        </View>
                        <Ionicons
                          name={expanded ? 'chevron-up' : 'chevron-down'}
                          size={18}
                          color={colors.textMuted}
                        />
                      </View>
                    </TouchableOpacity>

                    {expanded && (
                      <View
                        style={[
                          styles.expandedBody,
                          {
                            backgroundColor: colors.surfaceSecondary,
                            borderTopColor: colors.border,
                          },
                        ]}
                      >
                        {row.payable > 0 && (
                          <View
                            style={[
                              styles.repayBox,
                              { borderBottomColor: colors.border },
                            ]}
                          >
                            <DateField
                              label="Received Date"
                              value={repayDate}
                              onChange={(d) =>
                                setRepayDates((prev) => ({ ...prev, [key]: d }))
                              }
                            />
                            <View style={styles.repayRow}>
                              <CalculatorInput
                                value={repayAmounts[key] ?? null}
                                onChangeValue={(val) =>
                                  setRepayAmounts((prev) => ({ ...prev, [key]: val }))
                                }
                                placeholder="Received amount"
                                showOperatorBar={false}
                                style={{ flex: 1 }}
                              />
                              <TouchableOpacity
                                onPress={() => handleGivenRepay(row)}
                                disabled={!repayAmounts[key] || (repayAmounts[key] ?? 0) <= 0}
                                style={[
                                  styles.payBtn,
                                  {
                                    backgroundColor: colors.success,
                                    opacity:
                                      !repayAmounts[key] || (repayAmounts[key] ?? 0) <= 0
                                        ? 0.5
                                        : 1,
                                  },
                                ]}
                              >
                                <Text style={styles.payBtnText}>Receive</Text>
                              </TouchableOpacity>
                            </View>
                            <TouchableOpacity
                              onPress={() => setClearTarget(row)}
                              style={[
                                styles.clearAllBtn,
                                { borderColor: colors.danger },
                              ]}
                            >
                              <Text style={[styles.clearAllText, { color: colors.danger }]}>
                                Clear All Outstanding
                              </Text>
                            </TouchableOpacity>
                          </View>
                        )}

                        <Text style={[styles.historyLabel, { color: colors.textMuted }]}>
                          Transaction History
                        </Text>
                        {row.loans.map(({ loan, repaid, outstanding }) => (
                          <View
                            key={loan.id}
                            style={[
                              styles.txRow,
                              {
                                backgroundColor: colors.surface,
                                borderColor: colors.border,
                              },
                            ]}
                          >
                            <View style={{ flex: 1 }}>
                              <Text style={[styles.txTitle, { color: colors.text }]}>
                                {loan.title || 'Loan given'}
                              </Text>
                              <Text style={[styles.txDate, { color: colors.textMuted }]}>
                                {toDate(loan.date).toLocaleDateString()}
                              </Text>
                            </View>
                            <View style={{ alignItems: 'flex-end' }}>
                              <Text style={[styles.txAmt, { color: colors.text }]}>
                                {formatCurrency(loan.amount)}
                              </Text>
                              {repaid > 0 && (
                                <Text style={[styles.txRepaid, { color: colors.success }]}>
                                  Received: {formatCurrency(repaid)}
                                </Text>
                              )}
                              {loan.isPreviousLoan && (
                                <View
                                  style={[
                                    styles.clearedPill,
                                    { backgroundColor: colors.violetLight },
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.clearedText,
                                      { color: colors.violet },
                                    ]}
                                  >
                                    PREVIOUS
                                  </Text>
                                </View>
                              )}
                              {outstanding <= 0 && (
                                <View
                                  style={[
                                    styles.clearedPill,
                                    { backgroundColor: colors.successLight },
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.clearedText,
                                      { color: colors.success },
                                    ]}
                                  >
                                    CLEARED
                                  </Text>
                                </View>
                              )}
                            </View>
                          </View>
                        ))}
                      </View>
                    )}
                  </View>
                );
              })
            )}
          </View>
        )}
      </ScrollView>

      {/* Add Loan Modal */}
      <BottomSheetModal
        visible={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title={
          activeTab === 'taken' ? 'Record Money Borrowed' : 'Record Money Lent'
        }
      >
        <View style={styles.stepDots}>
          {[1, 2].map((s) => (
            <View
              key={s}
              style={[
                styles.stepDot,
                {
                  backgroundColor:
                    modalStep >= s ? colors.primary : colors.surfaceSecondary,
                },
              ]}
            />
          ))}
        </View>

        {modalStep === 1 ? (
          <View style={styles.modalBody}>
            <Text style={[styles.modalLabel, { color: colors.textSecondary }]}>
              Amount
            </Text>
            <CalculatorInput
              testID="loan-amount-input"
              value={formAmount}
              onChangeValue={setFormAmount}
              hero
              autoFocus
            />

            <View style={{ marginTop: 16 }}>
              <DateField value={formDate} onChange={setFormDate} />
            </View>

            <TouchableOpacity
              onPress={() => setModalStep(2)}
              disabled={!formAmount || formAmount <= 0}
              style={[
                styles.modalPrimaryBtn,
                {
                  backgroundColor: colors.primary,
                  opacity: !formAmount || formAmount <= 0 ? 0.5 : 1,
                },
              ]}
            >
              <Text style={styles.modalPrimaryText}>Continue</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.modalBody}>
            <PersonPicker
              persons={persons}
              selectedId={formPersonId}
              onSelect={setFormPersonId}
              onAddPerson={handleAddPerson}
              label={activeTab === 'taken' ? 'Borrowed From' : 'Lent To'}
            />

            <Text
              style={[
                styles.modalLabel,
                { color: colors.textSecondary, marginTop: 16 },
              ]}
            >
              Note (optional)
            </Text>
            <TextInput
              value={formNote}
              onChangeText={setFormNote}
              placeholder="e.g. emergency, business"
              placeholderTextColor={colors.textMuted}
              style={[
                styles.noteInput,
                {
                  backgroundColor: colors.surfaceSecondary,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
            />

            <View
              style={[
                styles.prevToggleRow,
                {
                  backgroundColor: colors.surfaceSecondary,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={[styles.prevToggleTitle, { color: colors.text }]}>
                  Previous / Existing Loan
                </Text>
                <Text style={[styles.prevToggleSub, { color: colors.textMuted }]}>
                  Won't affect current balance now; only repayments will
                </Text>
              </View>
              <Switch
                testID="loan-previous-switch"
                value={formIsPrevious}
                onValueChange={setFormIsPrevious}
                trackColor={{ false: colors.border, true: colors.primary }}
              />
            </View>

            <View style={styles.modalActionsRow}>
              <TouchableOpacity
                onPress={() => setModalStep(1)}
                style={[
                  styles.backStepBtn,
                  { backgroundColor: colors.surfaceSecondary },
                ]}
              >
                <Text style={[styles.backStepText, { color: colors.text }]}>Back</Text>
              </TouchableOpacity>
              <TouchableOpacity
                testID="loan-save-btn"
                onPress={handleSaveLoan}
                disabled={!formPersonId || isSaving}
                style={[
                  styles.modalPrimaryBtn,
                  {
                    flex: 1,
                    marginTop: 0,
                    backgroundColor: colors.primary,
                    opacity: !formPersonId || isSaving ? 0.5 : 1,
                  },
                ]}
              >
                <Text style={styles.modalPrimaryText}>
                  {isSaving ? 'Saving...' : 'Save Loan'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </BottomSheetModal>

      <ConfirmModal
        visible={clearTarget !== null}
        title="Clear All Loans"
        message={`Mark all outstanding loans for ${clearTarget?.person.name ?? ''} as fully repaid and add ${formatCurrency(clearTarget?.payable ?? 0)} to your current balance?`}
        confirmLabel="Clear All"
        destructive
        onConfirm={confirmClearGiven}
        onCancel={() => setClearTarget(null)}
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
  addBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  prevBtn: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  prevBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  prevToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginTop: 14,
  },
  prevToggleTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  prevToggleSub: {
    fontSize: 11,
    marginTop: 2,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  monthRow: {
    marginTop: 12,
  },
  body: {
    gap: 14,
    marginTop: 16,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
  },
  kpiCard: {
    flex: 1,
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  kpiValue: {
    fontSize: 16,
    fontWeight: '800',
  },
  personCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  personHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
  },
  personLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '800',
  },
  personName: {
    fontSize: 15,
    fontWeight: '700',
  },
  loanCount: {
    fontSize: 12,
  },
  personRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  outLabel: {
    fontSize: 11,
  },
  outValue: {
    fontSize: 16,
    fontWeight: '800',
  },
  expandedBody: {
    borderTopWidth: 1,
    padding: 14,
    gap: 10,
  },
  repayBox: {
    paddingBottom: 14,
    borderBottomWidth: 1,
    gap: 10,
  },
  repayRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  payBtn: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 12,
  },
  payBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  clearAllBtn: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
  },
  clearAllText: {
    fontSize: 12,
    fontWeight: '700',
  },
  historyLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  txTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  txDate: {
    fontSize: 11,
    marginTop: 2,
  },
  txAmt: {
    fontSize: 14,
    fontWeight: '700',
  },
  txRepaid: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  clearedPill: {
    marginTop: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  clearedText: {
    fontSize: 10,
    fontWeight: '800',
  },
  stepDots: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  stepDot: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  modalBody: {
    gap: 8,
  },
  modalLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 4,
  },
  noteInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  modalActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  backStepBtn: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  backStepText: {
    fontSize: 14,
    fontWeight: '700',
  },
  modalPrimaryBtn: {
    marginTop: 18,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  modalPrimaryText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
