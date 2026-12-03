import React, { useEffect, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  CategoryBadge,
  ConfirmModal,
  EmptyState,
  FAB,
  LoadingView,
  MonthPicker,
  ProgressBar,
  ScreenContainer,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../theme/ThemeContext';
import {
  DraftApplication,
  DraftApplicationStatus,
  ExpenseDraft,
} from '../../models/expense-draft.model';
import {
  applyDraftToMonth,
  deleteDraft,
  subscribeActiveDrafts,
  subscribeApplicationsForMonth,
} from '../../services/expenseDraftService';
import { formatMonthLabel, getCurrentMonth } from '../../utils/dateUtils';
import { successNotification } from '../../utils/haptics';

export default function DraftsListScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const { formatCurrency } = useSettings();
  const { showToast } = useToast();
  const router = useRouter();

  const [currentMonth, setCurrentMonth] = useState(getCurrentMonth());
  const [drafts, setDrafts] = useState<ExpenseDraft[]>([]);
  const [applications, setApplications] = useState<DraftApplication[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<ExpenseDraft | null>(null);

  useEffect(() => {
    if (!user) return;
    return subscribeActiveDrafts(user.uid, (list) => {
      setDrafts(list);
      setIsLoading(false);
    });
  }, [user]);

  useEffect(() => {
    if (!user) return;
    return subscribeApplicationsForMonth(user.uid, currentMonth, setApplications);
  }, [user, currentMonth]);

  const getAppForDraft = (draftId: string) =>
    applications.find((a) => a.draftId === draftId);

  const handleApply = async (draft: ExpenseDraft) => {
    if (!user) return;
    try {
      await applyDraftToMonth(user.uid, draft, currentMonth);
      successNotification();
      showToast(
        `"${draft.title}" applied to ${formatMonthLabel(currentMonth, true)}`,
        'success'
      );
    } catch {
      showToast('Failed to apply draft', 'error');
    }
  };

  const confirmDelete = async () => {
    if (!user || !deleteTarget) return;
    try {
      await deleteDraft(user.uid, deleteTarget.id);
      showToast('Draft deleted', 'success');
    } catch {
      showToast('Failed to delete draft', 'error');
    } finally {
      setDeleteTarget(null);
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
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          📋 Expense Drafts
        </Text>
        <View style={{ width: 38 }} />
      </View>

      <View style={styles.monthRow}>
        <MonthPicker currentMonth={currentMonth} onMonthChange={setCurrentMonth} />
      </View>

      {isLoading ? (
        <LoadingView />
      ) : drafts.length === 0 ? (
        <View style={styles.pad}>
          <EmptyState
            icon="📋"
            message="No expense drafts yet. Create reusable templates for recurring bills."
            actionLabel="Create your first draft"
            onAction={() => router.push('/drafts/new')}
          />
        </View>
      ) : (
        <FlatList
          data={drafts}
          keyExtractor={(d) => d.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item: draft }) => {
            const app = getAppForDraft(draft.id);
            const pct =
              app && app.targetAmount > 0
                ? Math.min((app.paidAmount / app.targetAmount) * 100, 100)
                : 0;
            const barColor =
              app?.status === DraftApplicationStatus.Completed
                ? colors.success
                : app?.status === DraftApplicationStatus.Partial
                ? colors.warning
                : colors.textMuted;

            return (
              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.cardTop}>
                  <View style={{ flex: 1, gap: 6 }}>
                    <Text style={[styles.cardTitle, { color: colors.text }]}>
                      {draft.title}
                    </Text>
                    <View style={styles.badges}>
                      <CategoryBadge
                        category={draft.category}
                        subcategory={draft.subcategory}
                      />
                      {draft.isLoan && (
                        <View
                          style={[styles.pill, { backgroundColor: colors.warningLight }]}
                        >
                          <Text style={[styles.pillText, { color: colors.warning }]}>
                            Loan
                          </Text>
                        </View>
                      )}
                    </View>
                    <Text style={[styles.targetMeta, { color: colors.textMuted }]}>
                      Target: {formatCurrency(draft.targetAmount)} •{' '}
                      {draft.installmentCount} installment(s)
                    </Text>
                  </View>

                  <View style={styles.iconActions}>
                    <TouchableOpacity
                      accessibilityLabel={`Edit ${draft.title}`}
                      onPress={() => router.push(`/drafts/${draft.id}/edit`)}
                      style={styles.iconBtn}
                    >
                      <Ionicons
                        name="create-outline"
                        size={18}
                        color={colors.textSecondary}
                      />
                    </TouchableOpacity>
                    <TouchableOpacity
                      accessibilityLabel={`Delete ${draft.title}`}
                      onPress={() => setDeleteTarget(draft)}
                      style={styles.iconBtn}
                    >
                      <Ionicons name="trash-outline" size={18} color={colors.danger} />
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={[styles.cardFooter, { borderTopColor: colors.borderSubtle }]}>
                  {app ? (
                    <View style={{ gap: 8 }}>
                      <View style={styles.trackerHeader}>
                        <Text style={[styles.trackerText, { color: colors.textSecondary }]}>
                          {app.installmentsPaid}/{app.totalInstallments} installments
                        </Text>
                        <Text style={[styles.trackerText, { color: colors.text }]}>
                          {formatCurrency(app.paidAmount)} /{' '}
                          {formatCurrency(app.targetAmount)}
                        </Text>
                      </View>
                      <ProgressBar percent={pct} color={barColor} height={6} />
                      {app.status !== DraftApplicationStatus.Completed && (
                        <TouchableOpacity
                          onPress={() => router.push(`/drafts/${app.id}`)}
                          style={[
                            styles.actionBtn,
                            { backgroundColor: colors.primaryLight },
                          ]}
                        >
                          <Text
                            style={[styles.actionBtnText, { color: colors.primaryText }]}
                          >
                            Record Payment
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  ) : (
                    <TouchableOpacity
                      onPress={() => handleApply(draft)}
                      style={[
                        styles.actionBtn,
                        { backgroundColor: colors.primaryLight },
                      ]}
                    >
                      <Text
                        style={[styles.actionBtnText, { color: colors.primaryText }]}
                      >
                        Apply to {formatMonthLabel(currentMonth, true)}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          }}
        />
      )}

      <FAB
        onPress={() => router.push('/drafts/new')}
        accessibilityLabel="New draft"
      />

      <ConfirmModal
        visible={deleteTarget !== null}
        title="Delete Draft"
        message={`Are you sure you want to delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete"
        destructive
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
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
  monthRow: {
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  pad: {
    padding: 16,
  },
  listContent: {
    padding: 16,
    paddingBottom: 96,
    gap: 12,
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  pill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  pillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  targetMeta: {
    fontSize: 12,
  },
  iconActions: {
    flexDirection: 'row',
    gap: 4,
  },
  iconBtn: {
    padding: 6,
  },
  cardFooter: {
    paddingTop: 12,
    borderTopWidth: 1,
  },
  trackerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  trackerText: {
    fontSize: 12,
    fontWeight: '600',
  },
  actionBtn: {
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 4,
  },
  actionBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
