import { Component, inject, signal, OnInit, computed } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { ExpenseService } from '../../../core/services/expense.service';
import { PersonService } from '../../../core/services/person.service';
import { ToastService } from '../../../core/services/toast.service';
import { ExpenseCategory, Expense } from '../../../core/models/expense.model';
import { Person } from '../../../core/models/person.model';
import { PersonSelectComponent } from '../../../shared/components/person-select/person-select.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { CategoryCardPickerComponent } from '../../../shared/components/category-card-picker/category-card-picker.component';
import { SubcategoryComboboxComponent } from '../../../shared/components/subcategory-combobox/subcategory-combobox.component';
import { CalculatableNumberDirective } from '../../../shared/directives/calculatable-number.directive';
import { MonthService } from '../../../core/services/month.service';
import { defaultDateForMonth, toDateInput } from '../../../shared/utils/month.util';

@Component({
  selector: 'app-expense-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    PersonSelectComponent,
    LoadingSpinnerComponent,
    CategoryCardPickerComponent,
    SubcategoryComboboxComponent,
    CalculatableNumberDirective,
  ],
  template: `
    <div class="max-w-lg mx-auto pb-12">
      <div class="flex items-center justify-between mb-6">
        <div class="flex items-center gap-3">
          @if (currentStep() > 1) {
            <button
              type="button"
              (click)="previousStep()"
              class="p-2 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path fill-rule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" clip-rule="evenodd" />
              </svg>
            </button>
          }
          <h1 class="text-2xl font-bold text-gray-900 dark:text-gray-100">
            {{ isEditMode() ? 'Edit Expense' : 'Add Expense' }}
          </h1>
        </div>
        <button
          type="button"
          (click)="router.navigate(['/expenses'])"
          class="p-2 rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors"
        >
          <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <!-- Step Indicator -->
      <div class="flex gap-2 mb-8 px-2">
        @for (step of steps; track step) {
          <div
            class="h-1.5 flex-1 rounded-full transition-all duration-300"
            [class.bg-primary-500]="currentStep() >= step"
            [class.bg-gray-200]="currentStep() < step"
            [class.dark:bg-gray-700]="currentStep() < step"
          ></div>
        }
      </div>

      @if (formLoading()) {
        <app-loading-spinner size="lg" [fullPage]="true" />
      } @else {
        <form [formGroup]="form" (ngSubmit)="onSubmit()">

          <!-- STEP 1: Amount & Category -->
          @if (currentStep() === 1) {
            <div class="space-y-6">
              <div class="text-center mb-2">
                <h2 class="text-xl font-bold text-gray-900 dark:text-white">How much did you spend?</h2>
                <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">Enter the amount and pick a category.</p>
              </div>

              @if (!isEditMode()) {
                <div class="bg-primary-50/70 dark:bg-primary-950/40 border border-primary-100 dark:border-primary-800/60 rounded-2xl p-3.5 flex items-center justify-between gap-3">
                  <div class="flex items-center gap-2.5">
                    <span class="text-xl">🛒</span>
                    <div>
                      <p class="text-xs font-bold text-gray-900 dark:text-white">Shopping or Grocery trip?</p>
                      <p class="text-[11px] text-gray-500 dark:text-gray-400">List multiple items with quantities and prices.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    (click)="router.navigate(['/expenses/shopping/new'])"
                    class="px-3 py-1.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold shadow-sm transition-colors shrink-0"
                  >
                    Use Shopping List →
                  </button>
                </div>
              }

              <div class="bg-white dark:bg-gray-800 rounded-3xl p-6 shadow-sm border border-gray-100 dark:border-gray-700/50">
                <label class="block text-sm font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3 text-center">Amount</label>
                <div class="relative">
                  <span class="absolute left-4 top-1/2 -translate-y-1/2 text-xl text-gray-400">$</span>
                  <input
                    formControlName="amount"
                    type="text"
                    inputmode="decimal"
                    appCalculatableNumber
                    class="w-full rounded-2xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-gray-100 pl-10 pr-4 py-4 text-3xl font-bold text-center focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 outline-none transition-all"
                    placeholder="0.00"
                  />
                </div>
              </div>

              <div>
                <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">Category</label>
                <app-category-card-picker
                  [selectedValue]="form.get('category')?.value"
                  (selected)="form.patchValue({ category: $event })"
                />
              </div>

              <div>
                <app-subcategory-combobox
                  [value]="form.get('subcategory')?.value"
                  (valueChange)="form.patchValue({ subcategory: $event })"
                />
              </div>
            </div>
          }

          <!-- STEP 2: Title & Date -->
          @if (currentStep() === 2) {
            <div class="space-y-6">
              <div class="text-center mb-2">
                <h2 class="text-xl font-bold text-gray-900 dark:text-white">What was it for?</h2>
              </div>

              <div class="space-y-5 bg-white dark:bg-gray-800 rounded-3xl p-6 shadow-sm border border-gray-100 dark:border-gray-700/50">
                <div>
                  <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Title</label>
                  <input
                    formControlName="title"
                    class="w-full rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-gray-100 px-4 py-3 text-sm focus:border-primary-500 focus:ring-1 focus:ring-primary-500 outline-none transition-all"
                    placeholder="e.g., Grocery shopping"
                  />

                  <!-- Smart Suggestions -->
                  <div class="flex gap-2 mt-2 overflow-x-auto pb-1 scrollbar-hide">
                    @for (suggestion of titleSuggestions; track suggestion) {
                      <button
                        type="button"
                        (click)="form.patchValue({ title: suggestion })"
                        class="whitespace-nowrap rounded-full bg-gray-100 dark:bg-gray-700 px-3 py-1 text-xs font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
                      >
                        {{ suggestion }}
                      </button>
                    }
                  </div>
                </div>

                <div>
                  <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Date</label>
                  <input
                    formControlName="date"
                    type="date"
                    class="w-full appearance-none min-w-0 block box-border rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-gray-100 px-4 py-3 text-sm focus:border-primary-500 focus:ring-1 focus:ring-primary-500 outline-none transition-all"
                  />
                </div>
              </div>
            </div>
          }

          <!-- STEP 3: Details & Loan -->
          @if (currentStep() === 3) {
            <div class="space-y-6">
              <div class="text-center mb-2">
                <h2 class="text-xl font-bold text-gray-900 dark:text-white">Almost done!</h2>
                <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">Add any extra details.</p>
              </div>

              <div class="space-y-5 bg-white dark:bg-gray-800 rounded-3xl p-6 shadow-sm border border-gray-100 dark:border-gray-700/50">
                <div>
                  <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Note (Optional)</label>
                  <textarea
                    formControlName="description"
                    rows="3"
                    class="w-full rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-gray-100 px-4 py-3 text-sm focus:border-primary-500 focus:ring-1 focus:ring-primary-500 outline-none resize-none transition-all"
                    placeholder="Add more details..."
                  ></textarea>
                </div>



                <!-- Summary Card -->
                <div class="bg-gray-50 dark:bg-gray-900 p-4 rounded-2xl mt-4 border border-gray-100 dark:border-gray-800">
                  <h3 class="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-3">Summary</h3>
                  <div class="flex justify-between mb-2">
                    <span class="text-sm text-gray-600 dark:text-gray-300">{{ form.get('title')?.value || 'Untitled' }}</span>
                    <span class="text-sm font-bold text-gray-900 dark:text-white">{{ form.get('amount')?.value | currency }}</span>
                  </div>
                  <div class="flex justify-between text-xs text-gray-500">
                    <span class="capitalize">
                      {{ form.get('category')?.value }}
                      @if (form.get('subcategory')?.value) {
                        • {{ form.get('subcategory')?.value }}
                      }
                    </span>
                    <span>{{ form.get('date')?.value }}</span>
                  </div>
                </div>
              </div>
            </div>
          }

          <!-- Bottom Action Bar -->
          <div class="mt-8 pt-4">
            <div class="max-w-lg mx-auto flex gap-3">
              @if (currentStep() < totalSteps) {
                <button
                  type="button"
                  (click)="nextStep()"
                  [disabled]="!canProceed()"
                  class="w-full rounded-2xl bg-primary-600 px-4 py-3.5 text-base font-bold text-white shadow-md shadow-primary-500/20 hover:bg-primary-700 disabled:opacity-50 disabled:shadow-none transition-all active:scale-[0.98]"
                >
                  Continue
                </button>
              } @else {
                <button
                  type="submit"
                  [disabled]="form.invalid || isSaving()"
                  class="w-full rounded-2xl bg-green-600 px-4 py-3.5 text-base font-bold text-white shadow-md shadow-green-500/20 hover:bg-green-700 disabled:opacity-50 disabled:shadow-none transition-all active:scale-[0.98]"
                >
                  {{ isSaving() ? 'Saving...' : (isEditMode() ? 'Update Expense' : 'Save Expense') }}
                </button>
              }
            </div>
          </div>
        </form>
      }
    </div>
  `,
})
export class ExpenseFormComponent implements OnInit {
  private monthService = inject(MonthService);
  private fb = inject(FormBuilder);
  private expenseService = inject(ExpenseService);
  private personService = inject(PersonService);
  private toastService = inject(ToastService);
  private route = inject(ActivatedRoute);
  router = inject(Router);

