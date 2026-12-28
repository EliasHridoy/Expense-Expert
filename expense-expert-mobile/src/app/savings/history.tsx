import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  AmountText,
  EmptyState,
  LoadingView,
  ScreenContainer,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import { useSelectedMonth } from '../../context/MonthContext';
import { useTheme } from '../../theme/ThemeContext';
import { SavingEntry, SavingGoal } from '../../models/saving.model';
import { subscribeAllGoals, subscribeAllSavingEntries } from '../../services/savingService';
import { goalsAsOf, savingSummaryAsOf } from '../../utils/asOf';
import { formatMonthLabel, getCurrentMonth } from '../../utils/dateUtils';

export default function SavingHistoryScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();

  const { selectedMonth } = useSelectedMonth();
  const [goals, setGoals] = useState<SavingGoal[] | null>(null);
  const [entries, setEntries] = useState<SavingEntry[] | null>(null);

  useEffect(() => {
    if (!user) return;
    const u1 = subscribeAllGoals(user.uid, setGoals);
    const u2 = subscribeAllSavingEntries(user.uid, setEntries);
    return () => {
      u1();
      u2();
    };
  }, [user]);

  const isLoading = !goals || !entries;
  const summaries = useMemo(
    () =>
      savingSummaryAsOf(
        goalsAsOf(goals ?? [], entries ?? [], selectedMonth, getCurrentMonth()),
        selectedMonth
      ),
    [goals, entries, selectedMonth]
  );

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          Saving History · {formatMonthLabel(selectedMonth, true)}
        </Text>
        <View style={{ width: 38 }} />
      </View>

      {isLoading ? (
        <LoadingView />
      ) : summaries.length === 0 ? (
        <View style={styles.pad}>
          <EmptyState icon="🏦" message="No savings history yet." />
        </View>
      ) : (
        <FlatList
          data={summaries}
          keyExtractor={(item) => item.purpose}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <View
              style={[
                styles.row,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View>
                <Text style={[styles.purpose, { color: colors.text }]}>
                  {item.purpose}
                </Text>
                <Text style={[styles.months, { color: colors.textMuted }]}>
                  {item.months} {item.months === 1 ? 'month' : 'months'} active
                </Text>
              </View>
              <AmountText
                amount={item.totalSaved}
                type="income"
                showPrefix={false}
                style={{ fontSize: 17 }}
              />
            </View>
          )}
        />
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
  pad: { padding: 16 },
  listContent: {
    padding: 16,
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
  },
  purpose: {
    fontSize: 16,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  months: {
    fontSize: 12,
    marginTop: 2,
  },
});
