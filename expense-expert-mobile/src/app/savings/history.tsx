import React, { useEffect, useState } from 'react';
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
import { useTheme } from '../../theme/ThemeContext';
import { SavingSummary } from '../../models/saving.model';
import { subscribeSavingSummaryByPurpose } from '../../services/savingService';

export default function SavingHistoryScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();

  const [summaries, setSummaries] = useState<SavingSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    return subscribeSavingSummaryByPurpose(user.uid, (data) => {
      setSummaries(data);
      setIsLoading(false);
    });
  }, [user]);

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
          Saving History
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
