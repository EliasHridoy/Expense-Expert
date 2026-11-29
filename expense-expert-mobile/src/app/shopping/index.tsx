import React, { useEffect, useMemo, useState } from 'react';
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
  AmountText,
  CategoryBadge,
  ConfirmModal,
  EmptyState,
  FAB,
  LoadingView,
  ProgressBar,
  ScreenContainer,
  SegmentedControl,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../theme/ThemeContext';
import { ShoppingList, ShoppingListStatus } from '../../models/shopping-list.model';
import {
  deleteShoppingList,
  subscribeShoppingLists,
} from '../../services/shoppingListService';
import { formatRelativeDate } from '../../utils/dateUtils';

type ShopTab = 'all' | 'planned' | 'completed';

export default function ShoppingListsScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const { formatCurrency } = useSettings();
  const { showToast } = useToast();
  const router = useRouter();

  const [lists, setLists] = useState<ShoppingList[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ShopTab>('all');
  const [deleteTarget, setDeleteTarget] = useState<ShoppingList | null>(null);

  useEffect(() => {
    if (!user) return;
    return subscribeShoppingLists(
      user.uid,
      (data) => {
        setLists(data);
        setIsLoading(false);
      },
      () => {
        showToast('Failed to load shopping lists', 'error');
        setIsLoading(false);
      }
    );
  }, [user, showToast]);

  const counts = useMemo(
    () => ({
      all: lists.length,
      planned: lists.filter((l) => l.status === ShoppingListStatus.Planned).length,
      completed: lists.filter((l) => l.status === ShoppingListStatus.Completed).length,
    }),
    [lists]
  );

  const filtered = useMemo(() => {
    if (activeTab === 'planned') {
      return lists.filter((l) => l.status === ShoppingListStatus.Planned);
    }
    if (activeTab === 'completed') {
      return lists.filter((l) => l.status === ShoppingListStatus.Completed);
    }
    return lists;
  }, [lists, activeTab]);

  const confirmDelete = async () => {
    if (!user || !deleteTarget) return;
    try {
      await deleteShoppingList(user.uid, deleteTarget.id, deleteTarget.expenseId);
      showToast('Shopping list deleted', 'success');
    } catch {
      showToast('Failed to delete shopping list', 'error');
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
          🛒 Shopping Lists
        </Text>
        <View style={{ width: 38 }} />
      </View>

      <View style={styles.tabWrap}>
        <SegmentedControl<ShopTab>
          options={[
            { value: 'all', label: `All (${counts.all})` },
            { value: 'planned', label: `Planned (${counts.planned})` },
            { value: 'completed', label: `Done (${counts.completed})` },
          ]}
          value={activeTab}
          onChange={setActiveTab}
        />
      </View>

      {isLoading ? (
        <LoadingView />
      ) : filtered.length === 0 ? (
        <View style={styles.pad}>
          <EmptyState
            icon="🛒"
            message="No shopping lists here yet."
            actionLabel="+ Create Shopping List"
            onAction={() => router.push('/shopping/new')}
          />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const isDone = item.status === ShoppingListStatus.Completed;
            const checkedCount = item.items.filter((i) => i.checked).length;
            const pct =
              item.items.length > 0 ? (checkedCount / item.items.length) * 100 : 0;

            return (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => router.push(`/shopping/${item.id}`)}
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.cardTop}>
                  <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <View
                    style={[
                      styles.statusPill,
                      {
                        backgroundColor: isDone
                          ? colors.successLight
                          : colors.warningLight,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        { color: isDone ? colors.success : colors.warning },
                      ]}
                    >
                      {isDone ? 'In Expenses' : 'Planned'}
                    </Text>
                  </View>
                </View>

                <View style={styles.metaRow}>
                  <CategoryBadge category={item.category} subcategory={item.subcategory} />
                  <Text style={[styles.dateText, { color: colors.textMuted }]}>
                    {formatRelativeDate(item.date)}
                  </Text>
                </View>

                <View style={styles.progressWrap}>
                  <View style={styles.progressHeader}>
                    <Text style={[styles.itemCountText, { color: colors.textMuted }]}>
                      {checkedCount}/{item.items.length} collected
                    </Text>
                  </View>
                  <ProgressBar
                    percent={pct}
                    color={isDone ? colors.success : colors.primary}
                    height={5}
                  />
                </View>

                {item.items.slice(0, 3).map((it) => (
                  <View key={it.id} style={styles.previewRow}>
                    <Text
                      style={[
                        styles.previewName,
                        {
                          color: it.checked ? colors.textMuted : colors.textSecondary,
                          textDecorationLine: it.checked ? 'line-through' : 'none',
                        },
                      ]}
                      numberOfLines={1}
                    >
                      • {it.name} {it.quantity ? `(${it.quantity})` : ''}
                    </Text>
                    {it.price > 0 && (
                      <Text style={[styles.previewPrice, { color: colors.text }]}>
                        {formatCurrency(it.price, 2)}
                      </Text>
                    )}
                  </View>
                ))}

                <View style={[styles.cardFooter, { borderTopColor: colors.borderSubtle }]}>
                  <AmountText
                    amount={item.totalAmount}
                    type="expense"
                    decimals={2}
                    style={{ fontSize: 16 }}
                  />
                  <TouchableOpacity
                    onPress={() => setDeleteTarget(item)}
                    hitSlop={8}
                  >
                    <Ionicons name="trash-outline" size={18} color={colors.danger} />
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}

      <FAB
        onPress={() => router.push('/shopping/new')}
        accessibilityLabel="New shopping list"
      />

      <ConfirmModal
        visible={deleteTarget !== null}
        title="Delete Shopping List"
        message={
          deleteTarget?.expenseId
            ? `Delete "${deleteTarget.name}"? Its linked expense will also be deleted.`
            : `Delete "${deleteTarget?.name}"?`
        }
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
  tabWrap: {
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
    gap: 10,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    flex: 1,
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dateText: {
    fontSize: 12,
  },
  progressWrap: {
    gap: 4,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  itemCountText: {
    fontSize: 11,
    fontWeight: '600',
  },
  previewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  previewName: {
    fontSize: 12,
    flex: 1,
  },
  previewPrice: {
    fontSize: 12,
    fontWeight: '600',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
  },
});
