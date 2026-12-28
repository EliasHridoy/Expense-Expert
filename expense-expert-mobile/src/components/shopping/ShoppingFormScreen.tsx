import React, { useEffect, useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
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
  ConfirmModal,
  DateField,
  LoadingView,
  ScreenContainer,
  SubcategoryPicker,
} from '../index';
import { useAuth } from '../../context/AuthContext';
import { useSelectedMonth } from '../../context/MonthContext';
import { useCategories } from '../../context/CategoryContext';
import { useSettings } from '../../context/SettingsContext';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../theme/ThemeContext';
import { ExpenseCategory } from '../../models/expense.model';
import {
  ShoppingItem,
  ShoppingList,
  ShoppingListStatus,
} from '../../models/shopping-list.model';
import {
  completeShoppingList,
  createShoppingList,
  deleteShoppingList,
  saveDirectShoppingExpense,
  subscribeShoppingListById,
  updateShoppingList,
} from '../../services/shoppingListService';
import { calculateShoppingTotal } from '../../utils/calculations';
import { defaultDateForMonth, toDate } from '../../utils/dateUtils';
import { selectionTap, successNotification } from '../../utils/haptics';

function makeEmptyItem(): ShoppingItem {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: '',
    quantity: '',
    price: 0,
    checked: false,
    subcategory: '',
  };
}

interface ShoppingFormScreenProps {
  listId?: string;
}

