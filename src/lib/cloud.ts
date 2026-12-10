// Cloud sync + auth + analytics. Every function is a safe no-op when Firebase
// is not configured, so screens can call them unconditionally.
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  type User as FbUser,
} from 'firebase/auth';
import { Platform } from 'react-native';
import { addDoc, collection, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import type { AppState } from '../data/types';
import { firebaseEnabled, getFirebase } from './firebase';

export { firebaseEnabled };

export function onAuthChange(cb: (u: FbUser | null) => void) {
  const fb = getFirebase();
  if (!fb) {
    cb(null);
    return () => {};
  }
  return onAuthStateChanged(fb.auth, cb);
}

export async function signUp(email: string, password: string) {
  const fb = getFirebase();
  if (!fb) throw new Error('Cloud accounts are not set up yet.');
  return (await createUserWithEmailAndPassword(fb.auth, email, password)).user;
}

export async function signIn(email: string, password: string) {
  const fb = getFirebase();
  if (!fb) throw new Error('Cloud accounts are not set up yet.');
  return (await signInWithEmailAndPassword(fb.auth, email, password)).user;
}

/** Thrown when Google sign-in can't run yet; screens show a friendly note instead. */
export class GoogleNotReady extends Error {
  constructor() {
    super('Google sign-in isn’t switched on yet.');
    this.name = 'GoogleNotReady';
  }
}

/**
 * Continue with Google.
 *
 * Web: Firebase's Google popup. Works as soon as Firebase is configured and
 * Google is enabled under Authentication → Sign-in method.
 *
 * iOS/Android: not wired yet. To finish it, create OAuth client IDs in Google
 * Cloud, get an ID token on the device (expo-auth-session's Google provider, or
 * @react-native-google-signin in a development build), then call
 * signInWithCredential(auth, GoogleAuthProvider.credential(idToken)).
 */
export async function signInWithGoogle() {
  const fb = getFirebase();
  if (!fb || Platform.OS !== 'web') throw new GoogleNotReady();
  return (await signInWithPopup(fb.auth, new GoogleAuthProvider())).user;
}

export async function signOut() {
  const fb = getFirebase();
  if (fb) await fbSignOut(fb.auth);
}

/** Stores the whole local state under users/{uid}. Minimal personal data: first name, age range, email. */
export async function pushState(uid: string, state: AppState) {
  const fb = getFirebase();
  if (!fb) return;
  await setDoc(doc(fb.db, 'users', uid), { ...state, updatedAt: serverTimestamp() });
}

/** Returns the raw document. It's untrusted: callers must run it through `parseState`. */
export async function pullState(uid: string): Promise<unknown> {
  const fb = getFirebase();
  if (!fb) return null;
  const snap = await getDoc(doc(fb.db, 'users', uid));
  return snap.exists() ? snap.data() : null;
}

export type FeedbackInput = { kind: 'idea' | 'bug' | 'love'; rating: number; message: string };

/**
 * `id` is generated once per submission on the device and used as the document
 * id, so a retried request writes the same document instead of a duplicate.
 */
export async function sendFeedback(id: string, input: FeedbackInput) {
  const fb = getFirebase();
  if (!fb) return false;
  // Anonymous by design: no user id or email is attached.
  await setDoc(doc(fb.db, 'feedback', id), { ...input, createdAt: serverTimestamp() });
  return true;
}

/** Success metrics from the brief: DAU, goals created vs completed, spark/pathway engagement, feedback. */
export type MetricEvent =
  | 'app_open'
  | 'spark_viewed'
  | 'spark_swiped'
  | 'spark_liked'
  | 'goal_created'
  | 'goal_completed'
  | 'pathway_step_completed'
  | 'journal_entry_saved'
  | 'feedback_sent'
  | 'onboarding_completed';

export function track(event: MetricEvent, props: Record<string, string | number | boolean> = {}) {
  const fb = getFirebase();
  if (!fb) {
    if (__DEV__) console.log('[metric]', event, props);
    return;
  }
  addDoc(collection(fb.db, 'events'), { event, ...props, at: serverTimestamp() }).catch(() => {});
}