  persons = signal<Person[]>([]);
  isEditMode = signal(false);
  formLoading = signal(false);
  isSaving = signal(false);

  currentStep = signal(1);
  totalSteps = 3;
  steps = [1, 2, 3];

  titleSuggestions = ['Grocery', 'Coffee', 'Transport', 'Utilities', 'Shopping'];

  private expenseId: string | null = null;

  form: FormGroup = this.fb.group({
    title: ['', Validators.required],
    description: [''],
    amount: [null, [Validators.required, Validators.min(0.01)]],
    category: [ExpenseCategory.Other, Validators.required],
    subcategory: [''],
    date: [toDateInput(defaultDateForMonth(this.monthService.selected())), Validators.required],
    isLoan: [false],
    loanPersonId: [null],
  });

  ngOnInit(): void {
    this.personService.getPersons().subscribe((persons) => this.persons.set(persons));

    this.expenseId = this.route.snapshot.paramMap.get('id');
    if (this.expenseId) {
      this.isEditMode.set(true);
      this.formLoading.set(true);
      this.expenseService.getExpenseById(this.expenseId).subscribe((expense) => {
        if (expense) {
          this.form.patchValue({
            title: expense.title,
            description: expense.description,
            amount: expense.amount,
            category: expense.category,
            subcategory: expense.subcategory || '',
            date: this.toDateString(expense.date),
            isLoan: expense.isLoan,
            loanPersonId: expense.loanPersonId,
          });
        }
        this.formLoading.set(false);
      });
    }
  }

