import { orderBy } from 'firebase/firestore';
import { Person } from '../models/person.model';
import {
  addDocument,
  deleteDocument,
  getCollectionOnce,
  subscribeCollection,
  userPath,
} from './firestoreService';

export function subscribePersons(
  uid: string,
  onData: (persons: Person[]) => void
): () => void {
  return subscribeCollection<Person>(
    userPath(uid, 'persons'),
    [orderBy('name', 'asc')],
    onData
  );
}

export async function addPerson(uid: string, name: string): Promise<string> {
  return addDocument(userPath(uid, 'persons'), { name: name.trim() });
}

export async function addPersonIfNotExists(uid: string, name: string): Promise<string> {
  const trimmedName = name.trim();
  const path = userPath(uid, 'persons');
  const all = await getCollectionOnce<Person>(path, [orderBy('name', 'asc')]);
  const existing = all.find((p) => p.name.toLowerCase() === trimmedName.toLowerCase());
  if (existing) return existing.id;
  return addDocument(path, { name: trimmedName });
}

export async function deletePerson(uid: string, id: string): Promise<void> {
  await deleteDocument(`${userPath(uid, 'persons')}/${id}`);
}
