import React, { createContext, useContext, useMemo, useState } from 'react';
import { getCurrentMonth } from '../utils/dateUtils';

interface MonthContextValue {
  selectedMonth: string; // "YYYY-MM"
  setSelectedMonth: (month: string) => void;
}

const MonthContext = createContext<MonthContextValue | undefined>(undefined);

/** The one month shared by Dashboard, Expenses, Loans and Savings. */
export function MonthProvider({ children }: { children: React.ReactNode }) {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth());
  const value = useMemo(() => ({ selectedMonth, setSelectedMonth }), [selectedMonth]);
  return <MonthContext.Provider value={value}>{children}</MonthContext.Provider>;
}

export function useSelectedMonth(): MonthContextValue {
  const ctx = useContext(MonthContext);
  if (!ctx) {
    throw new Error('useSelectedMonth must be used within a MonthProvider');
  }
  return ctx;
}
