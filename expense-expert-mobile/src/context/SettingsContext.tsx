import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { formatAmount } from '../utils/formatters';

export type CurrencyOption = '' | '৳' | '$' | '€' | '£' | '₹';

export const CURRENCY_OPTIONS: Array<{ value: CurrencyOption; label: string }> = [
  { value: '', label: 'None' },
  { value: '৳', label: '৳ BDT' },
  { value: '$', label: '$ USD' },
  { value: '€', label: '€ EUR' },
  { value: '£', label: '£ GBP' },
  { value: '₹', label: '₹ INR' },
];

const CURRENCY_STORAGE_KEY = 'expense-expert-currency';

interface SettingsContextValue {
  currencySymbol: CurrencyOption;
  setCurrencySymbol: (symbol: CurrencyOption) => void;
  formatCurrency: (amount: number, decimals?: number) => string;
}

const SettingsContext = createContext<SettingsContextValue | undefined>(undefined);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [currencySymbol, setCurrencyState] = useState<CurrencyOption>('');

  useEffect(() => {
    AsyncStorage.getItem(CURRENCY_STORAGE_KEY)
      .then((saved) => {
        if (saved !== null && ['', '৳', '$', '€', '£', '₹'].includes(saved)) {
          setCurrencyState(saved as CurrencyOption);
        }
      })
      .catch(() => {});
  }, []);

  const setCurrencySymbol = (symbol: CurrencyOption) => {
    setCurrencyState(symbol);
    AsyncStorage.setItem(CURRENCY_STORAGE_KEY, symbol).catch(() => {});
  };

  const formatCurrency = (amount: number, decimals = 0) =>
    formatAmount(amount, currencySymbol, decimals);

  const value = useMemo(
    () => ({ currencySymbol, setCurrencySymbol, formatCurrency }),
    [currencySymbol]
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return ctx;
}