export function ShoppingFormScreen({ listId }: ShoppingFormScreenProps) {
  const { user } = useAuth();
  const { colors } = useTheme();
  const { formatCurrency } = useSettings();
  const { registerSubcategory } = useCategories();
  const { showToast } = useToast();
  const router = useRouter();

  const { selectedMonth } = useSelectedMonth();
  const isEditMode = Boolean(listId && listId !== 'new');
  const [isLoading, setIsLoading] = useState(isEditMode);
  const [isSaving, setIsSaving] = useState(false);
  const [existingList, setExistingList] = useState<ShoppingList | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  const [name, setName] = useState('Grocery Shopping');
  const [date, setDate] = useState<Date>(() => defaultDateForMonth(selectedMonth));
  const [category, setCategory] = useState<string>(ExpenseCategory.Food);
  const [subcategory, setSubcategory] = useState('');
  const [items, setItems] = useState<ShoppingItem[]>([
    makeEmptyItem(),
    makeEmptyItem(),
    makeEmptyItem(),
  ]);
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});

  const toggleItemExpanded = (id: string) => {
    selectionTap();
    setExpandedItems((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  useEffect(() => {
    if (!user || !isEditMode || !listId) return;
    return subscribeShoppingListById(
      user.uid,
      listId,
      (list) => {
        if (list) {
          setExistingList(list);
          setName(list.name);
          setDate(toDate(list.date));
          setCategory(list.category || ExpenseCategory.Food);
          setSubcategory(list.subcategory || '');
          setItems(list.items?.length ? list.items : [makeEmptyItem()]);
        } else {
          showToast('Shopping list not found', 'error');
          router.back();
        }
        setIsLoading(false);
      },
      () => {
        showToast('Failed to load shopping list', 'error');
        setIsLoading(false);
      }
    );
  }, [user, isEditMode, listId, router, showToast]);

  const computedTotal = useMemo(() => calculateShoppingTotal(items), [items]);
  const validItemsCount = useMemo(
    () => items.filter((i) => Number(i.price) > 0).length,
    [items]
  );

  const isCompleted = existingList?.status === ShoppingListStatus.Completed;

  const updateItem = (idx: number, patch: Partial<ShoppingItem>) => {
    setItems((prev) =>
      prev.map((it, i) => (i === idx ? { ...it, ...patch } : it))
    );
  };

  const addItemRow = () => {
    selectionTap();
    setItems((prev) => [...prev, makeEmptyItem()]);
  };

  const removeItemRow = (idx: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const prepareItems = async (markAllChecked: boolean): Promise<ShoppingItem[] | null> => {
    const cleaned = items
      .filter((i) => i.name.trim() !== '')
      .map((i) => ({
        id: i.id,
        name: i.name.trim(),
        subcategory: i.subcategory?.trim() || null,
        quantity: i.quantity?.trim() || '',
        price: Number(i.price) || 0,
        checked: markAllChecked ? true : Boolean(i.checked),
      }));

    if (cleaned.length === 0) {
      showToast('Please add at least one item', 'error');
      return null;
    }

    for (const item of cleaned) {
      if (item.subcategory) {
        await registerSubcategory(item.subcategory);
      }
    }
    if (subcategory.trim()) {
      await registerSubcategory(subcategory.trim());
    }

    return cleaned;
  };

  const handleSavePlan = async () => {
    if (!user || !name.trim()) {
      showToast('Please enter a list name', 'error');
      return;
    }
    const prepared = await prepareItems(false);
    if (!prepared) return;

    setIsSaving(true);
    try {
      const listSub = subcategory.trim() || null;
      if (isEditMode && existingList) {
        await updateShoppingList(user.uid, existingList.id, {
          name: name.trim(),
          date,
          category,
          subcategory: listSub,
          status: ShoppingListStatus.Planned,
          items: prepared,
          expenseId: existingList.expenseId,
        });
        showToast('Shopping plan updated', 'success');
      } else {
        await createShoppingList(user.uid, {
          name: name.trim(),
          date,
          category,
          subcategory: listSub,
          status: ShoppingListStatus.Planned,
          items: prepared,
        });
        showToast('Shopping plan saved', 'success');
      }
      successNotification();
      router.back();
    } catch {
      showToast('Failed to save shopping plan', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveExpense = async () => {
    if (!user || !name.trim()) {
      showToast('Please enter a list name', 'error');
      return;
    }
    const prepared = await prepareItems(true);
    if (!prepared) return;

    const total = calculateShoppingTotal(prepared);
    if (total <= 0) {
      showToast('Enter prices before saving as an expense', 'error');
      return;
    }

    setIsSaving(true);
    try {
      const listSub = subcategory.trim() || null;
      if (isEditMode && existingList) {
        if (existingList.expenseId) {
          await updateShoppingList(user.uid, existingList.id, {
            name: name.trim(),
            date,
            category,
            subcategory: listSub,
            status: ShoppingListStatus.Completed,
            items: prepared,
            totalAmount: total,
            expenseId: existingList.expenseId,
          });
          showToast('Expense & shopping list updated', 'success');
        } else {
          await updateShoppingList(user.uid, existingList.id, {
            name: name.trim(),
            date,
            category,
            subcategory: listSub,
            items: prepared,
            totalAmount: total,
          });
          await completeShoppingList(user.uid, {
            ...existingList,
            name: name.trim(),
            date,
            category,
            subcategory: listSub,
            items: prepared,
          });
          showToast('Converted and added to expenses!', 'success');
        }
      } else {
        await saveDirectShoppingExpense(user.uid, {
          name: name.trim(),
          date,
          category,
          subcategory: listSub,
          items: prepared,
          totalAmount: total,
        });
        showToast('Shopping expense recorded!', 'success');
      }
      successNotification();
      router.back();
    } catch {
      showToast('Failed to record shopping expense', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!user || !existingList) return;
    try {
      await deleteShoppingList(user.uid, existingList.id, existingList.expenseId);
      showToast('Shopping list deleted', 'success');
      router.back();
    } catch {
      showToast('Failed to delete shopping list', 'error');
    } finally {
      setDeleteConfirm(false);
    }
  };

  return (
    <ScreenContainer keyboardAvoiding edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          {isEditMode ? 'Edit Shopping List' : 'New Shopping List'}
        </Text>
        {isEditMode ? (
          <TouchableOpacity onPress={() => setDeleteConfirm(true)} hitSlop={8}>
            <Ionicons name="trash-outline" size={22} color={colors.danger} />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 38 }} />
        )}
      </View>

      {isLoading ? (
        <LoadingView />
      ) : (
        <>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {/* Meta Card */}
            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.label, { color: colors.textSecondary }]}>
                Shopping List Name *
              </Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="e.g. Weekly Groceries"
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

              <View style={{ marginTop: 14 }}>
                <DateField value={date} onChange={setDate} />
              </View>

              <View style={{ marginTop: 16 }}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>
                  Category
                </Text>
                <CategoryCardPicker
                  selectedValue={category}
                  onSelect={setCategory}
                />
              </View>

              <View style={{ marginTop: 16 }}>
                <SubcategoryPicker
                  label="Default Subcategory (Optional)"
                  value={subcategory}
                  onChangeValue={setSubcategory}
                />
              </View>
            </View>

            {/* Items Card */}
            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.itemsHeader}>
                <Text style={[styles.itemsTitle, { color: colors.text }]}>
                  Items ({items.length})
                </Text>
                <TouchableOpacity
                  onPress={addItemRow}
                  style={[styles.addItemPill, { backgroundColor: colors.primaryLight }]}
                >
                  <Text style={[styles.addItemText, { color: colors.primaryText }]}>
                    + Add Item
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.itemsList}>
                {items.map((item, idx) => {
                  const isExpanded = Boolean(expandedItems[item.id]);
                  const hasOptional = Boolean(
                    item.subcategory?.trim() || item.quantity?.trim()
                  );
                  return (
                    <View
                      key={item.id}
                      style={[
                        styles.itemCard,
                        {
                          backgroundColor: colors.surfaceSecondary,
                          borderColor: colors.border,
                          opacity: item.checked ? 0.72 : 1,
                        },
                      ]}
                    >
                      <View style={styles.itemTopRow}>
                        <TouchableOpacity
                          onPress={() => {
                            selectionTap();
                            updateItem(idx, { checked: !item.checked });
                          }}
                          style={styles.checkboxRow}
                        >
                          <Ionicons
                            name={item.checked ? 'checkbox' : 'square-outline'}
                            size={22}
                            color={item.checked ? colors.success : colors.textMuted}
                          />
                        </TouchableOpacity>

                        <TextInput
                          value={item.name}
                          onChangeText={(v) => updateItem(idx, { name: v })}
                          placeholder="Item name (e.g. Milk)"
                          placeholderTextColor={colors.textMuted}
                          style={[
                            styles.itemNameInput,
                            {
                              backgroundColor: colors.surface,
                              borderColor: colors.border,
                              color: colors.text,
                              textDecorationLine: item.checked ? 'line-through' : 'none',
                            },
                          ]}
                        />

                        <CalculatorInput
                          value={item.price > 0 ? item.price : null}
                          onChangeValue={(v) => updateItem(idx, { price: v ?? 0 })}
                          placeholder="Price"
                          showOperatorBar={false}
                          style={styles.itemPriceInput}
                        />

                        <TouchableOpacity
                          onPress={() => toggleItemExpanded(item.id)}
                          accessibilityLabel={`Toggle details for item ${idx + 1}`}
                          style={[
                            styles.expandBtn,
                            {
                              backgroundColor: isExpanded || hasOptional
                                ? colors.primaryLight
                                : colors.surface,
                              borderColor: isExpanded || hasOptional
                                ? colors.primary
                                : colors.border,
                            },
                          ]}
                          hitSlop={4}
                        >
                          <Ionicons
                            name={isExpanded ? 'chevron-up' : 'chevron-down'}
                            size={16}
                            color={
                              isExpanded || hasOptional
                                ? colors.primary
                                : colors.textMuted
                            }
                          />
                        </TouchableOpacity>

                        {items.length > 1 && (
                          <TouchableOpacity
                            onPress={() => removeItemRow(idx)}
                            hitSlop={8}
                          >
                            <Ionicons
                              name="close-circle"
                              size={20}
                              color={colors.textMuted}
                            />
                          </TouchableOpacity>
                        )}
                      </View>

                      {isExpanded && (
                        <View style={styles.itemBottomRow}>
                          <TextInput
                            value={item.subcategory || ''}
                            onChangeText={(v) => updateItem(idx, { subcategory: v })}
                            placeholder="Subcategory"
                            placeholderTextColor={colors.textMuted}
                            style={[
                              styles.smallInput,
                              {
                                flex: 1.2,
                                backgroundColor: colors.surface,
                                borderColor: colors.border,
                                color: colors.text,
                              },
                            ]}
                          />
                          <TextInput
                            value={item.quantity || ''}
                            onChangeText={(v) => updateItem(idx, { quantity: v })}
                            placeholder="Qty"
                            placeholderTextColor={colors.textMuted}
                            style={[
                              styles.smallInput,
                              {
                                flex: 0.9,
                                backgroundColor: colors.surface,
                                borderColor: colors.border,
                                color: colors.text,
                              },
                            ]}
                          />
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            </View>
          </ScrollView>

          {/* Sticky Footer */}
          <View
            style={[
              styles.footer,
              { backgroundColor: colors.surface, borderTopColor: colors.border },
            ]}
          >
            <View style={styles.totalRow}>
              <Text style={[styles.totalSub, { color: colors.textMuted }]}>
                Total ({validItemsCount} priced)
              </Text>
              <Text style={[styles.totalValue, { color: colors.text }]}>
                {formatCurrency(computedTotal, 2)}
              </Text>
            </View>

            <View style={styles.footerBtns}>
              {!isCompleted && (
                <TouchableOpacity
                  onPress={handleSavePlan}
                  disabled={isSaving || !name.trim()}
                  style={[
                    styles.planBtn,
                    {
                      backgroundColor: colors.surfaceSecondary,
                      borderColor: colors.border,
                      opacity: isSaving || !name.trim() ? 0.5 : 1,
                    },
                  ]}
                >
                  <Text style={[styles.planBtnText, { color: colors.text }]}>
                    Save Plan
                  </Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                onPress={handleSaveExpense}
                disabled={isSaving || !name.trim() || computedTotal <= 0}
                style={[
                  styles.expenseBtn,
                  {
                    backgroundColor: colors.success,
                    opacity:
                      isSaving || !name.trim() || computedTotal <= 0 ? 0.5 : 1,
                  },
                ]}
              >
                <Text style={styles.expenseBtnText}>
                  {isSaving
                    ? 'Saving...'
                    : isCompleted
                    ? 'Update Expense'
                    : 'Save as Expense'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </>
      )}

      <ConfirmModal
        visible={deleteConfirm}
        title="Delete Shopping List"
        message={
          existingList?.expenseId
            ? 'This list is linked to an expense, so the expense will also be removed.'
            : 'Are you sure you want to delete this shopping list?'
        }
        confirmLabel="Delete"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setDeleteConfirm(false)}
      />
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
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 24,
    gap: 16,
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
    paddingVertical: 11,
    fontSize: 15,
  },
  itemsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  itemsTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  addItemPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  addItemText: {
    fontSize: 12,
    fontWeight: '700',
  },
  itemsList: {
    gap: 10,
  },
  itemCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 10,
    gap: 8,
  },
  itemTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  checkboxRow: {
    padding: 2,
  },
  itemNameInput: {
    flex: 1.5,
    minWidth: 0,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '600',
  },
  itemPriceInput: {
    flex: 1,
    minWidth: 78,
  },
  expandBtn: {
    width: 30,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  smallInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 9,
    fontSize: 12,
  },
  footer: {
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalSub: {
    fontSize: 13,
    fontWeight: '600',
  },
  totalValue: {
    fontSize: 22,
    fontWeight: '800',
  },
  footerBtns: {
    flexDirection: 'row',
    gap: 10,
  },
  planBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
  },
  planBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  expenseBtn: {
    flex: 1.4,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
  },
  expenseBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
});
