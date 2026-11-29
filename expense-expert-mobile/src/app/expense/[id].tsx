import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  AmountText,
  CategoryBadge,
  ConfirmModal,
  EmptyState,
  LoadingView,
  ScreenContainer,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../theme/ThemeContext';
import { Expense } from '../../models/expense.model';
import { deleteExpense, subscribeExpenseById } from '../../services/expenseService';
import { formatRelativeDate, toDate } from '../../utils/dateUtils';
import { successNotification } from '../../utils/haptics';

export default function ExpenseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const { showToast } = useToast();
  const router = useRouter();

  const [expense, setExpense] = useState<Expense | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!user || !id) return;
    return subscribeExpenseById(user.uid, id, (exp) => {
      setExpense(exp);
      setIsLoading(false);
    });
  }, [user, id]);

  const handleDelete = async () => {
    if (!user || !expense) return;
    try {
      await deleteExpense(user.uid, expense.id, expense.shoppingListId);
      successNotification();
      showToast('Expense deleted', 'success');
      router.back();
    } catch {
      showToast('Failed to delete expense', 'error');
    } finally {
      setConfirmDelete(false);
    }
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Expense Details</Text>
        <View style={{ width: 38 }} />
      </View>

      {isLoading ? (
        <LoadingView />
      ) : !expense ? (
        <View style={styles.pad}>
          <EmptyState icon="❓" message="Expense not found." />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.pad}>
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.topRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, { color: colors.text }]}>
                  {expense.title}
                </Text>
                <View style={styles.badges}>
                  <CategoryBadge
                    category={expense.category}
                    subcategory={expense.subcategory}
                  />
                  {expense.isLoan && (
                    <View style={[styles.pill, { backgroundColor: colors.warningLight }]}>
                      <Text style={[styles.pillText, { color: colors.warning }]}>Loan</Text>
                    </View>
                  )}
                </View>
              </View>
              <AmountText
                amount={expense.amount}
                type="expense"
                style={{ fontSize: 22 }}
              />
            </View>

            {expense.description ? (
              <Text style={[styles.desc, { color: colors.textSecondary }]}>
                {expense.description}
              </Text>
            ) : null}

            <Text style={[styles.dateText, { color: colors.textMuted }]}>
              {formatRelativeDate(expense.date)} • {toDate(expense.date).toLocaleDateString()}
            </Text>

            {expense.shoppingListId && (
              <TouchableOpacity
                onPress={() => router.push(`/shopping/${expense.shoppingListId}`)}
                style={[
                  styles.shoppingLink,
                  {
                    backgroundColor: colors.successLight,
                    borderColor: colors.success,
                  },
                ]}
              >
                <Text style={{ fontSize: 22 }}>🛒</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.shopTitle, { color: colors.text }]}>
                    Itemized Shopping List
                  </Text>
                  <Text style={[styles.shopSub, { color: colors.textSecondary }]}>
                    View or edit items, quantities & prices
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.success} />
              </TouchableOpacity>
            )}

            <View style={[styles.actionsRow, { borderTopColor: colors.border }]}>
              <TouchableOpacity
                onPress={() => router.push(`/expense/${expense.id}/edit`)}
                style={[styles.editBtn, { backgroundColor: colors.primaryLight }]}
              >
                <Text style={[styles.editText, { color: colors.primaryText }]}>Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setConfirmDelete(true)}
                style={[styles.delBtn, { backgroundColor: colors.dangerLight }]}
              >
                <Text style={[styles.delText, { color: colors.danger }]}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      )}

      <ConfirmModal
        visible={confirmDelete}
        title="Delete Expense"
        message={
          expense?.shoppingListId
            ? 'This expense is linked to a shopping list, so the associated shopping list will also be deleted.'
            : 'Are you sure you want to delete this expense? This cannot be undone.'
        }
        confirmLabel="Delete"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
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
    fontWeight: '700',
  },
  pad: {
    padding: 16,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    gap: 14,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  pill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  pillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  desc: {
    fontSize: 14,
    lineHeight: 20,
  },
  dateText: {
    fontSize: 12,
  },
  shoppingLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
  },
  shopTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  shopSub: {
    fontSize: 11,
    marginTop: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 14,
    borderTopWidth: 1,
  },
  editBtn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  editText: {
    fontSize: 14,
    fontWeight: '700',
  },
  delBtn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  delText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
