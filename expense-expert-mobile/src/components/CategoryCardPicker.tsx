import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { useCategories } from '../context/CategoryContext';
import { useToast } from '../context/ToastContext';
import { CATEGORY_ICONS, CategoryItem } from '../services/categoryService';
import { selectionTap } from '../utils/haptics';
import { BottomSheetModal } from './BottomSheetModal';
import { ConfirmModal } from './ConfirmModal';

interface CategoryCardPickerProps {
  selectedValue: string;
  onSelect: (value: string) => void;
}

export function CategoryCardPicker({ selectedValue, onSelect }: CategoryCardPickerProps) {
  const { colors } = useTheme();
  const { allCategories, addCategory, deleteCategory } = useCategories();
  const { showToast } = useToast();

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState('🍔');
  const [isAdding, setIsAdding] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; value: string; label: string } | null>(null);

  type PickerItem =
    | { kind: 'category'; category: CategoryItem }
    | { kind: 'add' };

  const items: PickerItem[] = [
    ...allCategories.map((category) => ({ kind: 'category' as const, category })),
    { kind: 'add' },
  ];

  // Pair items into 2-row columns for horizontal scrolling.
  const columns: PickerItem[][] = [];
  for (let i = 0; i < items.length; i += 2) {
    columns.push(items.slice(i, i + 2));
  }

  const handleAdd = async () => {
    const trimmed = newName.trim();
    if (!trimmed) return;

    const exists = allCategories.some(
      (c) => c.label.toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      showToast('Category already exists', 'error');
      return;
    }

    setIsAdding(true);
    try {
      await addCategory(trimmed, newIcon || '📁');
      const value = trimmed.toLowerCase().replace(/\s+/g, '-');
      onSelect(value);
      showToast(`Category "${trimmed}" added`, 'success');
      setNewName('');
      setAddModalOpen(false);
    } catch {
      showToast('Failed to add category', 'error');
    } finally {
      setIsAdding(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteCategory(deleteTarget.id);
      if (selectedValue === deleteTarget.value) {
        onSelect('other');
      }
      showToast('Category deleted', 'success');
    } catch {
      showToast('Failed to delete category', 'error');
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {columns.map((col, colIndex) => (
          <View key={colIndex} style={styles.column}>
            {col.map((item) => {
              if (item.kind === 'add') {
                return (
                  <TouchableOpacity
                    key="add-new"
                    activeOpacity={0.8}
                    onPress={() => setAddModalOpen(true)}
                    style={[
                      styles.card,
                      styles.addCard,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <Ionicons name="add" size={22} color={colors.primary} />
                    <Text style={[styles.cardLabel, { color: colors.primary }]}>Add New</Text>
                  </TouchableOpacity>
                );
              }

              const cat = item.category;
              const isSelected = selectedValue === cat.value;
              return (
                <TouchableOpacity
                  key={cat.value}
                  activeOpacity={0.8}
                  onPress={() => {
                    selectionTap();
                    onSelect(cat.value);
                  }}
                  style={[
                    styles.card,
                    {
                      backgroundColor: isSelected ? colors.primaryLight : colors.surface,
                      borderColor: isSelected ? colors.primary : colors.border,
                    },
                  ]}
                >
                  {isSelected && cat.isCustom && cat.id && (
                    <TouchableOpacity
                      onPress={() =>
                        setDeleteTarget({ id: cat.id!, value: cat.value, label: cat.label })
                      }
                      style={[styles.deleteBadge, { backgroundColor: colors.danger }]}
                      hitSlop={6}
                    >
                      <Ionicons name="close" size={11} color="#FFFFFF" />
                    </TouchableOpacity>
                  )}
                  <Text style={styles.cardIcon}>{cat.icon}</Text>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.cardLabel,
                      { color: isSelected ? colors.primaryText : colors.textSecondary },
                    ]}
                  >
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        ))}
      </ScrollView>

      <BottomSheetModal
        visible={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="New Category"
      >
        <Text style={[styles.modalLabel, { color: colors.textSecondary }]}>Pick an icon</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.iconRow}
        >
          {CATEGORY_ICONS.map((icon) => {
            const active = newIcon === icon;
            return (
              <TouchableOpacity
                key={icon}
                onPress={() => setNewIcon(icon)}
                style={[
                  styles.iconPick,
                  {
                    backgroundColor: active ? colors.primaryLight : colors.surfaceSecondary,
                    borderColor: active ? colors.primary : 'transparent',
                  },
                ]}
              >
                <Text style={{ fontSize: 22 }}>{icon}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <Text style={[styles.modalLabel, { color: colors.textSecondary, marginTop: 14 }]}>
          Category Name
        </Text>
        <TextInput
          value={newName}
          onChangeText={setNewName}
          placeholder="e.g. Subscriptions, Gym"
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

        <TouchableOpacity
          onPress={handleAdd}
          disabled={!newName.trim() || isAdding}
          style={[
            styles.saveBtn,
            {
              backgroundColor: colors.primary,
              opacity: !newName.trim() || isAdding ? 0.5 : 1,
            },
          ]}
        >
          <Text style={styles.saveBtnText}>{isAdding ? 'Adding...' : 'Save Category'}</Text>
        </TouchableOpacity>
      </BottomSheetModal>

      <ConfirmModal
        visible={deleteTarget !== null}
        title="Delete Category"
        message={`Delete custom category "${deleteTarget?.label}"?`}
        confirmLabel="Delete"
        destructive
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 8,
    paddingRight: 8,
    paddingBottom: 2,
  },
  column: {
    flexDirection: 'column',
    gap: 10,
  },
  card: {
    width: 100,
    height: 74,
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    position: 'relative',
  },
  addCard: {
    borderStyle: 'dashed',
  },
  deleteBadge: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  cardIcon: {
    fontSize: 24,
  },
  cardLabel: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  modalLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  iconRow: {
    gap: 8,
    paddingVertical: 4,
  },
  iconPick: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  saveBtn: {
    marginTop: 18,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
