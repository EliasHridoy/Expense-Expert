import { TestBed } from '@angular/core/testing';
import { BehaviorSubject } from 'rxjs';
import { CategoryCardPickerComponent } from './category-card-picker.component';
import { AuthService } from '../../../core/services/auth.service';
import { FirestoreService } from '../../../core/services/firestore.service';
import { ToastService } from '../../../core/services/toast.service';

describe('CategoryCardPickerComponent', () => {
  const customs = ['Books', 'Gym', 'Pets', 'Rent'].map((name) => ({ id: name, name }));
  let expenses$: BehaviorSubject<{ category: string }[]>;

  function createPicker(selectedValue: string) {
    const fixture = TestBed.createComponent(CategoryCardPickerComponent);
    fixture.componentRef.setInput('selectedValue', selectedValue);
    fixture.detectChanges();
    return () => fixture.componentInstance.displayedCategories().map((c) => c.value);
  }

  beforeEach(() => {
    expenses$ = new BehaviorSubject<{ category: string }[]>([]);
    const categories$ = new BehaviorSubject(customs);
    TestBed.configureTestingModule({
      imports: [CategoryCardPickerComponent],
      providers: [
        { provide: AuthService, useValue: { currentUser: () => ({ uid: 'u1' }) } },
        { provide: ToastService, useValue: {} },
        {
          provide: FirestoreService,
          useValue: {
            userPath: (uid: string, name: string) => `users/${uid}/${name}`,
            getCollection: (path: string) => (path.endsWith('/expenses') ? expenses$ : categories$),
          },
        },
      ],
    });
  });

  it('shows the most used categories first and updates when an expense is saved', () => {
    const shown = createPicker('food');
    expect(shown()[0]).toBe('food');

    expenses$.next([{ category: 'rent' }, { category: 'rent' }, { category: 'gym' }]);
    expect(shown().slice(0, 3)).toEqual(['rent', 'gym', 'food']);
  });

  it('keeps a rarely used selected category visible while collapsed', () => {
    const shown = createPicker('rent');
    expect(shown().length).toBe(9);
    expect(shown()).toContain('rent');
  });

  it('replaces its listeners when another picker opens', () => {
    createPicker('food');
    createPicker('food');
    expect(expenses$.observers.length).toBe(1);
  });
});
