import { orderBy, where } from 'firebase/firestore';
import {
  CreateDraftDto,
  DraftApplication,
  DraftApplicationStatus,
  ExpenseDraft,
  UpdateDraftDto,
} from '../models/expense-draft.model';
import { ExpenseCategory } from '../models/expense.model';
import {
  addDocument,
  deleteDocument,
  subscribeCollection,
  subscribeDocument,
  updateDocument,
  userPath,
} from './firestoreService';
import { addExpense } from './expenseService';
import { getCurrentMonth } from '../utils/dateUtils';

export function subscribeActiveDrafts(
  uid: string,
  onData: (drafts: ExpenseDraft[]) => void
): () => void {
  return subscribeCollection<ExpenseDraft>(
    userPath(uid, 'expense-drafts'),
    [where('isActive', '==', true), orderBy('title', 'asc')],
    onData
  );
}

export function subscribeDraftById(
  uid: string,
  id: string,
  onData: (draft: ExpenseDraft | null) => void
): () => void {
  return subscribeDocument<ExpenseDraft>(`${userPath(uid, 'expense-drafts')}/${id}`, onData);
}

export async function createDraft(uid: string, dto: CreateDraftDto): Promise<string> {
  return addDocument(userPath(uid, 'expense-drafts'), {
    ...dto,
    isActive: true,
  });
}

export async function updateDraft(
  uid: string,
  id: string,
  dto: UpdateDraftDto
): Promise<void> {
  await updateDocument(`${userPath(uid, 'expense-drafts')}/${id}`, { ...dto });
}

export async function deleteDraft(uid: string, id: string): Promise<void> {
  await deleteDocument(`${userPath(uid, 'expense-drafts')}/${id}`);
}

export function subscribeApplicationsForMonth(
  uid: string,
  month: string,
  onData: (apps: DraftApplication[]) => void
): () => void {
  return subscribeCollection<DraftApplication>(
    userPath(uid, 'draft-applications'),
    [where('month', '==', month)],
    onData
  );
}

export function subscribeApplicationById(
  uid: string,
  id: string,
  onData: (app: DraftApplication | null) => void
): () => void {
  return subscribeDocument<DraftApplication>(
    `${userPath(uid, 'draft-applications')}/${id}`,
    onData
  );
}

export async function applyDraftToMonth(
  uid: string,
  draft: ExpenseDraft,
  month: string
): Promise<string> {
  const [yearStr, monthStr] = month.split('-');
  const expenseDate =
    month === getCurrentMonth()
      ? new Date()
      : new Date(Number(yearStr), Number(monthStr) - 1, 1, 12, 0, 0);

  const expenseId = await addExpense(uid, {
    title: draft.title,
    description: draft.description || '',
    amount: draft.targetAmount,
    category: draft.category as ExpenseCategory,
    subcategory: draft.subcategory ?? null,
    date: expenseDate,
    isLoan: draft.isLoan,
    loanPersonId: draft.loanPersonId,
    draftId: draft.id,
    installmentIndex: 0,
  });

  return addDocument(userPath(uid, 'draft-applications'), {
    draftId: draft.id,
    month,
    targetAmount: draft.targetAmount,
    paidAmount: draft.targetAmount,
    installmentsPaid: 1,
    totalInstallments: 1,
    status: DraftApplicationStatus.Completed,
    payments: [{ amount: draft.targetAmount, date: expenseDate, expenseId }],
  });
}

export async function recordInstallmentPayment(
  uid: string,
  application: DraftApplication,
  amount: number,
  draft: ExpenseDraft
): Promise<string> {
  const expenseId = await addExpense(uid, {
    title: `${draft.title} - Installment ${application.installmentsPaid + 1}`,
    description: `Payment for ${draft.title}`,
    amount,
    category: draft.category as ExpenseCategory,
    subcategory: draft.subcategory ?? null,
    date: new Date(),
    isLoan: draft.isLoan,
    loanPersonId: draft.loanPersonId,
    draftId: draft.id,
    installmentIndex: application.installmentsPaid,
  });

  const newPaidAmount = application.paidAmount + amount;
  const newInstallmentsPaid = application.installmentsPaid + 1;
  const newStatus =
    newPaidAmount >= application.targetAmount
      ? DraftApplicationStatus.Completed
      : DraftApplicationStatus.Partial;

  await updateDocument(`${userPath(uid, 'draft-applications')}/${application.id}`, {
    paidAmount: newPaidAmount,
    installmentsPaid: newInstallmentsPaid,
    status: newStatus,
    payments: [
      ...application.payments,
      { amount, date: new Date(), expenseId },
    ],
  });

  return expenseId;
}
