import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getCategoryColors } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { useCategories } from '../context/CategoryContext';

interface CategoryBadgeProps {
  category: string;
  subcategory?: string | null;
}

export function CategoryBadge({ category, subcategory }: CategoryBadgeProps) {
  const { isDark } = useTheme();
  const { getCategoryMeta } = useCategories();
  const palette = getCategoryColors(category, isDark);
  const meta = getCategoryMeta(category);

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <Text style={styles.icon}>{meta.icon}</Text>
      <Text style={[styles.label, { color: palette.text }]}>{meta.label}</Text>
      {subcategory ? (
        <Text style={[styles.sub, { color: palette.text }]}>• {subcategory}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  icon: {
    fontSize: 11,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  sub: {
    fontSize: 10,
    opacity: 0.85,
  },
});
