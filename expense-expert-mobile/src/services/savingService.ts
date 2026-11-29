import { orderBy, where } from 'firebase/firestore';
import {
  BankAccount,
  CreateBankAccountDto,
  CreateSavingEntryDto,
  CreateSavingGoalDto,
  SavingEntry,
  SavingGoal,
  SavingSummary,
  UpdateBankAccountDto,
  UpdateSavingGoalDto,
} from '../models/saving.model';
import { computeEndMonth } from '../utils/dateUtils';
import {
  addDocument,
  deleteDocument,
  getDocumentOnce,
  subscribeCollection,
  updateDocument,
  userPath,
} from './firestoreService';

// --- Bank Accounts ---

export function subscribeBankAccounts(
  uid: string,
  onData: (accounts: BankAccount[]) => void
): () => void {
  return subscribeCollection<BankAccount>(
    userPath(uid, 'bank-accounts'),
    [orderBy('bankName', 'asc')],
    onData
  );
}

export async function getBankAccountById(
  uid: string,
  id: string
): Promise<BankAccount | null> {
  return getDocumentOnce<BankAccount>(`${userPath(uid, 'bank-accounts')}/${id}`);
}

export async function addBankAccount(
  uid: string,
  dto: CreateBankAccountDto
): Promise<string> {
  return addDocument(userPath(uid, 'bank-accounts'), { ...dto });
}

export async function updateBankAccount(
  uid: string,
  id: string,
  dto: UpdateBankAccountDto
): Promise<void> {
  await updateDocument(`${userPath(uid, 'bank-accounts')}/${id}`, { ...dto });
}

export async function deleteBankAccount(uid: string, id: string): Promise<void> {
  await deleteDocument(`${userPath(uid, 'bank-accounts')}/${id}`);
}

// --- Saving Goals ---

export function subscribeAllGoals(
  uid: string,
  onData: (goals: SavingGoal[]) => void
): () => void {
  return subscribeCollection<SavingGoal>(
    userPath(uid, 'saving-goals'),
    [orderBy('purpose', 'asc')],
    onData
  );
}

export function subscribeGoalsActiveInMonth(
  uid: string,
  month: string,
  onData: (goals: SavingGoal[]) => void
): () => void {
  return subscribeCollection<SavingGoal>(
    userPath(uid, 'saving-goals'),
    [orderBy('purpose', 'asc')],
    (goals) => {
      onData(goals.filter((g) => g.startMonth <= month && g.endMonth >= month));
    }
  );
}

export async function getSavingGoalById(
  uid: string,
  id: string
): Promise<SavingGoal | null> {
  return getDocumentOnce<SavingGoal>(`${userPath(uid, 'saving-goals')}/${id}`);
}

export async function addGoal(uid: string, dto: CreateSavingGoalDto): Promise<string> {
  const endMonth = computeEndMonth(dto.startMonth, dto.durationValue, dto.durationUnit);
  return addDocument(userPath(uid, 'saving-goals'), {
    ...dto,
    endMonth,
    savedAmount: 0,
  });
}

export async function updateGoal(
  uid: string,
  id: string,
  dto: UpdateSavingGoalDto
): Promise<void> {
  const update: UpdateSavingGoalDto & { endMonth?: string } = { ...dto };
  if (dto.startMonth || dto.durationValue || dto.durationUnit) {
    const goalPath = `${userPath(uid, 'saving-goals')}/${id}`;
    const current = await getDocumentOnce<SavingGoal>(goalPath);
    if (current) {
      const startMonth = dto.startMonth ?? current.startMonth;
      const durationValue = dto.durationValue ?? current.durationValue;
      const durationUnit = dto.durationUnit ?? current.durationUnit;
      update.endMonth = computeEndMonth(startMonth, durationValue, durationUnit);
    }
  }
  await updateDocument(`${userPath(uid, 'saving-goals')}/${id}`, { ...update });
}

export async function deleteGoal(uid: string, id: string): Promise<void> {
  await deleteDocument(`${userPath(uid, 'saving-goals')}/${id}`);
}

// --- Saving Entries ---

export function subscribeEntriesByGoal(
  uid: string,
  goalId: string,
  onData: (entries: SavingEntry[]) => void
): () => void {
  return subscribeCollection<SavingEntry>(
    userPath(uid, 'saving-entries'),
    [where('goalId', '==', goalId), orderBy('date', 'desc')],
    onData
  );
}

export async function addSavingEntry(
  uid: string,
  dto: CreateSavingEntryDto,
  month: string
): Promise<string> {
  const entryId = await addDocument(userPath(uid, 'saving-entries'), {
    ...dto,
    month,
  });

  const goalPath = `${userPath(uid, 'saving-goals')}/${dto.goalId}`;
  const goal = await getDocumentOnce<SavingGoal>(goalPath);
  if (goal) {
    const delta = dto.type === 'withdrawal' ? -dto.amount : dto.amount;
    const newAmount = Math.max(0, goal.savedAmount + delta);
    await updateDocument(goalPath, { savedAmount: newAmount });
  }

  return entryId;
}

export function subscribeSavingSummaryByPurpose(
  uid: string,
  onData: (summaries: SavingSummary[]) => void
): () => void {
  return subscribeCollection<SavingGoal>(
    userPath(uid, 'saving-goals'),
    [],
    (goals) => {
      const purposeMap = new Map<string, { totalSaved: number; months: Set<string> }>();
      for (const goal of goals) {
        const existing = purposeMap.get(goal.purpose) || {
          totalSaved: 0,
          months: new Set<string>(),
        };
        existing.totalSaved += goal.savedAmount;
        existing.months.add(goal.startMonth);
        purposeMap.set(goal.purpose, existing);
      }
      onData(
        Array.from(purposeMap.entries()).map(([purpose, data]) => ({
          purpose,
          totalSaved: data.totalSaved,
          months: data.months.size,
        }))
      );
    }
  );
}
