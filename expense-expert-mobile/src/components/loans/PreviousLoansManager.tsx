import React, { useEffect, useMemo, useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  BottomSheetModal,
  CalculatorInput,
  ConfirmModal,
  DateField,
  EmptyState,
  LoadingView,
  PersonPicker,
  SegmentedControl,
} from '../index';
import { useAuth } from '../../context/AuthContext';
import { useSelectedMonth } from '../../context/MonthContext';
import { defaultDateForMonth } from '../../utils/dateUtils';
import { useSettings } from '../../context/SettingsContext';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../theme/ThemeContext';
import { Expense } from '../../models/expense.model';
import { LoanTaken } from '../../models/loan.model';
import { Person } from '../../models/person.model';
import {
  addExpense,
  deleteExpense,
  subscribeAllLoansGiven,
} from '../../services/expenseService';
import {
  addLoanTaken,
  deleteLoanTaken,
  subscribeAllLoansTaken,
} from '../../services/loanService';
import { addPersonIfNotExists, subscribePersons } from '../../services/personService';
import { toDate } from '../../utils/dateUtils';
import { successNotification } from '../../utils/haptics';

type PrevTab = 'taken' | 'given';

type DeleteTarget =
  | { kind: 'taken'; item: LoanTaken }
  | { kind: 'given'; item: Expense };

