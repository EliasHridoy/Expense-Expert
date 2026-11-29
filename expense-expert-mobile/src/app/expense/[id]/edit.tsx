import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { ExpenseFormScreen } from '../../../components/expenses/ExpenseFormScreen';

export default function EditExpenseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ExpenseFormScreen expenseId={id} />;
}
