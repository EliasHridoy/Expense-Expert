import { Component, inject, signal, OnInit, DestroyRef } from '@angular/core';
import { toObservable, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { combineLatest } from 'rxjs';
import { Router } from '@angular/router';
import { DecimalPipe } from '@angular/common';
import { SavingService } from '../../../core/services/saving.service';
import { SavingSummary } from '../../../core/models/saving.model';
import { MonthService } from '../../../core/services/month.service';
import { goalsAsOf, savingSummaryAsOf } from '../../../shared/utils/as-of.util';
import { getCurrentMonth } from '../../../shared/utils/month.util';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';

@Component({
  selector: 'app-saving-history',
  standalone: true,
  imports: [DecimalPipe, PageHeaderComponent, LoadingSpinnerComponent, EmptyStateComponent],
  template: `
    <app-page-header title="Saving History" />
    <p class="text-sm text-gray-500 dark:text-gray-400 mb-4">As of the end of {{ monthLabel() }}</p>

    @if (isLoading()) {
      <app-loading-spinner size="lg" [fullPage]="true" />
    } @else if (summaries().length === 0) {
      <app-empty-state message="No savings history yet" />
    } @else {
      <div class="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b border-gray-200 dark:border-gray-700">
              <th class="text-left px-4 py-3 font-medium text-gray-500 dark:text-gray-400">Purpose</th>
              <th class="text-right px-4 py-3 font-medium text-gray-500 dark:text-gray-400">Total Saved</th>
              <th class="text-right px-4 py-3 font-medium text-gray-500 dark:text-gray-400">Months Active</th>
            </tr>
          </thead>
          <tbody>
            @for (row of summaries(); track row.purpose) {
              <tr class="border-b border-gray-100 dark:border-gray-700">
                <td class="px-4 py-3 font-medium text-gray-900 dark:text-gray-100 capitalize">{{ row.purpose }}</td>
                <td class="px-4 py-3 text-right text-green-600 font-medium">{{ row.totalSaved | number:'1.0-0' }}</td>
                <td class="px-4 py-3 text-right text-gray-500 dark:text-gray-400">{{ row.months }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }

    <button
      (click)="router.navigate(['/savings'])"
      class="mt-6 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
    >
      &larr; Back to Savings
    </button>
  `,
})
export class SavingHistoryComponent implements OnInit {
  private savingService = inject(SavingService);
  private monthService = inject(MonthService);
  private destroyRef = inject(DestroyRef);
  private month$ = toObservable(this.monthService.selected);
  router = inject(Router);

  summaries = signal<SavingSummary[]>([]);
  isLoading = signal(true);

  monthLabel(): string {
    const [year, month] = this.monthService.selected().split('-').map(Number);
    return new Date(year, month - 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }

  ngOnInit(): void {
    combineLatest([this.savingService.getAllGoals(), this.savingService.getAllEntries(), this.month$])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(([goals, entries, month]) => {
        this.summaries.set(
          savingSummaryAsOf(goalsAsOf(goals, entries, month, getCurrentMonth()), month)
        );
        this.isLoading.set(false);
      });
  }
}
