import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Person } from '../models/person.model';
import { useTheme } from '../theme/ThemeContext';
import { selectionTap } from '../utils/haptics';

interface PersonPickerProps {
  persons: Person[];
  selectedId: string | null;
  onSelect: (personId: string) => void;
  onAddPerson: (name: string) => Promise<void>;
  label?: string;
}

export function PersonPicker({
  persons,
  selectedId,
  onSelect,
  onAddPerson,
  label = 'Person',
}: PersonPickerProps) {
  const { colors } = useTheme();
  const [newName, setNewName] = useState('');
  const [adding, setAdding] = useState(false);

  const handleAdd = async () => {
    const trimmed = newName.trim();
    if (!trimmed || adding) return;
    setAdding(true);
    try {
      await onAddPerson(trimmed);
      setNewName('');
    } finally {
      setAdding(false);
    }
  };

  return (
    <View>
      <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
      {persons.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
          keyboardShouldPersistTaps="handled"
        >
          {persons.map((p) => {
            const active = selectedId === p.id;
            return (
              <TouchableOpacity
                key={p.id}
                onPress={() => {
                  selectionTap();
                  onSelect(p.id);
                }}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.primaryLight : colors.surfaceSecondary,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: active ? colors.primaryText : colors.text },
                  ]}
                >
                  {p.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      ) : (
        <Text style={[styles.emptyHint, { color: colors.textMuted }]}>
          No people saved yet. Add someone below.
        </Text>
      )}

      <View style={styles.addRow}>
        <TextInput
          value={newName}
          onChangeText={setNewName}
          placeholder="Add new person..."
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
          disabled={!newName.trim() || adding}
          style={[
            styles.addBtn,
            {
              backgroundColor: colors.primary,
              opacity: !newName.trim() || adding ? 0.5 : 1,
            },
          ]}
        >
          <Text style={styles.addBtnText}>{adding ? '...' : 'Add'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
  },
  chipsRow: {
    gap: 8,
    paddingBottom: 10,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  emptyHint: {
    fontSize: 12,
    marginBottom: 8,
  },
  addRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  addBtn: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