  canProceed(): boolean {
    const step = this.currentStep();
    if (step === 1) {
      const amt = this.form.get('amount')?.value;
      return amt != null && amt > 0 && !!this.form.get('category')?.value;
    }
    if (step === 2) {
      return this.form.get('title')?.valid || false;
    }
    return true;
  }

  nextStep() {
    if (this.canProceed() && this.currentStep() < this.totalSteps) {
      this.currentStep.update(v => v + 1);
    }
  }

  previousStep() {
    if (this.currentStep() > 1) {
      this.currentStep.update(v => v - 1);
    }
  }

  async onSubmit(): Promise<void> {
    if (this.form.invalid) return;

    this.isSaving.set(true);
    const values = this.form.value;

    try {
      const dto = {
        title: values.title,
        description: values.description || '',
        amount: Number(values.amount),
        category: values.category,
        subcategory: values.subcategory?.trim() || null,
        date: new Date(values.date),
        isLoan: values.isLoan || false,
        loanPersonId: values.isLoan ? values.loanPersonId : null,
      };

      if (this.isEditMode() && this.expenseId) {
        await this.expenseService.updateExpense(this.expenseId, dto);
        this.toastService.success('Expense updated');
      } else {
        await this.expenseService.addExpense(dto);
        this.toastService.success('Expense added');
      }
      this.router.navigate(['/expenses']);
    } catch (error: any) {
      this.toastService.error(error.message || 'Failed to save expense');
    } finally {
      this.isSaving.set(false);
    }
  }

  async onAddPerson(name: string): Promise<void> {
    try {
      const id = await this.personService.addPerson(name);
      this.form.patchValue({ loanPersonId: id });
      this.toastService.success('Added "' + name + '"');
    } catch {
      this.toastService.error('Failed to add person');
    }
  }

  private toDateString(date: any): string {
    const d = date instanceof Date ? date : date?.toDate ? date.toDate() : new Date(date);
    return d.toISOString().split('T')[0];
  }
}
