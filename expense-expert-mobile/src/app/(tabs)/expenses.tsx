import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  AmountText,
  CategoryBadge,
  EmptyState,
  FAB,
  LoadingView,
  MonthPicker,
  ScreenContainer,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import { useCategories } from '../../context/CategoryContext';
import { useSelectedMonth } from '../../context/MonthContext';
import { useTheme } from '../../theme/ThemeContext';
import { Expense } from '../../models/expense.model';
import { subscribeExpensesByMonth } from '../../services/expenseService';
import { subscribeMonthSummary } from '../../services/dashboardService';
import { formatRelativeDate, toDate } from '../../utils/dateUtils';
import { selectionTap } from '../../utils/haptics';

type SortBy = 'date' | 'amount' | 'alpha';
type GroupBy = 'none' | 'category';

export default function ExpensesScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const { getCategoryMeta } = useCategories();
  const router = useRouter();

  const { selectedMonth: currentMonth, setSelectedMonth: setCurrentMonth } = useSelectedMonth();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [remainingAmount, setRemainingAmount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortBy>('date');
  const [groupBy, setGroupBy] = useState<GroupBy>('none');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!user) return;
    setIsLoading(true);
    const unsubExp = subscribeExpensesByMonth(user.uid, currentMonth, (list) => {
      setExpenses(list);
      setIsLoading(false);
      setRefreshing(false);
    });
    const unsubSum = subscribeMonthSummary(user.uid, currentMonth, (summary) => {
      setRemainingAmount(summary.remaining);
    });
    return () => {
      unsubExp();
      unsubSum();
    };
  }, [user, currentMonth, reloadKey]);

  const totalAmount = useMemo(
    () => expenses.reduce((sum, e) => sum + e.amount, 0),
    [expenses]
  );

  const groups = useMemo(() => {
    let list = [...expenses];
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q) ||
          (e.subcategory && e.subcategory.toLowerCase().includes(q)) ||
          (e.shoppingListName && e.shoppingListName.toLowerCase().includes(q))
      );
    }

    if (sortBy === 'date') {
      list.sort((a, b) => toDate(b.date).getTime() - toDate(a.date).getTime());
    } else if (sortBy === 'amount') {
      list.sort((a, b) => b.amount - a.amount);
    } else {
      list.sort((a, b) => a.title.localeCompare(b.title));
    }

    if (groupBy === 'category') {
      const map = new Map<string, { name: string; total: number; items: Expense[] }>();
      for (const e of list) {
        if (!map.has(e.category)) {
          map.set(e.category, { name: e.category, total: 0, items: [] });
        }
        const g = map.get(e.category)!;
        g.items.push(e);
        g.total += e.amount;
      }
      return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
    }

    return [{ name: 'All', total: totalAmount, items: list }];
  }, [expenses, searchQuery, sortBy, groupBy, totalAmount]);

  const renderExpenseCard = (item: Expense) => {
    const meta = getCategoryMeta(item.category);
    return (
      <TouchableOpacity
        key={item.id}
        activeOpacity={0.8}
        onPress={() => router.push(`/expense/${item.id}`)}
        style={[
          styles.expenseCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={[styles.iconCircle, { backgroundColor: colors.surfaceSecondary }]}>
          <Text style={styles.emoji}>{meta.icon}</Text>
        </View>
        <View style={styles.expenseBody}>
          <Text style={[styles.expenseTitle, { color: colors.text }]} numberOfLines={1}>
            {item.title}
          </Text>
          <View style={styles.badgesRow}>
            {groupBy !== 'category' && (
              <CategoryBadge category={item.category} subcategory={item.subcategory} />
            )}
            {item.isLoan && (
              <View style={[styles.tagPill, { backgroundColor: colors.warningLight }]}>
                <Text style={[styles.tagText, { color: colors.warning }]}>Loan</Text>
              </View>
            )}
            {item.shoppingListId && (
              <View style={[styles.tagPill, { backgroundColor: colors.successLight }]}>
                <Text style={[styles.tagText, { color: colors.success }]}>
                  🛒 {item.shoppingListName || 'Shopping'}
                </Text>
              </View>
            )}
          </View>
          <Text style={[styles.dateText, { color: colors.textMuted }]}>
            {formatRelativeDate(item.date)}
          </Text>
        </View>
        <AmountText amount={item.amount} type="expense" style={styles.amount} />
      </TouchableOpacity>
    );
  };

  return (
    <ScreenContainer>
      <View style={styles.topSection}>
        <View style={styles.headerRow}>
          <Text style={[styles.title, { color: colors.text }]}>Expenses</Text>
          <View style={styles.quickNavRow}>
            <TouchableOpacity
              onPress={() => router.push('/drafts')}
              style={[
                styles.navPill,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.navPillText, { color: colors.text }]}>📋 Drafts</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.push('/shopping')}
              style={[
                styles.navPill,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.navPillText, { color: colors.text }]}>🛒 Shopping</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.summaryRow}>
          <MonthPicker currentMonth={currentMonth} onMonthChange={setCurrentMonth} />
          <View style={styles.totalsCol}>
            <View testID="expenses-spent" style={styles.totalLine}>
              <Text style={[styles.totalLabel, { color: colors.textMuted }]}>Spent </Text>
              <AmountText amount={totalAmount} type="expense" style={styles.totalNum} />
            </View>
            <View testID="expenses-left" style={styles.totalLine}>
              <Text style={[styles.totalLabel, { color: colors.textMuted }]}>Left </Text>
              <AmountText
                amount={remainingAmount < 0 ? -remainingAmount : remainingAmount}
                type={remainingAmount >= 0 ? 'income' : 'expense'}
                style={styles.totalNum}
              />
            </View>
          </View>
        </View>

        {expenses.length > 0 && (
          <View style={styles.filterBlock}>
            <View
              style={[
                styles.searchBox,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="search-outline" size={17} color={colors.textMuted} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search title, category, subcategory..."
                placeholderTextColor={colors.textMuted}
                style={[styles.searchInput, { color: colors.text }]}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={17} color={colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.controlsRow}>
              <View style={styles.chipsGroup}>
                {(['date', 'amount', 'alpha'] as SortBy[]).map((s) => {
                  const active = sortBy === s;
                  return (
                    <TouchableOpacity
                      key={s}
                      onPress={() => {
                        selectionTap();
                        setSortBy(s);
                      }}
                      style={[
                        styles.filterChip,
                        {
                          backgroundColor: active
                            ? colors.primaryLight
                            : colors.surfaceSecondary,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          { color: active ? colors.primaryText : colors.textSecondary },
                        ]}
                      >
                        {s === 'alpha' ? 'Name' : s.charAt(0).toUpperCase() + s.slice(1)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity
                onPress={() => {
                  selectionTap();
                  setGroupBy(groupBy === 'none' ? 'category' : 'none');
                }}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor:
                      groupBy === 'category'
                        ? colors.primaryLight
                        : colors.surfaceSecondary,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    {
                      color:
                        groupBy === 'category'
                          ? colors.primaryText
                          : colors.textSecondary,
                    },
                  ]}
                >
                  {groupBy === 'category' ? 'Grouped' : 'Group'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>

      {isLoading ? (
        <LoadingView />
      ) : expenses.length === 0 ? (
        <View style={styles.emptyWrap}>
          <EmptyState
            icon="💸"
            message="No expenses recorded for this month."
            actionLabel="Add your first expense"
            onAction={() => router.push('/expense/new')}
          />
        </View>
      ) : (
        <FlatList
          data={groups}
          keyExtractor={(item) => item.name}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                setReloadKey((k) => k + 1);
              }}
              tintColor={colors.primary}
            />
          }
          renderItem={({ item: group }) => (
            <View style={styles.groupBlock}>
              {groupBy === 'category' && (
                <View style={styles.groupHeader}>
                  <CategoryBadge category={group.name} />
                  <AmountText amount={group.total} type="expense" />
                </View>
              )}
              <View style={styles.groupItems}>
                {group.items.map(renderExpenseCard)}
              </View>
            </View>
          )}
        />
      )}

      <FAB
        onPress={() => router.push('/expense/new')}
        accessibilityLabel="Add expense"
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topSection: {
    paddingHorizontal: 16,
    paddingTop: 12,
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
  quickNavRow: {
    flexDirection: 'row',
    gap: 8,
  },
  navPill: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  navPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 12,
  },
  totalsCol: {
    alignItems: 'flex-end',
    gap: 2,
  },
  totalLine: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  totalLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  totalNum: {
    fontSize: 13,
  },
  filterBlock: {
    gap: 10,
    marginBottom: 8,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 9,
    fontSize: 14,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chipsGroup: {
    flexDirection: 'row',
    gap: 6,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  emptyWrap: {
    padding: 16,
  },
  listContent: {
    padding: 16,
    paddingBottom: 96,
    gap: 14,
  },
  groupBlock: {
    gap: 8,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    paddingBottom: 4,
  },
  groupItems: {
    gap: 10,
  },
  expenseCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 20,
  },
  expenseBody: {
    flex: 1,
    gap: 4,
  },
  expenseTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tagPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  tagText: {
    fontSize: 11,
    fontWeight: '600',
  },
  dateText: {
    fontSize: 11,
  },
  amount: {
    fontSize: 15,
  },
});
