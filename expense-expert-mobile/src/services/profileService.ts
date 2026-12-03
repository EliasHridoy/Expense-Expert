import { doc, getDoc, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { db } from '../config/firebase';
import {
  CreateIncomeDraftDto,
  CreateIncomeEntryDto,
  IncomeDraft,
  IncomeEntry,
  UpdateIncomeDraftDto,
  UpdateIncomeEntryDto,
  UserProfile,
} from '../models/income.model';
import { getSalaryForMonth } from '../utils/calculations';
import { formatMonth, getCurrentMonth } from '../utils/dateUtils';
import {
  addDocument,
  deleteDocument,
  subscribeCollection,
  subscribeDocument,
  updateDocument,
  userPath,
} from './firestoreService';

export async function getProfile(uid: string): Promise<UserProfile | null> {
  const ref = doc(db, `users/${uid}`);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    monthlySalary: data.monthlySalary ?? 0,
    salaries: data.salaries ?? {},
    onboardingCompleted: data.onboardingCompleted,
    createdAt: data.createdAt?.toDate(),
    updatedAt: data.updatedAt?.toDate() ?? new Date(),
  };
}

export function subscribeProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void
): () => void {
  return subscribeDocument<UserProfile & { id: string }>(`users/${uid}`, (docData) => {
    if (!docData) {
      onData(null);
      return;
    }
    onData({
      monthlySalary: docData.monthlySalary ?? 0,
      salaries: docData.salaries ?? {},
      onboardingCompleted: docData.onboardingCompleted,
      createdAt: docData.createdAt,
      updatedAt: docData.updatedAt ?? new Date(),
    });
  });
}

export async function completeOnboarding(uid: string): Promise<void> {
  const ref = doc(db, `users/${uid}`);
  await setDoc(
    ref,
    {
      onboardingCompleted: true,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function updateSalary(
  uid: string,
  monthlySalary: number,
  month?: string
): Promise<void> {
  const profile = await getProfile(uid);
  const targetMonth = month || getCurrentMonth();
  const oldSalaryForTargetMonth = getSalaryForMonth(profile, targetMonth);

  const ref = doc(db, `users/${uid}`);
  const updatedSalaries: { [key: string]: number } = {
    ...profile?.salaries,
    [targetMonth]: monthlySalary,
  };

  const createdAt = profile?.createdAt || new Date();
  const registrationMonth = formatMonth(createdAt);
  if (
    registrationMonth < targetMonth &&
    (!profile?.salaries || profile.salaries[registrationMonth] === undefined)
  ) {
    updatedSalaries[registrationMonth] = profile?.monthlySalary ?? 0;
  }

  if (profile?.salaries) {
    for (const m of Object.keys(profile.salaries)) {
      if (m > targetMonth && profile.salaries[m] === oldSalaryForTargetMonth) {
        updatedSalaries[m] = monthlySalary;
      }
    }
  }

  await setDoc(
    ref,
    {
      monthlySalary,
      salaries: updatedSalaries,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export function subscribeIncomeEntries(
  uid: string,
  month: string,
  onData: (entries: IncomeEntry[]) => void
): () => void {
  return subscribeCollection<IncomeEntry>(
    userPath(uid, 'income-entries'),
    [where('month', '==', month)],
    onData
  );
}

export async function addIncomeEntry(
  uid: string,
  dto: CreateIncomeEntryDto
): Promise<string> {
  const month = formatMonth(dto.date);
  return addDocument(userPath(uid, 'income-entries'), { ...dto, month });
}

export async function updateIncomeEntry(
  uid: string,
  id: string,
  dto: UpdateIncomeEntryDto
): Promise<void> {
  const data: Record<string, unknown> = { ...dto };
  if (dto.date) {
    data.month = formatMonth(dto.date);
  }
  await updateDocument(`${userPath(uid, 'income-entries')}/${id}`, data);
}

export async function deleteIncomeEntry(uid: string, id: string): Promise<void> {
  await deleteDocument(`${userPath(uid, 'income-entries')}/${id}`);
}

export function subscribeIncomeDrafts(
  uid: string,
  onData: (drafts: IncomeDraft[]) => void
): () => void {
  return subscribeCollection<IncomeDraft>(
    userPath(uid, 'income-drafts'),
    [where('isActive', '==', true)],
    onData
  );
}

export async function addIncomeDraft(
  uid: string,
  dto: CreateIncomeDraftDto
): Promise<string> {
  return addDocument(userPath(uid, 'income-drafts'), {
    ...dto,
    isActive: true,
  });
}

export async function updateIncomeDraft(
  uid: string,
  id: string,
  dto: UpdateIncomeDraftDto
): Promise<void> {
  await updateDocument(`${userPath(uid, 'income-drafts')}/${id}`, { ...dto });
}

export async function deleteIncomeDraft(uid: string, id: string): Promise<void> {
  await deleteDocument(`${userPath(uid, 'income-drafts')}/${id}`);
}
