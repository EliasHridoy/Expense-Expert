import AsyncStorage from '@react-native-async-storage/async-storage';
import { orderBy } from 'firebase/firestore';
import { EXPENSE_CATEGORIES } from '../models/expense.model';
import { CategoryUse, countCategoryUsage } from '../utils/categoryUsage';
import {
  addDocument,
  deleteDocument,
  subscribeCollection,
  userPath,
} from './firestoreService';

export interface CategoryItem {
  value: string;
  label: string;
  icon: string;
  isCustom: boolean;
  id?: string;
}

interface CustomCategory {
  id: string;
  name: string;
  icon?: string;
  createdAt: Date;
}

export const CATEGORY_ICONS = [
  '🍔', '🚌', '💡', '💊', '🛍️', '🎮', '✈️', '🎁', '📚', '🏠',
  '📁', '💰', '🎵', '🏋️', '🐾', '☕', '🍕', '👶', '💻', '📱',
  '🎨', '⚽', '💼', '🔧', '🌐', '📦', '🎓', '🏖️', '🚗', '💳',
];

export const BUILTIN_ICONS: Record<string, string> = {
  food: '🍔',
  transport: '🚌',
  entertainment: '🎮',
  utilities: '💡',
  savings: '💰',
  loan_repayment: '💸',
  other: '📁',
};

export const DEFAULT_SUBCATEGORIES: string[] = [
  'Groceries',
  'Food',
  'Dining Out',
  'Snacks & Beverages',
  'Fuel & Gas',
  'Public Transit',
  'Taxi / Rideshare',
  'Vehicle Maintenance',
  'Rent',
  'Electricity',
  'Water',
  'Internet & Phone',
  'Streaming & Entertainment',
  'Cleaning & Laundry',
  'Personal Care & Toiletries',
  'Clothing & Apparel',
  'Healthcare & Medicine',
  'Home Maintenance',
  'Office & Education',
  'Gifts & Donations',
];

export function getBuiltInCategories(): CategoryItem[] {
  return EXPENSE_CATEGORIES.map((c) => ({
    ...c,
    icon: BUILTIN_ICONS[c.value] || '📁',
    isCustom: false,
  }));
}

export function subscribeCategories(
  uid: string,
  onData: (categories: CategoryItem[]) => void
): () => void {
  const path = userPath(uid, 'categories');
  return subscribeCollection<CustomCategory>(path, [orderBy('name', 'asc')], (customs) => {
    const builtIn = getBuiltInCategories();
    const custom: CategoryItem[] = customs.map((c) => ({
      value: c.name.toLowerCase().replace(/\s+/g, '-'),
      label: c.name,
      icon: c.icon || '📁',
      isCustom: true,
      id: c.id,
    }));
    onData([...builtIn, ...custom]);
  });
}

/** How many expenses use each category, kept up to date as expenses change. */
export function subscribeCategoryUsage(
  uid: string,
  onData: (usage: Map<string, number>) => void
): () => void {
  return subscribeCollection<CategoryUse>(userPath(uid, 'expenses'), [], (expenses) =>
    onData(countCategoryUsage(expenses))
  );
}

export async function addCategory(uid: string, name: string, icon: string): Promise<string> {
  return addDocument(userPath(uid, 'categories'), { name, icon });
}

export async function deleteCategory(uid: string, id: string): Promise<void> {
  if (!id) return;
  await deleteDocument(`${userPath(uid, 'categories')}/${id}`);
}

export async function loadSubcategories(uid: string): Promise<string[]> {
  try {
    const stored = await AsyncStorage.getItem(`ee_subcats_${uid}`);
    if (stored) {
      const parsed = JSON.parse(stored) as string[];
      return Array.from(new Set([...DEFAULT_SUBCATEGORIES, ...parsed]));
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_SUBCATEGORIES;
}

export async function persistCustomSubcategory(
  uid: string,
  currentList: string[],
  name: string
): Promise<string[]> {
  const trimmed = name?.trim();
  if (!trimmed) return currentList;
  const exists = currentList.some((s) => s.toLowerCase() === trimmed.toLowerCase());
  const updated = exists ? currentList : [...currentList, trimmed];

  try {
    const customOnly = updated.filter((s) => !DEFAULT_SUBCATEGORIES.includes(s));
    await AsyncStorage.setItem(`ee_subcats_${uid}`, JSON.stringify(customOnly));
  } catch {
    // ignore storage errors
  }
  return updated;
}
