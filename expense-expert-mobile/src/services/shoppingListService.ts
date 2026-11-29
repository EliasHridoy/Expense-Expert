import { orderBy } from 'firebase/firestore';
import { ExpenseCategory } from '../models/expense.model';
import {
  CreateShoppingListDto,
  ShoppingItem,
  ShoppingList,
  ShoppingListStatus,
  UpdateShoppingListDto,
} from '../models/shopping-list.model';
import { calculateShoppingTotal } from '../utils/calculations';
import {
  addDocument,
  deleteDocument,
  subscribeCollection,
  subscribeDocument,
  updateDocument,
  userPath,
} from './firestoreService';
import { addExpense, updateExpense } from './expenseService';

export function subscribeShoppingLists(
  uid: string,
  onData: (lists: ShoppingList[]) => void,
  onError?: (err: Error) => void
): () => void {
  return subscribeCollection<ShoppingList>(
    userPath(uid, 'shopping_lists'),
    [orderBy('date', 'desc')],
    onData,
    onError
  );
}

export function subscribeShoppingListById(
  uid: string,
  id: string,
  onData: (list: ShoppingList | null) => void,
  onError?: (err: Error) => void
): () => void {
  return subscribeDocument<ShoppingList>(`${userPath(uid, 'shopping_lists')}/${id}`, onData, onError);
}

export async function createShoppingList(
  uid: string,
  dto: CreateShoppingListDto
): Promise<string> {
  const totalAmount = dto.totalAmount ?? calculateShoppingTotal(dto.items);
  return addDocument(userPath(uid, 'shopping_lists'), {
    ...dto,
    status: dto.status ?? ShoppingListStatus.Planned,
    totalAmount,
    expenseId: dto.expenseId ?? null,
  });
}

export async function saveDirectShoppingExpense(
  uid: string,
  data: {
    name: string;
    category: ExpenseCategory | string;
    subcategory?: string | null;
    date: Date;
    items: ShoppingItem[];
    totalAmount?: number;
  }
): Promise<{ shoppingListId: string; expenseId: string }> {
  const totalAmount = data.totalAmount ?? calculateShoppingTotal(data.items);
  const listsPath = userPath(uid, 'shopping_lists');

  const shoppingListId = await addDocument(listsPath, {
    name: data.name,
    category: data.category,
    subcategory: data.subcategory ?? null,
    date: data.date,
    status: ShoppingListStatus.Completed,
    items: data.items,
    totalAmount,
    expenseId: null,
  });

  const expenseId = await addExpense(uid, {
    title: data.name,
    description: `Shopping: ${data.items.length} item(s)`,
    amount: totalAmount,
    category: data.category,
    subcategory: data.subcategory ?? null,
    date: data.date,
    isLoan: false,
    loanPersonId: null,
    shoppingListId,
    shoppingListName: data.name,
  });

  await updateDocument(`${listsPath}/${shoppingListId}`, { expenseId });

  return { shoppingListId, expenseId };
}

export async function completeShoppingList(
  uid: string,
  list: ShoppingList
): Promise<string> {
  const totalAmount = calculateShoppingTotal(list.items);
  const expenseId = await addExpense(uid, {
    title: list.name,
    description: `Shopping: ${list.items.length} item(s)`,
    amount: totalAmount,
    category: list.category,
    subcategory: list.subcategory ?? null,
    date: list.date,
    isLoan: false,
    loanPersonId: null,
    shoppingListId: list.id,
    shoppingListName: list.name,
  });

  await updateDocument(`${userPath(uid, 'shopping_lists')}/${list.id}`, {
    status: ShoppingListStatus.Completed,
    totalAmount,
    expenseId,
  });

  return expenseId;
}

export async function updateShoppingList(
  uid: string,
  id: string,
  dto: UpdateShoppingListDto
): Promise<void> {
  const data: Record<string, unknown> = { ...dto };
  if (dto.items) {
    data.totalAmount = dto.totalAmount ?? calculateShoppingTotal(dto.items);
  }

  await updateDocument(`${userPath(uid, 'shopping_lists')}/${id}`, data);

  if (dto.expenseId) {
    const expenseUpdate: Record<string, unknown> = {};
    if (data.totalAmount !== undefined) {
      expenseUpdate.amount = data.totalAmount;
    }
    if (dto.name) {
      expenseUpdate.title = dto.name;
      expenseUpdate.shoppingListName = dto.name;
    }
    if (dto.category) {
      expenseUpdate.category = dto.category;
    }
    if (dto.subcategory !== undefined) {
      expenseUpdate.subcategory = dto.subcategory;
    }
    if (dto.date) {
      expenseUpdate.date = dto.date;
    }

    if (Object.keys(expenseUpdate).length > 0) {
      await updateExpense(uid, dto.expenseId, expenseUpdate);
    }
  }
}

export async function deleteShoppingList(
  uid: string,
  id: string,
  expenseId?: string | null
): Promise<void> {
  await deleteDocument(`${userPath(uid, 'shopping_lists')}/${id}`);
  if (expenseId) {
    await deleteDocument(`${userPath(uid, 'expenses')}/${expenseId}`);
  }
}

export async function toggleShoppingItemChecked(
  uid: string,
  list: ShoppingList,
  itemId: string
): Promise<void> {
  const updatedItems = list.items.map((item) =>
    item.id === itemId ? { ...item, checked: !item.checked } : item
  );
  await updateDocument(`${userPath(uid, 'shopping_lists')}/${list.id}`, {
    items: updatedItems,
  });
}
