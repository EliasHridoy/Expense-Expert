import React, { createContext, useContext, useEffect, useState, useMemo, useCallback } from 'react';
import {
  CategoryItem,
  DEFAULT_SUBCATEGORIES,
  addCategory as addCatService,
  deleteCategory as deleteCatService,
  getBuiltInCategories,
  loadSubcategories,
  persistCustomSubcategory,
  subscribeCategories,
} from '../services/categoryService';
import { useAuth } from './AuthContext';

interface CategoryContextValue {
  allCategories: CategoryItem[];
  allSubcategories: string[];
  addCategory: (name: string, icon: string) => Promise<string>;
  deleteCategory: (id: string) => Promise<void>;
  registerSubcategory: (name: string) => Promise<void>;
  getCategoryMeta: (value: string) => { label: string; icon: string };
}

const CategoryContext = createContext<CategoryContextValue | undefined>(undefined);

export function CategoryProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [allCategories, setAllCategories] = useState<CategoryItem[]>(getBuiltInCategories);
  const [allSubcategories, setAllSubcategories] = useState<string[]>(DEFAULT_SUBCATEGORIES);

  useEffect(() => {
    if (!user) {
      setAllCategories(getBuiltInCategories());
      setAllSubcategories(DEFAULT_SUBCATEGORIES);
      return;
    }

    const unsub = subscribeCategories(user.uid, setAllCategories);
    loadSubcategories(user.uid).then(setAllSubcategories);

    return unsub;
  }, [user]);

  const addCategory = useCallback(
    async (name: string, icon: string) => {
      if (!user) throw new Error('Not authenticated');
      return addCatService(user.uid, name, icon);
    },
    [user]
  );

  const deleteCategory = useCallback(
    async (id: string) => {
      if (!user) return;
      await deleteCatService(user.uid, id);
    },
    [user]
  );

  const registerSubcategory = useCallback(
    async (name: string) => {
      if (!user || !name?.trim()) return;
      const updated = await persistCustomSubcategory(user.uid, allSubcategories, name);
      setAllSubcategories(updated);
    },
    [user, allSubcategories]
  );

  const getCategoryMeta = useCallback(
    (value: string) => {
      const found = allCategories.find((c) => c.value === value);
      if (found) return { label: found.label, icon: found.icon };
      return { label: value, icon: '📁' };
    },
    [allCategories]
  );

  const value = useMemo(
    () => ({
      allCategories,
      allSubcategories,
      addCategory,
      deleteCategory,
      registerSubcategory,
      getCategoryMeta,
    }),
    [allCategories, allSubcategories, addCategory, deleteCategory, registerSubcategory, getCategoryMeta]
  );

  return <CategoryContext.Provider value={value}>{children}</CategoryContext.Provider>;
}

export function useCategories(): CategoryContextValue {
  const ctx = useContext(CategoryContext);
  if (!ctx) {
    throw new Error('useCategories must be used within a CategoryProvider');
  }
  return ctx;
}
