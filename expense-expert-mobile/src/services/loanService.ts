import { orderBy, where } from 'firebase/firestore';
import { Expense, ExpenseCategory } from '../models/expense.model';
import { IncomeEntry } from '../models/income.model';
import { DatedAmount } from '../utils/asOf';
import { CreateLoanTakenDto, LoanStatus, LoanTaken } from '../models/loan.model';
import { formatMonth } from '../utils/dateUtils';
import {
  addDocument,
  deleteDocument,
  subscribeCollection,
  updateDocument,
  userPath,
} from './firestoreService';
import { addExpense } from './expenseService';

export function subscribeAllLoansTaken(
  uid: string,
  onData: (loans: LoanTaken[]) => void
): () => void {
  return subscribeCollection<LoanTaken>(
    userPath(uid, 'loans-taken'),
    [orderBy('date', 'desc')],
    onData
  );
}

/** When money was repaid on loans taken: the expenses those repayments created. */
export function subscribeLoanTakenRepayments(
  uid: string,
  onData: (repayments: DatedAmount[]) => void
): () => void {
  return subscribeCollection<Expense>(
    userPath(uid, 'expenses'),
    [where('loanTakenId', '>', '')],
    (list) =>
      onData(list.map((e) => ({ refId: e.loanTakenId!, month: e.month, amount: e.amount })))
  );
}

/** When money came back on loans given: the income entries those returns created. */
export function subscribeLoanGivenReturns(
  uid: string,
  onData: (returns: DatedAmount[]) => void
): () => void {
  return subscribeCollection<IncomeEntry>(
    userPath(uid, 'income-entries'),
    [where('loanGivenId', '>', '')],
    (list) =>
      onData(list.map((e) => ({ refId: e.loanGivenId!, month: e.month, amount: e.amount })))
  );
}

export async function addLoanTaken(
  uid: string,
  dto: CreateLoanTakenDto
): Promise<string> {
  const month = formatMonth(dto.date);
  return addDocument(userPath(uid, 'loans-taken'), {
    personId: dto.personId,
    amount: dto.amount,
    note: dto.note,
    date: dto.date,
    month,
    repaid: 0,
    status: 'active' as LoanStatus,
    isPreviousLoan: dto.isPreviousLoan ?? false,
  });
}

export async function recordLoanTakenRepayment(
  uid: string,
  loan: LoanTaken,
  repaymentAmount: number,
  repaymentDate: Date,
  personName?: string
): Promise<void> {
  const newRepaid = (loan.repaid ?? 0) + repaymentAmount;
  const isFullyRepaid = newRepaid >= loan.amount;
  const newStatus: LoanStatus = isFullyRepaid ? 'cleared' : 'partially_repaid';

  await updateDocument(`${userPath(uid, 'loans-taken')}/${loan.id}`, {
    repaid: newRepaid,
    status: newStatus,
  });

  await addExpense(uid, {
    title: personName ? `Loan Repayment (${personName})` : 'Loan Repayment',
    description: 'Repayment for loan taken',
    amount: repaymentAmount,
    category: ExpenseCategory.LoanRepayment,
    date: repaymentDate,
    isLoan: false,
    isPreviousLoan: false,
    loanPersonId: loan.personId,
    loanTakenId: loan.id,
  });
}

export async function clearLoanTaken(uid: string, id: string): Promise<void> {
  await updateDocument(`${userPath(uid, 'loans-taken')}/${id}`, {
    status: 'cleared' as LoanStatus,
  });
}

export async function deleteLoanTaken(uid: string, id: string): Promise<void> {
  await deleteDocument(`${userPath(uid, 'loans-taken')}/${id}`);
}
