import { Component, inject, signal, OnInit, DestroyRef } from '@angular/core';
import { DashboardService } from '../../../core/services/dashboard.service';
import { MonthSummary, MonthlyTrend, CategoryBreakdown } from '../../../core/models/dashboard.model';
import { SummaryCardsComponent } from '../summary-cards/summary-cards.component';
import { MonthlyChartComponent } from '../monthly-chart/monthly-chart.component';
import { CategoryBreakdownComponent } from '../category-breakdown/category-breakdown.component';
import { MonthPickerComponent } from '../../../shared/components/month-picker/month-picker.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { TourService } from '../../../core/services/tour.service';
import { MonthService } from '../../../core/services/month.service';
import { toObservable, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { combineLatest, switchMap, tap } from 'rxjs';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [
    SummaryCardsComponent,
    MonthlyChartComponent,
    CategoryBreakdownComponent,
    MonthPickerComponent,
    LoadingSpinnerComponent,
    PageHeaderComponent,
  ],
  template: `
    <app-page-header title="Dashboard" />

    <div class="flex items-center justify-end mb-6">
      <app-month-picker [currentMonth]="currentMonth()" (monthChanged)="onMonthChange($event)" />
    </div>

    @if (isLoading()) {
      <app-loading-spinner size="lg" [fullPage]="true" />
    } @else {
      @if (summary()) {
        <app-summary-cards [summary]="summary()!" class="block mb-6" />
      }

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        @if (categories().length > 0) {
          <app-category-breakdown [data]="categories()" />
        }

        @if (trend().length > 0) {
          <div id="monthly-chart">
            <app-monthly-chart [data]="trend()" />
          </div>
        }
      </div>
    }
  `,
})
export class DashboardPageComponent implements OnInit {
  private dashboardService = inject(DashboardService);
  private tourService = inject(TourService);

  private monthService = inject(MonthService);
  private destroyRef = inject(DestroyRef);
  currentMonth = this.monthService.selected;
  private month$ = toObservable(this.currentMonth);
  summary = signal<MonthSummary | null>(null);
  trend = signal<MonthlyTrend[]>([]);
  categories = signal<CategoryBreakdown[]>([]);
  isLoading = signal(true);

  ngOnInit(): void {
    this.loadData();
  }

  onMonthChange(month: string): void {
    this.currentMonth.set(month);
  }

  // switchMap drops the previous month's listeners as soon as the month changes.
  private loadData(): void {
    this.month$
      .pipe(
        tap(() => this.isLoading.set(true)),
        switchMap((month) =>
          combineLatest([
            this.dashboardService.getCurrentMonthSummary(month),
            this.dashboardService.getMonthlyTrend(6, month),
            this.dashboardService.getCategoryBreakdown(month),
          ])
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(([summary, trend, categories]) => {
        this.summary.set(summary);
        this.trend.set(trend);
        this.categories.set(categories);
        this.isLoading.set(false);

        // Start tour after data loads
        this.tourService.loadTourState().then(() => {
          this.tourService.tryStartPageTour('dashboard');
        });
      });
  }
}
