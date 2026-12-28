import { Injectable, signal } from '@angular/core';
import { getCurrentMonth } from '../../shared/utils/month.util';

/** The one month shared by Dashboard, Expenses, Loans and Savings. */
@Injectable({ providedIn: 'root' })
export class MonthService {
  readonly selected = signal(getCurrentMonth()); // "YYYY-MM"
}
