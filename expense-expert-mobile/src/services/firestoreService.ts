import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  QueryConstraint,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../config/firebase';

export function normalizeTimestamps<T>(value: unknown): T {
  if (value instanceof Timestamp) {
    return value.toDate() as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => normalizeTimestamps(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
    const obj = value as Record<string, unknown>;
    if (typeof obj.toDate === 'function') {
      return (obj.toDate as () => Date)() as unknown as T;
    }
    const normalized: Record<string, unknown> = {};
    for (const key of Object.keys(obj)) {
      normalized[key] = normalizeTimestamps(obj[key]);
    }
    return normalized as T;
  }
  return value as T;
}

export function userPath(userId: string, subcollection: string): string {
  return `users/${userId}/${subcollection}`;
}

export function subscribeCollection<T>(
  path: string,
  constraints: QueryConstraint[],
  onData: (items: T[]) => void,
  onError?: (error: Error) => void
): () => void {
  const ref = collection(db, path);
  const q = query(ref, ...constraints);
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        ...normalizeTimestamps<Record<string, unknown>>(d.data()),
        id: d.id,
      })) as T[];
      onData(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export function subscribeDocument<T>(
  path: string,
  onData: (item: T | null) => void,
  onError?: (error: Error) => void
): () => void {
  const ref = doc(db, path);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData({
        ...normalizeTimestamps<Record<string, unknown>>(snap.data()),
        id: snap.id,
      } as T);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function getCollectionOnce<T>(
  path: string,
  constraints: QueryConstraint[] = []
): Promise<T[]> {
  const ref = collection(db, path);
  const q = query(ref, ...constraints);
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({
    ...normalizeTimestamps<Record<string, unknown>>(d.data()),
    id: d.id,
  })) as T[];
}

export async function getDocumentOnce<T>(path: string): Promise<T | null> {
  const ref = doc(db, path);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return {
    ...normalizeTimestamps<Record<string, unknown>>(snap.data()),
    id: snap.id,
  } as T;
}

export async function addDocument(
  path: string,
  data: Record<string, unknown>
): Promise<string> {
  const ref = collection(db, path);
  const docRef = await addDoc(ref, {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateDocument(
  path: string,
  data: Record<string, unknown>
): Promise<void> {
  const ref = doc(db, path);
  await updateDoc(ref, {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteDocument(path: string): Promise<void> {
  const ref = doc(db, path);
  await deleteDoc(ref);
}
