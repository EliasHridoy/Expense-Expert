import React, { useEffect, useState } from 'react';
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
  CalculatorInput,
  CategoryCardPicker,
  DateField,
  LoadingView,
  PersonPicker,
  ScreenContainer,
  SubcategoryPicker,
} from '../index';
import { useAuth } from '../../context/AuthContext';
import { useCategories } from '../../context/CategoryContext';
import { useSettings } from '../../context/SettingsContext';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../theme/ThemeContext';
import { ExpenseCategory } from '../../models/expense.model';
import { Person } from '../../models/person.model';
import {
  addExpense,
  subscribeExpenseById,
  updateExpense,
} from '../../services/expenseService';
import { addPerson, subscribePersons } from '../../services/personService';
import { toDate } from '../../utils/dateUtils';
import { selectionTap, successNotification } from '../../utils/haptics';

const TITLE_SUGGESTIONS = ['Grocery', 'Coffee', 'Transport', 'Utilities', 'Shopping'];

interface ExpenseFormScreenProps {
  expenseId?: string;
}

export function ExpenseFormScreen({ expenseId }: ExpenseFormScreenProps) {
  const { user } = useAuth();
  const { colors } = useTheme();
  const { formatCurrency } = useSettings();
  const { registerSubcategory } = useCategories();
  const { showToast } = useToast();
  const router = useRouter();

  const isEditMode = Boolean(expenseId);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [isLoading, setIsLoading] = useState(isEditMode);
  const [isSaving, setIsSaving] = useState(false);

  const [persons, setPersons] = useState<Person[]>([]);
  const [amount, setAmount] = useState<number | null>(null);
  const [category, setCategory] = useState<string>(ExpenseCategory.Other);
  const [subcategory, setSubcategory] = useState('');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState<Date>(new Date());
  const [description, setDescription] = useState('');
  const [isLoan, setIsLoan] = useState(false);
  const [loanPersonId, setLoanPersonId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    return subscribePersons(user.uid, setPersons);
  }, [user]);

  useEffect(() => {
    if (!user || !expenseId) return;
    return subscribeExpenseById(user.uid, expenseId, (exp) => {
      if (exp) {
        setTitle(exp.title);
        setDescription(exp.description || '');
        setAmount(exp.amount);
        setCategory(exp.category);
        setSubcategory(exp.subcategory || '');
        setDate(toDate(exp.date));
        setIsLoan(exp.isLoan);
        setLoanPersonId(exp.loanPersonId);
      }
      setIsLoading(false);
    });
  }, [user, expenseId]);

  const canProceed = () => {
    if (step === 1) return amount !== null && amount > 0 && Boolean(category);
    if (step === 2) return Boolean(title.trim());
    return true;
  };

  const handleAddPerson = async (name: string) => {
    if (!user) return;
    try {
      const id = await addPerson(user.uid, name);
      setLoanPersonId(id);
      showToast(`Added "${name}"`, 'success');
    } catch {
      showToast('Failed to add person', 'error');
    }
  };

  const handleSubmit = async () => {
    if (!user || !amount || amount <= 0 || !title.trim()) return;
    setIsSaving(true);
    try {
      const sub = subcategory.trim() || null;
      if (sub) {
        await registerSubcategory(sub);
      }
      const dto = {
        title: title.trim(),
        description: description.trim(),
        amount,
        category,
        subcategory: sub,
        date,
        isLoan,
        loanPersonId: isLoan ? loanPersonId : null,
      };
      if (isEditMode && expenseId) {
        await updateExpense(user.uid, expenseId, dto);
        showToast('Expense updated', 'success');
      } else {
        await addExpense(user.uid, dto);
        showToast('Expense added', 'success');
      }
      successNotification();
      router.back();
    } catch {
      showToast('Failed to save expense', 'error');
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
              onPress={() => setStep((s) => (s === 3 ? 2 : 1))}
              style={[styles.circleBtn, { backgroundColor: colors.surfaceSecondary }]}
            >
              <Ionicons name="chevron-back" size={20} color={colors.text} />
            </TouchableOpacity>
          )}
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            {isEditMode ? 'Edit Expense' : 'Add Expense'}
          </Text>
        </View>
        <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="close" size={24} color={colors.textMuted} />
        </TouchableOpacity>
      </View>

      <View style={styles.stepBar}>
        {[1, 2, 3].map((s) => (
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
          {step === 1 && (
            <View style={styles.stepContent}>
              <Text style={[styles.stepHeading, { color: colors.text }]}>
                How much did you spend?
              </Text>

              {!isEditMode && (
                <TouchableOpacity
                  onPress={() => router.replace('/shopping/new')}
                  style={[
                    styles.shoppingBanner,
                    {
                      backgroundColor: colors.primaryLight,
                      borderColor: colors.primary,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 22 }}>🛒</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.bannerTitle, { color: colors.text }]}>
                      Shopping or Grocery trip?
                    </Text>
                    <Text style={[styles.bannerSub, { color: colors.textSecondary }]}>
                      Tap to itemize quantities & prices
                    </Text>
                  </View>
                  <Ionicons name="arrow-forward" size={18} color={colors.primary} />
                </TouchableOpacity>
              )}

              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.label, { color: colors.textMuted, textAlign: 'center' }]}>
                  AMOUNT
                </Text>
                <CalculatorInput
                  testID="expense-amount-input"
                  value={amount}
                  onChangeValue={setAmount}
                  hero
                  autoFocus={!isEditMode}
                />
              </View>

              <View>
                <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                  Category
                </Text>
                <CategoryCardPicker
                  selectedValue={category}
                  onSelect={setCategory}
                />
              </View>

              <SubcategoryPicker
                value={subcategory}
                onChangeValue={setSubcategory}
              />
            </View>
          )}

          {step === 2 && (
            <View style={styles.stepContent}>
              <Text style={[styles.stepHeading, { color: colors.text }]}>
                What was it for?
              </Text>

              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                  Title
                </Text>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder="e.g., Grocery shopping"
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

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.suggestionsRow}
                >
                  {TITLE_SUGGESTIONS.map((s) => (
                    <TouchableOpacity
                      key={s}
                      onPress={() => {
                        selectionTap();
                        setTitle(s);
                      }}
                      style={[
                        styles.suggestionChip,
                        { backgroundColor: colors.surfaceSecondary },
                      ]}
                    >
                      <Text
                        style={[styles.suggestionText, { color: colors.textSecondary }]}
                      >
                        {s}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                <View style={{ marginTop: 16 }}>
                  <DateField value={date} onChange={setDate} />
                </View>
              </View>
            </View>
          )}

          {step === 3 && (
            <View style={styles.stepContent}>
              <Text style={[styles.stepHeading, { color: colors.text }]}>
                Almost done!
              </Text>

              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                  Note (Optional)
                </Text>
                <TextInput
                  value={description}
                  onChangeText={setDescription}
                  placeholder="Add extra details..."
                  placeholderTextColor={colors.textMuted}
                  multiline
                  numberOfLines={3}
                  style={[
                    styles.textarea,
                    {
                      backgroundColor: colors.surfaceSecondary,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                />

                <View
                  style={[
                    styles.loanToggleBox,
                    { backgroundColor: colors.primaryLight },
                  ]}
                >
                  <Text style={[styles.loanToggleText, { color: colors.primaryText }]}>
                    Is this a loan given to someone?
                  </Text>
                  <Switch
                    testID="expense-loan-switch"
                    value={isLoan}
                    onValueChange={setIsLoan}
                    trackColor={{ false: colors.border, true: colors.primary }}
                  />
                </View>

                {isLoan && (
                  <View style={{ marginTop: 14 }}>
                    <PersonPicker
                      persons={persons}
                      selectedId={loanPersonId}
                      onSelect={setLoanPersonId}
                      onAddPerson={handleAddPerson}
                    />
                  </View>
                )}

                <View
                  style={[
                    styles.summaryBox,
                    {
                      backgroundColor: colors.surfaceSecondary,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>
                    SUMMARY
                  </Text>
                  <View style={styles.summaryRow}>
                    <Text style={[styles.summaryTitle, { color: colors.text }]}>
                      {title || 'Untitled'}
                    </Text>
                    <Text style={[styles.summaryAmt, { color: colors.text }]}>
                      {formatCurrency(amount ?? 0)}
                    </Text>
                  </View>
                  <Text style={[styles.summaryMeta, { color: colors.textMuted }]}>
                    {category}
                    {subcategory ? ` • ${subcategory}` : ''} •{' '}
                    {date.toLocaleDateString()}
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
          {step < 3 ? (
            <TouchableOpacity
              onPress={() => setStep((s) => (s === 1 ? 2 : 3))}
              disabled={!canProceed()}
              style={[
                styles.ctaBtn,
                {
                  backgroundColor: colors.primary,
                  opacity: canProceed() ? 1 : 0.5,
                },
              ]}
            >
              <Text style={styles.ctaText}>Continue</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={handleSubmit}
              disabled={isSaving}
              style={[
                styles.ctaBtn,
                {
                  backgroundColor: colors.success,
                  opacity: isSaving ? 0.6 : 1,
                },
              ]}
            >
              <Text style={styles.ctaText}>
                {isSaving
                  ? 'Saving...'
                  : isEditMode
                  ? 'Update Expense'
                  : 'Save Expense'}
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
    paddingBottom: 32,
  },
  stepContent: {
    gap: 18,
  },
  stepHeading: {
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  shoppingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
  },
  bannerTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  bannerSub: {
    fontSize: 12,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  sectionLabel: {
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
  suggestionsRow: {
    gap: 8,
    paddingTop: 10,
  },
  suggestionChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  suggestionText: {
    fontSize: 12,
    fontWeight: '600',
  },
  textarea: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  loanToggleBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 14,
    padding: 14,
    marginTop: 14,
  },
  loanToggleText: {
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  summaryBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginTop: 16,
    gap: 4,
  },
  summaryLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  summaryAmt: {
    fontSize: 16,
    fontWeight: '800',
  },
  summaryMeta: {
    fontSize: 12,
    textTransform: 'capitalize',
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
