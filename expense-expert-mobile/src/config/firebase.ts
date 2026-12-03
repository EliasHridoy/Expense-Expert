import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp, FirebaseApp } from 'firebase/app';
import {
  Auth,
  connectAuthEmulator,
  getAuth,
  initializeAuth,
  // @ts-expect-error getReactNativePersistence is exported in RN bundle of firebase/auth
  getReactNativePersistence,
} from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore, Firestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || 'AIzaSyBoy87DRqSspwHhxsB6BKgVeDNcxJdXy-w',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || 'expense-expert-d155a.firebaseapp.com',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || 'expense-expert-d155a',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || 'expense-expert-d155a.firebasestorage.app',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '324719342364',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '1:324719342364:web:ebc95f68dc800dede140d9',
  measurementId: process.env.EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID || 'G-7FG0N551WW',
};

const app: FirebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

let auth: Auth;
if (Platform.OS === 'web') {
  auth = getAuth(app);
} else {
  try {
    auth = initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } catch {
    auth = getAuth(app);
  }
}

const db: Firestore = getFirestore(app);

const globalForEmulators = globalThis as typeof globalThis & {
  __FIREBASE_EMULATORS_CONNECTED__?: boolean;
};

if (
  process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS === 'true' &&
  !globalForEmulators.__FIREBASE_EMULATORS_CONNECTED__
) {
  const authUrl = process.env.EXPO_PUBLIC_AUTH_EMULATOR_URL || 'http://127.0.0.1:9099';
  const firestoreHost = process.env.EXPO_PUBLIC_FIRESTORE_EMULATOR_HOST || '127.0.0.1';
  const firestorePort = Number(process.env.EXPO_PUBLIC_FIRESTORE_EMULATOR_PORT || 8080);

  connectAuthEmulator(auth, authUrl, { disableWarnings: true });
  connectFirestoreEmulator(db, firestoreHost, firestorePort);
  globalForEmulators.__FIREBASE_EMULATORS_CONNECTED__ = true;
}

export { app, auth, db };
