import { Injectable, inject } from '@angular/core';
import { where, orderBy, arrayUnion } from '@angular/fire/firestore';
import { Observable, map } from 'rxjs';
import { FirestoreService } from './firestore.service';
import { AuthService } from './auth.service';
import { Expense, CreateExpenseDto, UpdateExpenseDto } from '../models/expense.model';
import { IncomeEntry } from '../models/income.model';
import { DatedAmount } from '../../shared/utils/as-of.util';

@Injectable({ providedIn: 'root' })
export class ExpenseService {
  private firestoreService = inject(FirestoreService);
  private authService = inject(AuthService);

  private get expensesPath(): string {
    return this.firestoreService.userPath(this.authService.currentUser()!.uid, 'expenses');
  }

  getExpensesByMonth(month: string): Observable<Expense[]> {
    return this.firestoreService.getCollection<Expense>(
      this.expensesPath,
      where('month', '==', month),
      orderBy('date', 'desc')
    );
  }

  getExpenseById(id: string): Observable<Expense> {
    return this.firestoreService.getDocument<Expense>(`${this.expensesPath}/${id}`);
  }

  async addExpense(dto: CreateExpenseDto): Promise<string> {
    const month = this.formatMonth(dto.date);
    return this.firestoreService.addDocument(this.expensesPath, {
      ...dto,
      month,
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

  async updateExpense(id: string, dto: UpdateExpenseDto): Promise<void> {
    const data: Record<string, any> = { ...dto };
    if (dto.date) {
      data['month'] = this.formatMonth(dto.date);
    }
    return this.firestoreService.updateDocument(`${this.expensesPath}/${id}`, data);
  }

  async deleteExpense(id: string, shoppingListId?: string | null): Promise<void> {
    if (shoppingListId) {
      const shoppingPath = this.firestoreService.userPath(this.authService.currentUser()!.uid, 'shopping_lists');
      await this.firestoreService.deleteDocument(`${shoppingPath}/${shoppingListId}`);
    }
    return this.firestoreService.deleteDocument(`${this.expensesPath}/${id}`);
  }

  getOutstandingLoans(): Observable<Expense[]> {
    return this.firestoreService.getCollection<Expense>(
      this.expensesPath,
      where('isLoan', '==', true),
      where('loanCleared', '==', false)
    );
  }

  getLoansByPerson(personId: string): Observable<Expense[]> {
    return this.firestoreService.getCollection<Expense>(
      this.expensesPath,
      where('isLoan', '==', true),
      where('loanPersonId', '==', personId)
    );
  }

  /** Mark a loan as returned in full, dating the outstanding part. */
  async clearLoan(expense: Expense, date: Date = new Date()): Promise<void> {
    const outstanding = Math.max(0, expense.amount - (expense.loanRepaid ?? 0));
    return this.firestoreService.updateDocument(`${this.expensesPath}/${expense.id}`, {
      loanRepaid: expense.amount,
      loanCleared: true,
      ...(outstanding > 0 ? { loanRepayments: this.repaymentOn(date, outstanding) } : {}),
    });
  }

  /** Record a partial repayment on a loan. Auto-clears if fully repaid. */
  async recordLoanRepayment(expense: Expense, repaymentAmount: number, date: Date = new Date()): Promise<void> {
    const newRepaid = (expense.loanRepaid ?? 0) + repaymentAmount;
    const isFullyRepaid = newRepaid >= expense.amount;
    return this.firestoreService.updateDocument(`${this.expensesPath}/${expense.id}`, {
      loanRepaid: newRepaid,
      loanCleared: isFullyRepaid,
      loanRepayments: this.repaymentOn(date, repaymentAmount),
    });
  }

  private repaymentOn(date: Date, amount: number) {
    return arrayUnion({ month: this.formatMonth(date), amount, at: Date.now() });
  }

  /** When money was repaid on loans taken: the expenses those repayments created. */
  getLoanTakenRepayments(): Observable<DatedAmount[]> {
    return this.firestoreService
      .getCollection<Expense>(this.expensesPath, where('loanTakenId', '>', ''))
      .pipe(map((list) => list.map((e) => ({ refId: e.loanTakenId!, month: e.month, amount: e.amount }))));
  }

  /** Money returned on loans given that the mobile app recorded as income. */
  getLoanGivenReturns(): Observable<DatedAmount[]> {
    const path = this.firestoreService.userPath(this.authService.currentUser()!.uid, 'income-entries');
    return this.firestoreService
      .getCollection<IncomeEntry>(path, where('loanGivenId', '>', ''))
      .pipe(map((list) => list.map((e) => ({ refId: e.loanGivenId!, month: e.month, amount: e.amount }))));
  }

  getAllLoans(): Observable<Expense[]> {
    return this.firestoreService.getCollection<Expense>(
      this.expensesPath,
      where('isLoan', '==', true)
    );
  }

  private formatMonth(date: Date): string {
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
  }
}
