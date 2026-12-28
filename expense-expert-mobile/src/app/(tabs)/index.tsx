import React, { useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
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
  MonthlyBarChart,
  MonthPicker,
  ProgressBar,
  ScreenContainer,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { useSelectedMonth } from '../../context/MonthContext';
import { useTheme } from '../../theme/ThemeContext';
import { CategoryBreakdown, MonthSummary, MonthlyTrend } from '../../models/dashboard.model';
import {
  subscribeCategoryBreakdown,
  subscribeMonthlyTrend,
  subscribeMonthSummary,
} from '../../services/dashboardService';
import { selectionTap } from '../../utils/haptics';

export default function DashboardScreen() {
  const { user } = useAuth();
  const { colors, isDark, toggleTheme } = useTheme();
  const { formatCurrency } = useSettings();
  const router = useRouter();

  const { selectedMonth: currentMonth, setSelectedMonth: setCurrentMonth } = useSelectedMonth();
  const [summary, setSummary] = useState<MonthSummary | null>(null);
  const [trend, setTrend] = useState<MonthlyTrend[]>([]);
  const [categories, setCategories] = useState<CategoryBreakdown[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedCats, setExpandedCats] = useState<Set<string>>(new Set());
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!user) return;
    setIsLoading(true);

    const unsubSummary = subscribeMonthSummary(user.uid, currentMonth, (data) => {
      setSummary(data);
      setIsLoading(false);
      setRefreshing(false);
    });

    const unsubCats = subscribeCategoryBreakdown(user.uid, currentMonth, setCategories);

    return () => {
      unsubSummary();
      unsubCats();
    };
  }, [user, currentMonth, reloadKey]);

  useEffect(() => {
    if (!user) return;
    const unsubTrend = subscribeMonthlyTrend(user.uid, 6, setTrend, currentMonth);
    return unsubTrend;
  }, [user, currentMonth, reloadKey]);

  const toggleCategory = (cat: string) => {
    selectionTap();
    setExpandedCats((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  const onRefresh = () => {
    setRefreshing(true);
    setReloadKey((k) => k + 1);
  };

  const displayName =
    user?.displayName || user?.email?.split('@')[0] || 'there';

  return (
    <ScreenContainer>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
      >
        {/* Top Header */}
        <View style={styles.header}>
          <View>
            <Text style={[styles.greeting, { color: colors.textMuted }]}>
              Hello, {displayName}
            </Text>
            <Text style={[styles.title, { color: colors.text }]}>Dashboard</Text>
          </View>
          <TouchableOpacity
            onPress={() => {
              selectionTap();
              toggleTheme();
            }}
            style={[
              styles.iconBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
            accessibilityLabel="Toggle theme"
          >
            <Ionicons
              name={isDark ? 'sunny-outline' : 'moon-outline'}
              size={20}
              color={colors.text}
            />
          </TouchableOpacity>
        </View>

        <View style={styles.monthRow}>
          <MonthPicker currentMonth={currentMonth} onMonthChange={setCurrentMonth} />
        </View>

        {isLoading && !summary ? (
          <LoadingView message="Loading your finances..." />
        ) : (
          <View style={styles.sections}>
            {/* Hero Remaining Balance Card */}
            {summary && (
              <View
                testID="dashboard-hero-card"
                style={[
                  styles.heroCard,
                  {
                    backgroundColor:
                      summary.remaining >= 0 ? colors.primary : colors.danger,
                  },
                ]}
              >
                <Text style={styles.heroLabel}>Remaining Balance</Text>
                <Text testID="dashboard-hero-amount" style={styles.heroAmount}>
                  {summary.remaining < 0 ? '-' : ''}
                  {formatCurrency(Math.abs(summary.remaining))}
                </Text>
                <View style={styles.heroMetaRow}>
                  <View style={styles.heroPill}>
                    <Text style={styles.heroPillText}>
                      Carryover: {formatCurrency(summary.previousMonthRemaining)}
                    </Text>
                  </View>
                  <View style={styles.heroPill}>
                    <Text style={styles.heroPillText}>
                      This Month: {formatCurrency(summary.currentMonthIncome)}
                    </Text>
                  </View>
                  {summary.loansTakenIncome > 0 && (
                    <View style={styles.heroPill}>
                      <Text style={styles.heroPillText}>
                        Borrowed: {formatCurrency(summary.loansTakenIncome)}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            )}

            {/* 2x2 KPI Summary Grid */}
            {summary && (
              <View style={styles.kpiGrid}>
                <View style={styles.kpiRow}>
                  <TouchableOpacity
                    testID="kpi-income"
                    onPress={() => router.push('/(tabs)/profile')}
                    style={[
                      styles.kpiCard,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>
                      Income
                    </Text>
                    <AmountText
                      amount={summary.totalIncome}
                      type="income"
                      style={styles.kpiValue}
                    />
                  </TouchableOpacity>

                  <TouchableOpacity
                    testID="kpi-expenses"
                    onPress={() => router.push('/(tabs)/expenses')}
                    style={[
                      styles.kpiCard,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>
                      Expenses ({summary.expenseCount})
                    </Text>
                    <AmountText
                      amount={summary.totalExpenses}
                      type="expense"
                      style={styles.kpiValue}
                    />
                  </TouchableOpacity>
                </View>

                <View style={styles.kpiRow}>
                  <TouchableOpacity
                    testID="kpi-savings"
                    onPress={() => router.push('/(tabs)/savings')}
                    style={[
                      styles.kpiCard,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>
                      Savings
                    </Text>
                    <AmountText
                      amount={summary.totalSavings}
                      type="income"
                      style={styles.kpiValue}
                    />
                  </TouchableOpacity>

                  <View
                    testID="kpi-remaining"
                    style={[
                      styles.kpiCard,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>
                      Remaining Balance
                    </Text>
                    <AmountText
                      amount={summary.remaining}
                      type={
                        summary.remaining > 0
                          ? 'income'
                          : summary.remaining < 0
                          ? 'expense'
                          : 'neutral'
                      }
                      style={styles.kpiValue}
                    />
                  </View>
                </View>
              </View>
            )}

            {/* Category Breakdown */}
            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.cardHeader}>
                <View>
                  <Text style={[styles.cardTitle, { color: colors.text }]}>
                    Category Breakdown
                  </Text>
                  <Text style={[styles.cardSub, { color: colors.textMuted }]}>
                    Tap a category to inspect subcategories
                  </Text>
                </View>
                <View
                  style={[
                    styles.countBadge,
                    { backgroundColor: colors.surfaceSecondary },
                  ]}
                >
                  <Text style={[styles.countText, { color: colors.textSecondary }]}>
                    {categories.length}
                  </Text>
                </View>
              </View>

              {categories.length === 0 ? (
                <EmptyState
                  icon="📊"
                  message="No expenses recorded for this month."
                />
              ) : (
                <View style={styles.catList}>
                  {categories.map((item) => {
                    const expanded = expandedCats.has(item.category);
                    return (
                      <View
                        key={item.category}
                        style={[
                          styles.catItem,
                          {
                            backgroundColor: colors.surfaceSecondary,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <TouchableOpacity
                          onPress={() => toggleCategory(item.category)}
                          style={styles.catRow}
                        >
                          <View style={styles.catLeft}>
                            <CategoryBadge category={item.category} />
                            <Text style={[styles.txnCount, { color: colors.textMuted }]}>
                              {item.count} {item.count === 1 ? 'txn' : 'txns'}
                            </Text>
                          </View>

                          <View style={styles.catRight}>
                            <View style={{ alignItems: 'flex-end' }}>
                              <Text style={[styles.catTotal, { color: colors.text }]}>
                                {formatCurrency(item.total)}
                              </Text>
                              <Text style={[styles.catPct, { color: colors.textMuted }]}>
                                {item.percentage.toFixed(1)}%
                              </Text>
                            </View>
                            <Ionicons
                              name={expanded ? 'chevron-down' : 'chevron-forward'}
                              size={16}
                              color={colors.textMuted}
                            />
                          </View>
                        </TouchableOpacity>

                        <ProgressBar
                          percent={item.percentage}
                          color={colors.primary}
                          height={4}
                        />

                        {expanded && item.subcategories && item.subcategories.length > 0 && (
                          <View
                            style={[
                              styles.subList,
                              {
                                backgroundColor: colors.surface,
                                borderTopColor: colors.border,
                              },
                            ]}
                          >
                            {item.subcategories.map((sub) => (
                              <View key={sub.subcategory} style={styles.subItem}>
                                <View style={styles.subTop}>
                                  <Text
                                    style={[styles.subName, { color: colors.text }]}
                                  >
                                    • {sub.subcategory} ({sub.count})
                                  </Text>
                                  <Text
                                    style={[styles.subAmount, { color: colors.text }]}
                                  >
                                    {formatCurrency(sub.total)} ({sub.percentage.toFixed(0)}%)
                                  </Text>
                                </View>
                                <ProgressBar
                                  percent={sub.percentage}
                                  color={colors.primaryText}
                                  height={3}
                                />
                              </View>
                            ))}
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              )}
            </View>

            {/* 6-Month Trend */}
            {trend.length > 0 && <MonthlyBarChart data={trend} />}
          </View>
        )}
      </ScrollView>

      <FAB
        onPress={() => router.push('/expense/new')}
        accessibilityLabel="Add expense"
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    padding: 16,
    paddingBottom: 96,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  greeting: {
    fontSize: 12,
    fontWeight: '600',
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
  },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthRow: {
    marginBottom: 16,
  },
  sections: {
    gap: 16,
  },
  heroCard: {
    borderRadius: 22,
    padding: 20,
  },
  heroLabel: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13,
    fontWeight: '600',
  },
  heroAmount: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '800',
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  heroMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  heroPill: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  heroPillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
  kpiGrid: {
    gap: 10,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
  },
  kpiCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    gap: 6,
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  kpiValue: {
    fontSize: 15,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  cardSub: {
    fontSize: 12,
    marginTop: 2,
  },
  countBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  countText: {
    fontSize: 12,
    fontWeight: '700',
  },
  catList: {
    gap: 10,
  },
  catItem: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
  },
  catLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  txnCount: {
    fontSize: 11,
    fontWeight: '600',
  },
  catRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  catTotal: {
    fontSize: 14,
    fontWeight: '700',
  },
  catPct: {
    fontSize: 11,
  },
  subList: {
    padding: 12,
    borderTopWidth: 1,
    gap: 10,
  },
  subItem: {
    gap: 4,
  },
  subTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  subName: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  subAmount: {
    fontSize: 12,
    fontWeight: '600',
  },
});
