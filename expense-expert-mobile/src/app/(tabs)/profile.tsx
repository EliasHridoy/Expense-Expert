import React, { useEffect, useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import {
  AmountText,
  BottomSheetModal,
  CalculatorInput,
  ConfirmModal,
  DateField,
  EmptyState,
  MonthPicker,
  ScreenContainer,
  SegmentedControl,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import { CURRENCY_OPTIONS, useSettings } from '../../context/SettingsContext';
import { useToast } from '../../context/ToastContext';
import { ThemeMode, useTheme } from '../../theme/ThemeContext';
import { Expense } from '../../models/expense.model';
import { IncomeDraft, IncomeEntry, UserProfile } from '../../models/income.model';
import { LoanTaken } from '../../models/loan.model';
import { subscribeAllLoansGiven } from '../../services/expenseService';
import { subscribeAllLoansTaken } from '../../services/loanService';
import {
  addIncomeDraft,
  addIncomeEntry,
  deleteIncomeDraft,
  deleteIncomeEntry,
  subscribeIncomeDrafts,
  subscribeIncomeEntries,
  subscribeProfile,
  updateSalary,
} from '../../services/profileService';
import { getSalaryForMonth } from '../../utils/calculations';
import { getCurrentMonth, toDate } from '../../utils/dateUtils';
import { selectionTap, successNotification } from '../../utils/haptics';

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const { colors, mode, setMode } = useTheme();
  const { currencySymbol, setCurrencySymbol, formatCurrency } = useSettings();
  const { showToast } = useToast();
  const router = useRouter();

  const [currentMonth, setCurrentMonth] = useState(getCurrentMonth());
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [incomeEntries, setIncomeEntries] = useState<IncomeEntry[]>([]);
  const [incomeDrafts, setIncomeDrafts] = useState<IncomeDraft[]>([]);
  const [prevTakenLoans, setPrevTakenLoans] = useState<LoanTaken[]>([]);
  const [prevGivenLoans, setPrevGivenLoans] = useState<Expense[]>([]);

  // Modals
  const [addDraftOpen, setAddDraftOpen] = useState(false);
  const [draftSource, setDraftSource] = useState('');
  const [draftAmount, setDraftAmount] = useState<number | null>(null);
  const [draftNote, setDraftNote] = useState('');

  const [addEntryOpen, setAddEntryOpen] = useState(false);
  const [entrySource, setEntrySource] = useState('');
  const [entryAmount, setEntryAmount] = useState<number | null>(null);
  const [entryDate, setEntryDate] = useState(new Date());
  const [entryNote, setEntryNote] = useState('');

  const [entryToDelete, setEntryToDelete] = useState<IncomeEntry | null>(null);
  const [draftToDelete, setDraftToDelete] = useState<IncomeDraft | null>(null);
  const [draftToApply, setDraftToApply] = useState<IncomeDraft | null>(null);
  const [signOutConfirm, setSignOutConfirm] = useState(false);

  useEffect(() => {
    if (!user) return;
    const u1 = subscribeProfile(user.uid, setProfile);
    const u2 = subscribeIncomeDrafts(user.uid, setIncomeDrafts);
    const u3 = subscribeAllLoansTaken(user.uid, (list) =>
      setPrevTakenLoans(list.filter((l) => l.isPreviousLoan === true))
    );
    const u4 = subscribeAllLoansGiven(user.uid, (list) =>
      setPrevGivenLoans(list.filter((l) => l.isPreviousLoan === true))
    );
    return () => {
      u1();
      u2();
      u3();
      u4();
    };
  }, [user]);

  const prevTakenTotal = useMemo(
    () => prevTakenLoans.reduce((s, l) => s + l.amount, 0),
    [prevTakenLoans]
  );
  const prevGivenTotal = useMemo(
    () => prevGivenLoans.reduce((s, l) => s + l.amount, 0),
    [prevGivenLoans]
  );

  useEffect(() => {
    if (!user) return;
    return subscribeIncomeEntries(user.uid, currentMonth, setIncomeEntries);
  }, [user, currentMonth]);

  const monthlySalary = useMemo(
    () => getSalaryForMonth(profile, currentMonth),
    [profile, currentMonth]
  );

  const monthlyAdditional = useMemo(
    () => incomeEntries.reduce((s, e) => s + e.amount, 0),
    [incomeEntries]
  );

  const displayName = user?.displayName || user?.email?.split('@')[0] || 'User';

  const handleDisableLegacySalary = async () => {
    if (!user) return;
    try {
      await updateSalary(user.uid, 0, currentMonth);
      showToast('Legacy fixed salary disabled', 'success');
    } catch {
      showToast('Failed to update salary', 'error');
    }
  };

  const handleAddDraft = async () => {
    if (!user || !draftSource.trim() || !draftAmount || draftAmount <= 0) return;
    try {
      await addIncomeDraft(user.uid, {
        source: draftSource.trim(),
        amount: draftAmount,
        note: draftNote.trim(),
      });
      successNotification();
      showToast('Income template saved', 'success');
      setDraftSource('');
      setDraftAmount(null);
      setDraftNote('');
      setAddDraftOpen(false);
    } catch {
      showToast('Failed to save template', 'error');
    }
  };

  const handleApplyDraft = async () => {
    if (!user || !draftToApply) return;
    try {
      await addIncomeEntry(user.uid, {
        source: draftToApply.source,
        amount: draftToApply.amount,
        note: draftToApply.note,
        date: new Date(),
      });
      successNotification();
      showToast(`Applied ${draftToApply.source}`, 'success');
    } catch {
      showToast('Failed to apply template', 'error');
    } finally {
      setDraftToApply(null);
    }
  };

  const handleDeleteDraft = async () => {
    if (!user || !draftToDelete) return;
    try {
      await deleteIncomeDraft(user.uid, draftToDelete.id);
      showToast('Template deleted', 'success');
    } catch {
      showToast('Failed to delete template', 'error');
    } finally {
      setDraftToDelete(null);
    }
  };

  const handleAddEntry = async () => {
    if (!user || !entrySource.trim() || !entryAmount || entryAmount <= 0) return;
    try {
      await addIncomeEntry(user.uid, {
        source: entrySource.trim(),
        amount: entryAmount,
        date: entryDate,
        note: entryNote.trim(),
      });
      successNotification();
      showToast('Income added', 'success');
      setEntrySource('');
      setEntryAmount(null);
      setEntryDate(new Date());
      setEntryNote('');
      setAddEntryOpen(false);
    } catch {
      showToast('Failed to add income', 'error');
    }
  };

  const handleDeleteEntry = async () => {
    if (!user || !entryToDelete) return;
    try {
      await deleteIncomeEntry(user.uid, entryToDelete.id);
      showToast('Income deleted', 'success');
    } catch {
      showToast('Failed to delete income', 'error');
    } finally {
      setEntryToDelete(null);
    }
  };

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={[styles.title, { color: colors.text }]}>Profile</Text>

        {/* User Info Card */}
        <View
          style={[
            styles.card,
            styles.userCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={[styles.avatar, { backgroundColor: colors.primaryLight }]}>
            <Text style={[styles.avatarText, { color: colors.primaryText }]}>
              {displayName.charAt(0).toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.userName, { color: colors.text }]}>{displayName}</Text>
            <Text style={[styles.userEmail, { color: colors.textMuted }]}>
              {user?.email}
            </Text>
          </View>
        </View>

        {/* Previous Loans */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={[styles.sectionHeader, { marginBottom: 0 }]}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Previous Loans
              </Text>
              <Text style={[styles.sectionSub, { color: colors.textMuted }]}>
                Pre-existing loans tracked without changing current balance
              </Text>
              {(prevTakenLoans.length > 0 || prevGivenLoans.length > 0) && (
                <Text
                  style={[
                    styles.sectionSub,
                    { color: colors.textSecondary, marginTop: 6, fontWeight: '600' },
                  ]}
                >
                  Taken: {formatCurrency(prevTakenTotal)} ({prevTakenLoans.length}) • Given:{' '}
                  {formatCurrency(prevGivenTotal)} ({prevGivenLoans.length})
                </Text>
              )}
            </View>
            <TouchableOpacity
              testID="profile-previous-loans-manage"
              onPress={() => router.push('/previous-loans')}
              style={[styles.smallBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={styles.smallBtnText}>Manage</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Legacy Salary Banner */}
        {monthlySalary > 0 && (
          <View
            style={[
              styles.legacyBanner,
              { backgroundColor: colors.warningLight, borderColor: colors.warning },
            ]}
          >
            <Text style={[styles.legacyTitle, { color: colors.warning }]}>
              Legacy Fixed Salary Detected ({formatCurrency(monthlySalary)})
            </Text>
            <Text style={[styles.legacyDesc, { color: colors.textSecondary }]}>
              We switched to exact-date income tracking. Disable this to prevent double-counting.
            </Text>
            <TouchableOpacity
              onPress={handleDisableLegacySalary}
              style={[styles.legacyBtn, { backgroundColor: colors.warning }]}
            >
              <Text style={styles.legacyBtnText}>Disable Fixed Salary</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Income Templates */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.sectionHeader}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Income Templates
              </Text>
              <Text style={[styles.sectionSub, { color: colors.textMuted }]}>
                One-tap recurring income sources
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setAddDraftOpen(true)}
              style={[styles.smallBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={styles.smallBtnText}>+ Template</Text>
            </TouchableOpacity>
          </View>

          {incomeDrafts.length === 0 ? (
            <EmptyState
              icon="📝"
              message="No templates yet. Create one to log regular income quickly."
            />
          ) : (
            <View style={styles.listGap}>
              {incomeDrafts.map((draft) => (
                <View
                  key={draft.id}
                  style={[
                    styles.itemRow,
                    {
                      backgroundColor: colors.surfaceSecondary,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.itemTitle, { color: colors.text }]}>
                      {draft.source}
                    </Text>
                    <View style={styles.itemMeta}>
                      <AmountText amount={draft.amount} type="income" />
                      {draft.note ? (
                        <Text style={[styles.itemNote, { color: colors.textMuted }]}>
                          • {draft.note}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                  <View style={styles.rowActions}>
                    <TouchableOpacity
                      onPress={() => setDraftToApply(draft)}
                      style={[
                        styles.applyPill,
                        { backgroundColor: colors.primaryLight },
                      ]}
                    >
                      <Text style={[styles.applyText, { color: colors.primaryText }]}>
                        Apply
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setDraftToDelete(draft)}
                      style={styles.iconPad}
                    >
                      <Ionicons name="trash-outline" size={18} color={colors.danger} />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Monthly Income */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Monthly Income
            </Text>
            <TouchableOpacity
              onPress={() => setAddEntryOpen(true)}
              style={[styles.smallBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={styles.smallBtnText}>+ Add</Text>
            </TouchableOpacity>
          </View>

          <View style={{ marginBottom: 12 }}>
            <MonthPicker currentMonth={currentMonth} onMonthChange={setCurrentMonth} />
          </View>

          {incomeEntries.length > 0 && (
            <View
              style={[
                styles.totalBar,
                { backgroundColor: colors.surfaceSecondary },
              ]}
            >
              <Text style={[styles.totalBarLabel, { color: colors.textSecondary }]}>
                Total this month
              </Text>
              <AmountText
                amount={monthlySalary + monthlyAdditional}
                type="income"
                style={{ fontSize: 17 }}
              />
            </View>
          )}

          {incomeEntries.length === 0 ? (
            <EmptyState icon="💰" message="No income recorded for this month." />
          ) : (
            <View style={styles.listGap}>
              {incomeEntries.map((entry) => (
                <View
                  key={entry.id}
                  style={[
                    styles.itemRow,
                    {
                      backgroundColor: colors.surfaceSecondary,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.itemTitle, { color: colors.text }]}>
                      {entry.source}
                    </Text>
                    {entry.note ? (
                      <Text style={[styles.itemNote, { color: colors.textMuted }]}>
                        {entry.note}
                      </Text>
                    ) : null}
                    <Text style={[styles.itemDate, { color: colors.textMuted }]}>
                      {toDate(entry.date).toLocaleDateString()}
                    </Text>
                  </View>
                  <View style={styles.rowActions}>
                    <AmountText amount={entry.amount} type="income" />
                    <TouchableOpacity
                      onPress={() => setEntryToDelete(entry)}
                      style={styles.iconPad}
                    >
                      <Ionicons name="trash-outline" size={18} color={colors.danger} />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* App Preferences */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: 12 }]}>
            Preferences
          </Text>

          <Text style={[styles.prefLabel, { color: colors.textSecondary }]}>
            Appearance
          </Text>
          <SegmentedControl<ThemeMode>
            options={[
              { value: 'system', label: 'System' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
            value={mode}
            onChange={setMode}
          />

          <Text
            style={[
              styles.prefLabel,
              { color: colors.textSecondary, marginTop: 16 },
            ]}
          >
            Currency Symbol
          </Text>
          <View style={styles.currencyRow}>
            {CURRENCY_OPTIONS.map((opt) => {
              const active = currencySymbol === opt.value;
              return (
                <TouchableOpacity
                  key={opt.label}
                  onPress={() => {
                    selectionTap();
                    setCurrencySymbol(opt.value);
                  }}
                  style={[
                    styles.currencyChip,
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
                      styles.currencyText,
                      { color: active ? colors.primaryText : colors.text },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Sign Out */}
        <TouchableOpacity
          onPress={() => setSignOutConfirm(true)}
          style={[
            styles.signOutBtn,
            { backgroundColor: colors.dangerLight, borderColor: colors.danger },
          ]}
        >
          <Ionicons name="log-out-outline" size={20} color={colors.danger} />
          <Text style={[styles.signOutText, { color: colors.danger }]}>Sign out</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Add Template Modal */}
      <BottomSheetModal
        visible={addDraftOpen}
        onClose={() => setAddDraftOpen(false)}
        title="New Income Template"
      >
        <Text style={[styles.modalLabel, { color: colors.textSecondary }]}>Source</Text>
        <TextInput
          value={draftSource}
          onChangeText={setDraftSource}
          placeholder="e.g. Monthly Salary"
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
        <Text style={[styles.modalLabel, { color: colors.textSecondary, marginTop: 12 }]}>
          Amount
        </Text>
        <CalculatorInput
          testID="draft-amount-input"
          value={draftAmount}
          onChangeValue={setDraftAmount}
          showOperatorBar={false}
        />
        <Text style={[styles.modalLabel, { color: colors.textSecondary, marginTop: 12 }]}>
          Note (optional)
        </Text>
        <TextInput
          value={draftNote}
          onChangeText={setDraftNote}
          placeholder="e.g. Full-time"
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
          onPress={handleAddDraft}
          disabled={!draftSource.trim() || !draftAmount || draftAmount <= 0}
          style={[
            styles.modalBtn,
            {
              backgroundColor: colors.success,
              opacity:
                !draftSource.trim() || !draftAmount || draftAmount <= 0 ? 0.5 : 1,
            },
          ]}
        >
          <Text style={styles.modalBtnText}>Save Template</Text>
        </TouchableOpacity>
      </BottomSheetModal>

      {/* Add Income Entry Modal */}
      <BottomSheetModal
        visible={addEntryOpen}
        onClose={() => setAddEntryOpen(false)}
        title="Add Income"
      >
        <Text style={[styles.modalLabel, { color: colors.textSecondary }]}>Source</Text>
        <TextInput
          value={entrySource}
          onChangeText={setEntrySource}
          placeholder="e.g. Freelance, Bonus"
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
        <Text style={[styles.modalLabel, { color: colors.textSecondary, marginTop: 12 }]}>
          Amount
        </Text>
        <CalculatorInput
          testID="income-entry-amount-input"
          value={entryAmount}
          onChangeValue={setEntryAmount}
          showOperatorBar={false}
        />
        <View style={{ marginTop: 12 }}>
          <DateField value={entryDate} onChange={setEntryDate} />
        </View>
        <Text style={[styles.modalLabel, { color: colors.textSecondary, marginTop: 12 }]}>
          Note (optional)
        </Text>
        <TextInput
          value={entryNote}
          onChangeText={setEntryNote}
          placeholder="Optional note"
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
          onPress={handleAddEntry}
          disabled={!entrySource.trim() || !entryAmount || entryAmount <= 0}
          style={[
            styles.modalBtn,
            {
              backgroundColor: colors.success,
              opacity:
                !entrySource.trim() || !entryAmount || entryAmount <= 0 ? 0.5 : 1,
            },
          ]}
        >
          <Text style={styles.modalBtnText}>Add Income</Text>
        </TouchableOpacity>
      </BottomSheetModal>

      <ConfirmModal
        visible={draftToApply !== null}
        title="Apply Template"
        message={`Log "${draftToApply?.source}" (${formatCurrency(draftToApply?.amount ?? 0)}) as an income entry for today?`}
        confirmLabel="Apply"
        onConfirm={handleApplyDraft}
        onCancel={() => setDraftToApply(null)}
      />

      <ConfirmModal
        visible={draftToDelete !== null}
        title="Delete Template"
        message="Are you sure you want to delete this income template?"
        confirmLabel="Delete"
        destructive
        onConfirm={handleDeleteDraft}
        onCancel={() => setDraftToDelete(null)}
      />

      <ConfirmModal
        visible={entryToDelete !== null}
        title="Delete Income Entry"
        message="Are you sure you want to delete this income entry?"
        confirmLabel="Delete"
        destructive
        onConfirm={handleDeleteEntry}
        onCancel={() => setEntryToDelete(null)}
      />

      <ConfirmModal
        visible={signOutConfirm}
        title="Sign Out"
        message="Are you sure you want to sign out?"
        confirmLabel="Sign Out"
        destructive
        onConfirm={async () => {
          setSignOutConfirm(false);
          await signOut();
        }}
        onCancel={() => setSignOutConfirm(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    padding: 16,
    paddingBottom: 44,
    gap: 16,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '800',
  },
  userName: {
    fontSize: 17,
    fontWeight: '700',
  },
  userEmail: {
    fontSize: 13,
    marginTop: 2,
  },
  legacyBanner: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  legacyTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  legacyDesc: {
    fontSize: 12,
    lineHeight: 18,
  },
  legacyBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    marginTop: 4,
  },
  legacyBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  sectionSub: {
    fontSize: 12,
    marginTop: 2,
  },
  smallBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  smallBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  listGap: {
    gap: 10,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  itemMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  itemNote: {
    fontSize: 12,
  },
  itemDate: {
    fontSize: 11,
    marginTop: 2,
  },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  applyPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  applyText: {
    fontSize: 12,
    fontWeight: '700',
  },
  iconPad: {
    padding: 6,
  },
  totalBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 12,
  },
  totalBarLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  prefLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  currencyRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  currencyChip: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  currencyText: {
    fontSize: 13,
    fontWeight: '700',
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 14,
  },
  signOutText: {
    fontSize: 15,
    fontWeight: '700',
  },
  modalLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  modalInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
  },
  modalBtn: {
    marginTop: 18,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  modalBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
