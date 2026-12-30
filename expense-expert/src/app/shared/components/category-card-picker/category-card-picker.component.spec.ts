import { TestBed } from '@angular/core/testing';
import { BehaviorSubject } from 'rxjs';
import { CategoryCardPickerComponent } from './category-card-picker.component';
import { AuthService } from '../../../core/services/auth.service';
import { FirestoreService } from '../../../core/services/firestore.service';
import { ToastService } from '../../../core/services/toast.service';

describe('CategoryCardPickerComponent', () => {
  const customs = ['Books', 'Gym', 'Pets', 'Rent'].map((name) => ({ id: name, name }));
  let expenses$: BehaviorSubject<{ category: string }[]>;
  let getCollection: jasmine.Spy;
  let uid: string;

  function createPicker(selectedValue: string) {
    const fixture = TestBed.createComponent(CategoryCardPickerComponent);
    fixture.componentRef.setInput('selectedValue', selectedValue);
    fixture.detectChanges();
    return () => fixture.componentInstance.displayedCategories().map((c) => c.value);
  }

  beforeEach(() => {
    expenses$ = new BehaviorSubject<{ category: string }[]>([]);
    const categories$ = new BehaviorSubject(customs);
    uid = 'u1';
    getCollection = jasmine
      .createSpy('getCollection')
      .and.callFake((path: string) => (path.endsWith('/expenses') ? expenses$ : categories$));
    TestBed.configureTestingModule({
      imports: [CategoryCardPickerComponent],
      providers: [
        { provide: AuthService, useValue: { currentUser: () => ({ uid }) } },
        { provide: ToastService, useValue: {} },
        {
          provide: FirestoreService,
          useValue: {
            userPath: (uid: string, name: string) => `users/${uid}/${name}`,
            getCollection,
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

  it('reuses its listeners when another picker opens', () => {
    createPicker('food');
    createPicker('food');
    expect(getCollection).toHaveBeenCalledTimes(2); // categories and expenses, once each
  });

  it('replaces its listeners when the user changes', () => {
    createPicker('food');
    uid = 'u2';
    createPicker('food');
    expect(getCollection).toHaveBeenCalledWith('users/u2/expenses');
    expect(expenses$.observers.length).toBe(1);
  });
});
