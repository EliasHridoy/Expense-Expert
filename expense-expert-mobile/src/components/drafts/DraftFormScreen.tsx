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
  createDraft,
  subscribeDraftById,
  updateDraft,
} from '../../services/expenseDraftService';
import { addPerson, subscribePersons } from '../../services/personService';
import { selectionTap, successNotification } from '../../utils/haptics';

interface DraftFormScreenProps {
  draftId?: string;
}

export function DraftFormScreen({ draftId }: DraftFormScreenProps) {
  const { user } = useAuth();
  const { colors } = useTheme();
  const { formatCurrency } = useSettings();
  const { registerSubcategory } = useCategories();
  const { showToast } = useToast();
  const router = useRouter();

  const isEditMode = Boolean(draftId);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [isLoading, setIsLoading] = useState(isEditMode);
  const [isSaving, setIsSaving] = useState(false);

  const [persons, setPersons] = useState<Person[]>([]);
  const [targetAmount, setTargetAmount] = useState<number | null>(null);
  const [installmentCount, setInstallmentCount] = useState<number>(1);
  const [category, setCategory] = useState<string>(ExpenseCategory.Other);
  const [subcategory, setSubcategory] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isLoan, setIsLoan] = useState(false);
  const [loanPersonId, setLoanPersonId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    return subscribePersons(user.uid, setPersons);
  }, [user]);

  useEffect(() => {
    if (!user || !draftId) return;
    return subscribeDraftById(user.uid, draftId, (d) => {
      if (d) {
        setTargetAmount(d.targetAmount);
        setInstallmentCount(d.installmentCount || 1);
        setCategory(d.category);
        setSubcategory(d.subcategory || '');
        setTitle(d.title);
        setDescription(d.description || '');
        setIsLoan(d.isLoan);
        setLoanPersonId(d.loanPersonId);
      }
      setIsLoading(false);
    });
  }, [user, draftId]);

  const canProceed = () => {
    if (step === 1) return targetAmount !== null && targetAmount > 0 && installmentCount >= 1;
    if (step === 2) return Boolean(category);
    if (step === 3) return Boolean(title.trim());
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
    if (!user || !targetAmount || targetAmount <= 0 || !title.trim()) return;
    setIsSaving(true);
    try {
      const sub = subcategory.trim() || null;
      if (sub) await registerSubcategory(sub);

      const dto = {
        title: title.trim(),
        description: description.trim(),
        category,
        subcategory: sub,
        targetAmount,
        installmentCount: Math.max(1, installmentCount),
        isLoan,
        loanPersonId: isLoan ? loanPersonId : null,
      };
      if (isEditMode && draftId) {
        await updateDraft(user.uid, draftId, dto);
        showToast('Draft updated', 'success');
      } else {
        await createDraft(user.uid, dto);
        showToast('Draft created', 'success');
      }
      successNotification();
      router.back();
    } catch {
      showToast('Failed to save draft', 'error');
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
              onPress={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)}
              style={[styles.circleBtn, { backgroundColor: colors.surfaceSecondary }]}
            >
              <Ionicons name="chevron-back" size={20} color={colors.text} />
            </TouchableOpacity>
          )}
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            {isEditMode ? 'Edit Draft' : 'New Draft'}
          </Text>
        </View>
        <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="close" size={24} color={colors.textMuted} />
        </TouchableOpacity>
      </View>

      <View style={styles.stepBar}>
        {[1, 2, 3, 4].map((s) => (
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
                What&apos;s your target amount?
              </Text>
              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.label, { color: colors.textMuted, textAlign: 'center' }]}>
                  TARGET AMOUNT
                </Text>
                <CalculatorInput
                  testID="draft-target-amount"
                  value={targetAmount}
                  onChangeValue={setTargetAmount}
                  hero
                  autoFocus={!isEditMode}
                />
              </View>

              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.installHeader}>
                  <Text style={[styles.sectionLabel, { color: colors.text }]}>
                    Installments
                  </Text>
                  <Text style={[styles.installBadge, { color: colors.primary }]}>
                    {installmentCount}x
                  </Text>
                </View>

                <View style={styles.presetRow}>
                  {[1, 2, 3, 6, 12, 24].map((n) => {
                    const active = installmentCount === n;
                    return (
                      <TouchableOpacity
                        key={n}
                        onPress={() => {
                          selectionTap();
                          setInstallmentCount(n);
                        }}
                        style={[
                          styles.presetChip,
                          {
                            backgroundColor: active
                              ? colors.primaryLight
                              : colors.surfaceSecondary,
                            borderColor: active ? colors.primary : 'transparent',
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.presetText,
                            { color: active ? colors.primaryText : colors.text },
                          ]}
                        >
                          {n}x
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View style={styles.stepperRow}>
                  <TouchableOpacity
                    onPress={() => setInstallmentCount((v) => Math.max(1, v - 1))}
                    style={[styles.stepperBtn, { backgroundColor: colors.surfaceSecondary }]}
                  >
                    <Ionicons name="remove" size={20} color={colors.text} />
                  </TouchableOpacity>
                  <Text style={[styles.stepperVal, { color: colors.text }]}>
                    {installmentCount}
                  </Text>
                  <TouchableOpacity
                    onPress={() => setInstallmentCount((v) => v + 1)}
                    style={[styles.stepperBtn, { backgroundColor: colors.surfaceSecondary }]}
                  >
                    <Ionicons name="add" size={20} color={colors.text} />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}

          {step === 2 && (
            <View style={styles.stepContent}>
              <Text style={[styles.stepHeading, { color: colors.text }]}>
                Pick a category
              </Text>
              <CategoryCardPicker
                selectedValue={category}
                onSelect={setCategory}
              />
              <SubcategoryPicker
                value={subcategory}
                onChangeValue={setSubcategory}
              />
            </View>
          )}

          {step === 3 && (
            <View style={styles.stepContent}>
              <Text style={[styles.stepHeading, { color: colors.text }]}>
                Give it a name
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
                  placeholder="e.g., Monthly Rent, WiFi"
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
                  style={[
                    styles.sectionLabel,
                    { color: colors.textSecondary, marginTop: 14 },
                  ]}
                >
                  Description (Optional)
                </Text>
                <TextInput
                  value={description}
                  onChangeText={setDescription}
                  placeholder="Any details to remember..."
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
              </View>
            </View>
          )}

          {step === 4 && (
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
                <View
                  style={[
                    styles.loanToggleBox,
                    { backgroundColor: colors.primaryLight },
                  ]}
                >
                  <Text style={[styles.loanToggleText, { color: colors.primaryText }]}>
                    Is this draft for a loan?
                  </Text>
                  <Switch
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
                      {formatCurrency(targetAmount ?? 0)}
                    </Text>
                  </View>
                  <Text style={[styles.summaryMeta, { color: colors.textMuted }]}>
                    {category} • {installmentCount} installment(s)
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
          {step < 4 ? (
            <TouchableOpacity
              onPress={() => setStep((s) => (s + 1) as 1 | 2 | 3 | 4)}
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
                { backgroundColor: colors.success, opacity: isSaving ? 0.6 : 1 },
              ]}
            >
              <Text style={styles.ctaText}>
                {isSaving
                  ? 'Saving...'
                  : isEditMode
                  ? 'Update Draft'
                  : 'Save Draft'}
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
  installHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  installBadge: {
    fontSize: 15,
    fontWeight: '800',
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  presetChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  presetText: {
    fontSize: 13,
    fontWeight: '700',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
  },
  stepperBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperVal: {
    fontSize: 20,
    fontWeight: '800',
    minWidth: 36,
    textAlign: 'center',
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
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
  },
  loanToggleText: {
    fontSize: 13,
    fontWeight: '700',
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
