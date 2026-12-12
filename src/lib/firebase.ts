// Firebase is optional. The app is local-first and works fully offline.
// Add EXPO_PUBLIC_FIREBASE_* values to .env (see .env.example) to turn on
// accounts (Auth), cloud sync (Firestore), and file storage (Storage).
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, initializeAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';

const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

export const firebaseEnabled = Boolean(config.apiKey && config.projectId && config.appId);

let app: FirebaseApp | undefined;
let auth: Auth | undefined;
let db: Firestore | undefined;
let storage: FirebaseStorage | undefined;

function nativePersistence() {
  // getReactNativePersistence only exists in Firebase's React Native build,
  // which Metro picks on iOS/Android. It is not in the web type definitions.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod = require('firebase/auth') as { getReactNativePersistence?: (s: typeof AsyncStorage) => unknown };
  return mod.getReactNativePersistence?.(AsyncStorage);
}

export function getFirebase() {
  if (!firebaseEnabled) return null;
  if (!app) {
    app = getApps()[0] ?? initializeApp(config);
    if (Platform.OS === 'web') {
      auth = getAuth(app);
    } else {
      const persistence = nativePersistence();
      try {
        auth = persistence ? initializeAuth(app, { persistence: persistence as never }) : getAuth(app);
      } catch {
        auth = getAuth(app);
      }
    }
    db = getFirestore(app);
    storage = getStorage(app);
  }
  return { app: app!, auth: auth!, db: db!, storage: storage! };
}
