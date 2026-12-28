import { orderBy, where } from 'firebase/firestore';
import { CreateExpenseDto, Expense, UpdateExpenseDto } from '../models/expense.model';
import { formatMonth } from '../utils/dateUtils';
import {
  addDocument,
  deleteDocument,
  subscribeCollection,
  subscribeDocument,
  updateDocument,
  userPath,
} from './firestoreService';
import { addIncomeEntry } from './profileService';

export function subscribeExpensesByMonth(
  uid: string,
  month: string,
  onData: (expenses: Expense[]) => void,
  onError?: (err: Error) => void
): () => void {
  return subscribeCollection<Expense>(
    userPath(uid, 'expenses'),
    [where('month', '==', month), orderBy('date', 'desc')],
    (data) => onData(data.filter((e) => !e.isPreviousLoan)),
    onError
  );
}

export function subscribeExpenseById(
  uid: string,
  id: string,
  onData: (expense: Expense | null) => void
): () => void {
  return subscribeDocument<Expense>(`${userPath(uid, 'expenses')}/${id}`, onData);
}

export async function addExpense(uid: string, dto: CreateExpenseDto): Promise<string> {
  const month = formatMonth(dto.date);
  return addDocument(userPath(uid, 'expenses'), {
    ...dto,
    month,
    isPreviousLoan: dto.isPreviousLoan ?? false,
    loanCleared: false,
    loanRepaid: 0,
    loanTakenId: dto.loanTakenId ?? null,
    draftId: dto.draftId ?? null,
    installmentIndex: dto.installmentIndex ?? null,
    shoppingListId: dto.shoppingListId ?? null,
    shoppingListName: dto.shoppingListName ?? null,
    subcategory: dto.subcategory ?? null,
  });
}

export async function updateExpense(
  uid: string,
  id: string,
  dto: UpdateExpenseDto
): Promise<void> {
  const data: Record<string, unknown> = { ...dto };
  if (dto.date) {
    data.month = formatMonth(dto.date);
  }
  await updateDocument(`${userPath(uid, 'expenses')}/${id}`, data);
}

export async function deleteExpense(
  uid: string,
  id: string,
  shoppingListId?: string | null
): Promise<void> {
  if (shoppingListId) {
    await deleteDocument(`${userPath(uid, 'shopping_lists')}/${shoppingListId}`);
  }
  await deleteDocument(`${userPath(uid, 'expenses')}/${id}`);
}

export function subscribeAllLoansGiven(
  uid: string,
  onData: (loans: Expense[]) => void
): () => void {
  return subscribeCollection<Expense>(
    userPath(uid, 'expenses'),
    [where('isLoan', '==', true)],
    onData
  );
}

export function subscribeOutstandingLoansGiven(
  uid: string,
  onData: (loans: Expense[]) => void
): () => void {
  return subscribeCollection<Expense>(
    userPath(uid, 'expenses'),
    [where('isLoan', '==', true), where('loanCleared', '==', false)],
    onData
  );
}

export async function clearLoanGiven(uid: string, expenseId: string): Promise<void> {
  await updateDocument(`${userPath(uid, 'expenses')}/${expenseId}`, {
    loanCleared: true,
  });
}

export async function recordLoanGivenRepayment(
  uid: string,
  expense: Expense,
  repaymentAmount: number,
  repaymentDate: Date = new Date(),
  personName?: string
): Promise<void> {
  const newRepaid = (expense.loanRepaid ?? 0) + repaymentAmount;
  const isFullyRepaid = newRepaid >= expense.amount;
  await updateDocument(`${userPath(uid, 'expenses')}/${expense.id}`, {
    loanRepaid: newRepaid,
    loanCleared: isFullyRepaid,
  });

  await addIncomeEntry(uid, {
    source: personName ? `Loan Returned (${personName})` : 'Loan Returned',
    amount: repaymentAmount,
    date: repaymentDate,
    note: expense.title
      ? `Repayment for ${expense.title}`
      : 'Repayment for loan given',
    loanGivenId: expense.id,
    loanPersonId: expense.loanPersonId ?? null,
  });
}