export function PreviousLoansManager() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const { formatCurrency } = useSettings();
  const { showToast } = useToast();
  const { selectedMonth } = useSelectedMonth();

  const [activeTab, setActiveTab] = useState<PrevTab>('taken');
  const [isLoading, setIsLoading] = useState(true);
  const [persons, setPersons] = useState<Person[]>([]);
  const [takenLoans, setTakenLoans] = useState<LoanTaken[]>([]);
  const [givenLoans, setGivenLoans] = useState<Expense[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [amount, setAmount] = useState<number | null>(null);
  const [personId, setPersonId] = useState('');
  const [date, setDate] = useState<Date>(() => defaultDateForMonth(selectedMonth));
  const [note, setNote] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);

  useEffect(() => {
    if (!user) return;
    let pDone = false;
    let tDone = false;
    let gDone = false;
    const check = () => {
      if (pDone && tDone && gDone) setIsLoading(false);
    };

    const u1 = subscribePersons(user.uid, (list) => {
      setPersons(list);
      pDone = true;
      check();
    });
    const u2 = subscribeAllLoansTaken(user.uid, (list) => {
      setTakenLoans(list);
      tDone = true;
      check();
    });
    const u3 = subscribeAllLoansGiven(user.uid, (list) => {
      setGivenLoans(list);
      gDone = true;
      check();
    });

    return () => {
      u1();
      u2();
      u3();
    };
  }, [user]);

  const personMap = useMemo(() => {
    const m = new Map<string, Person>();
    persons.forEach((p) => m.set(p.id, p));
    return m;
  }, [persons]);

  const prevTaken = useMemo(
    () => takenLoans.filter((l) => l.isPreviousLoan === true),
    [takenLoans]
  );

  const prevGiven = useMemo(
    () => givenLoans.filter((l) => l.isPreviousLoan === true),
    [givenLoans]
  );

  const totalPrevTaken = useMemo(
    () => prevTaken.reduce((s, l) => s + l.amount, 0),
    [prevTaken]
  );

  const totalPrevGiven = useMemo(
    () => prevGiven.reduce((s, l) => s + l.amount, 0),
    [prevGiven]
  );

  const openModal = () => {
    setAmount(null);
    setPersonId('');
    setDate(defaultDateForMonth(selectedMonth));
    setNote('');
    setModalOpen(true);
  };

  const handleAddPerson = async (name: string) => {
    if (!user) return;
    try {
      const id = await addPersonIfNotExists(user.uid, name);
      setPersonId(id);
      showToast(`Added "${name}"`, 'success');
    } catch {
      showToast('Failed to add person', 'error');
    }
  };

  const handleSave = async () => {
    if (!user || !amount || amount <= 0 || !personId) return;
    setIsSaving(true);
    try {
      if (activeTab === 'taken') {
        await addLoanTaken(user.uid, {
          personId,
          amount,
          note: note.trim(),
          date,
          isPreviousLoan: true,
        });
      } else {
        const personName = personMap.get(personId)?.name ?? personId;
        await addExpense(user.uid, {
          title: `Previous Loan to ${personName}`,
          description: note.trim(),
          amount,
          category: 'other',
          date,
          isLoan: true,
          isPreviousLoan: true,
          loanPersonId: personId,
        });
      }
      successNotification();
      showToast('Previous loan saved', 'success');
      setModalOpen(false);
    } catch {
      showToast('Failed to save previous loan', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!user || !deleteTarget) return;
    try {
      if (deleteTarget.kind === 'taken') {
        await deleteLoanTaken(user.uid, deleteTarget.item.id);
      } else {
        await deleteExpense(user.uid, deleteTarget.item.id);
      }
      successNotification();
      showToast('Previous loan deleted', 'success');
    } catch {
      showToast('Failed to delete previous loan', 'error');
    } finally {
      setDeleteTarget(null);
    }
  };

  if (isLoading) {
    return <LoadingView message="Loading previous loans..." />;
  }

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.infoBox,
          { backgroundColor: colors.primaryLight, borderColor: colors.primary },
        ]}
      >
        <Ionicons name="information-circle-outline" size={20} color={colors.primary} />
        <Text style={[styles.infoText, { color: colors.primaryText }]}>
          Previous loans are tracked for repayment without changing your current balance
          now. Only future repayments will update your balance.
        </Text>
      </View>

      <View style={styles.summaryRow}>
        <View style={[styles.summaryCard, { backgroundColor: colors.dangerLight }]}>
          <Text style={[styles.summaryLabel, { color: colors.danger }]}>
            Previous Taken
          </Text>
          <Text style={[styles.summaryValue, { color: colors.danger }]}>
            {formatCurrency(totalPrevTaken)}
          </Text>
        </View>
        <View style={[styles.summaryCard, { backgroundColor: colors.primaryLight }]}>
          <Text style={[styles.summaryLabel, { color: colors.primaryText }]}>
            Previous Given
          </Text>
          <Text style={[styles.summaryValue, { color: colors.primaryText }]}>
            {formatCurrency(totalPrevGiven)}
          </Text>
        </View>
      </View>

      <View style={styles.controlsRow}>
        <View style={{ flex: 1 }}>
          <SegmentedControl<PrevTab>
            options={[
              { value: 'taken', label: 'Loan Taken (I Owe)' },
              { value: 'given', label: 'Loan Given (Owed to Me)' },
            ]}
            value={activeTab}
            onChange={setActiveTab}
          />
        </View>
      </View>

      <TouchableOpacity
        testID="prev-loans-add-btn"
        onPress={openModal}
        style={[
          styles.addBtn,
          {
            backgroundColor: activeTab === 'taken' ? colors.danger : colors.primary,
          },
        ]}
      >
        <Ionicons name="add" size={18} color="#FFFFFF" />
        <Text style={styles.addBtnText}>
          {activeTab === 'taken' ? 'Add Previous Loan Taken' : 'Add Previous Loan Given'}
        </Text>
      </TouchableOpacity>

      {activeTab === 'taken' ? (
        prevTaken.length === 0 ? (
          <EmptyState
            icon="💸"
            message="No previous loans taken recorded."
          />
        ) : (
          <View style={styles.listGap}>
            {prevTaken.map((loan) => {
              const personName = personMap.get(loan.personId)?.name ?? 'Unknown';
              return (
                <View
                  key={loan.id}
                  style={[
                    styles.itemRow,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.itemTitle, { color: colors.text }]}>
                      {personName}
                    </Text>
                    {loan.note ? (
                      <Text style={[styles.itemNote, { color: colors.textMuted }]}>
                        {loan.note}
                      </Text>
                    ) : null}
                    <Text style={[styles.itemDate, { color: colors.textMuted }]}>
                      {toDate(loan.date).toLocaleDateString()}
                    </Text>
                  </View>
                  <View style={styles.rightCol}>
                    <Text style={[styles.itemAmt, { color: colors.danger }]}>
                      {formatCurrency(loan.amount)}
                    </Text>
                    {loan.repaid > 0 && (
                      <Text style={[styles.itemRepaid, { color: colors.success }]}>
                        Repaid: {formatCurrency(loan.repaid)}
                      </Text>
                    )}
                  </View>
                  <TouchableOpacity
                    onPress={() => setDeleteTarget({ kind: 'taken', item: loan })}
                    style={styles.trashBtn}
                    accessibilityLabel="Delete previous loan"
                  >
                    <Ionicons name="trash-outline" size={18} color={colors.danger} />
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        )
      ) : prevGiven.length === 0 ? (
        <EmptyState
          icon="🤝"
          message="No previous loans given recorded."
        />
      ) : (
        <View style={styles.listGap}>
          {prevGiven.map((loan) => {
            const personName = loan.loanPersonId
              ? personMap.get(loan.loanPersonId)?.name ?? 'Unknown'
              : 'Unknown';
            return (
              <View
                key={loan.id}
                style={[
                  styles.itemRow,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.itemTitle, { color: colors.text }]}>
                    {personName}
                  </Text>
                  <Text style={[styles.itemNote, { color: colors.textMuted }]}>
                    {loan.description || loan.title}
                  </Text>
                  <Text style={[styles.itemDate, { color: colors.textMuted }]}>
                    {toDate(loan.date).toLocaleDateString()}
                  </Text>
                </View>
                <View style={styles.rightCol}>
                  <Text style={[styles.itemAmt, { color: colors.primaryText }]}>
                    {formatCurrency(loan.amount)}
                  </Text>
                  {loan.loanRepaid > 0 && (
                    <Text style={[styles.itemRepaid, { color: colors.success }]}>
                      Received: {formatCurrency(loan.loanRepaid)}
                    </Text>
                  )}
                </View>
                <TouchableOpacity
                  onPress={() => setDeleteTarget({ kind: 'given', item: loan })}
                  style={styles.trashBtn}
                  accessibilityLabel="Delete previous loan"
                >
                  <Ionicons name="trash-outline" size={18} color={colors.danger} />
                </TouchableOpacity>
              </View>
            );
          })}
        </View>
      )}

      <BottomSheetModal
        visible={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          activeTab === 'taken'
            ? 'Previous Loan Taken'
            : 'Previous Loan Given'
        }
      >
        <Text style={[styles.modalLabel, { color: colors.textSecondary }]}>Amount</Text>
        <CalculatorInput
          testID="prev-loan-amount-input"
          value={amount}
          onChangeValue={setAmount}
          hero
          autoFocus
        />

        <View style={{ marginTop: 14 }}>
          <PersonPicker
            persons={persons}
            selectedId={personId}
            onSelect={setPersonId}
            onAddPerson={handleAddPerson}
            label={activeTab === 'taken' ? 'Borrowed From' : 'Lent To'}
          />
        </View>

        <View style={{ marginTop: 14 }}>
          <DateField value={date} onChange={setDate} />
        </View>

        <Text
          style={[styles.modalLabel, { color: colors.textSecondary, marginTop: 14 }]}
        >
          Note (optional)
        </Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="e.g. Old loan before app"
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

        <TouchableOpacity
          testID="prev-loan-save-btn"
          onPress={handleSave}
          disabled={!amount || amount <= 0 || !personId || isSaving}
          style={[
            styles.saveBtn,
            {
              backgroundColor: colors.primary,
              opacity: !amount || amount <= 0 || !personId || isSaving ? 0.5 : 1,
            },
          ]}
        >
          <Text style={styles.saveBtnText}>
            {isSaving ? 'Saving...' : 'Save Previous Loan'}
          </Text>
        </TouchableOpacity>
      </BottomSheetModal>

      <ConfirmModal
        visible={deleteTarget !== null}
        title="Delete Previous Loan"
        message="Are you sure you want to remove this previous loan record?"
        confirmLabel="Delete"
        destructive
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 14,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '600',
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  summaryCard: {
    flex: 1,
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  summaryLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  summaryValue: {
    fontSize: 16,
    fontWeight: '800',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    paddingVertical: 12,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  listGap: {
    gap: 10,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  itemTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  itemNote: {
    fontSize: 12,
    marginTop: 2,
  },
  itemDate: {
    fontSize: 11,
    marginTop: 2,
  },
  rightCol: {
    alignItems: 'flex-end',
  },
  itemAmt: {
    fontSize: 15,
    fontWeight: '800',
  },
  itemRepaid: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  trashBtn: {
    padding: 6,
  },
  modalLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  noteInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  saveBtn: {
    marginTop: 18,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
