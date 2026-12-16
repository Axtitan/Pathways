// Cloud sync + auth + storage + analytics. Every function is a safe no-op when
// Firebase is not configured, so screens can call them unconditionally.
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  GoogleAuthProvider,
  OAuthProvider,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as fbSignOut,
  type User as FbUser,
} from 'firebase/auth';
import { Platform } from 'react-native';
import { addDoc, collection, deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { deleteObject, getDownloadURL, listAll, ref, uploadBytes } from 'firebase/storage';
import type { AppState } from '../data/types';
import { firebaseEnabled, getFirebase } from './firebase';

export { firebaseEnabled };

/** Minimum password length enforced in UI and matched in Firebase Auth policy. */
export const MIN_PASSWORD_LENGTH = 10;

export const googleClientIds = {
  web: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || undefined,
  ios: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || undefined,
  android: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || undefined,
};

export const googleNativeConfigured = Boolean(
  Platform.OS === 'ios'
    ? googleClientIds.ios
    : Platform.OS === 'android'
      ? googleClientIds.android
      : googleClientIds.web,
);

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
  const cred = await createUserWithEmailAndPassword(fb.auth, email, password);
  // Best-effort verification email; users can resend from the sign-in screen.
  await sendEmailVerification(cred.user).catch(() => {});
  return cred.user;
}

export async function signIn(email: string, password: string) {
  const fb = getFirebase();
  if (!fb) throw new Error('Cloud accounts are not set up yet.');
  return (await signInWithEmailAndPassword(fb.auth, email, password)).user;
}

export async function resetPassword(email: string) {
  const fb = getFirebase();
  if (!fb) throw new Error('Cloud accounts are not set up yet.');
  await sendPasswordResetEmail(fb.auth, email);
}

export async function resendVerificationEmail() {
  const fb = getFirebase();
  if (!fb || !fb.auth.currentUser) throw new Error('Not signed in.');
  await sendEmailVerification(fb.auth.currentUser);
}

export async function refreshAuthUser() {
  const fb = getFirebase();
  if (!fb || !fb.auth.currentUser) return null;
  await reload(fb.auth.currentUser);
  return fb.auth.currentUser;
}

/** Thrown when Google sign-in can't run yet; screens show a friendly note instead. */
export class GoogleNotReady extends Error {
  constructor() {
    super('Google sign-in isn’t switched on yet.');
    this.name = 'GoogleNotReady';
  }
}

/** Thrown when Apple sign-in isn't available on the current platform/device. */
export class AppleNotReady extends Error {
  constructor() {
    super('Sign in with Apple isn’t available on this device.');
    this.name = 'AppleNotReady';
  }
}

/** Thrown when Firebase Auth requires a fresh sign-in before a sensitive action. */
export class RequiresRecentLogin extends Error {
  constructor() {
    super('For your security, please sign out and sign back in before deleting your account.');
    this.name = 'RequiresRecentLogin';
  }
}

/** Web Google sign-in via popup. Native uses `signInWithGoogleIdToken` with `useGoogleAuth`. */
export async function signInWithGoogle() {
  const fb = getFirebase();
  if (!fb || Platform.OS !== 'web') throw new GoogleNotReady();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return (await signInWithPopup(fb.auth, provider)).user;
}

/** Native/web Google sign-in from an OAuth ID token (e.g. `expo-auth-session`). */
export async function signInWithGoogleIdToken(idToken: string) {
  const fb = getFirebase();
  if (!fb) throw new GoogleNotReady();
  return (await signInWithCredential(fb.auth, GoogleAuthProvider.credential(idToken))).user;
}

/**
 * Continue with Apple.
 * iOS: native Apple Authentication sheet with a SHA-256 hashed nonce via `expo-crypto`.
 * Web: Firebase OAuth popup for `apple.com`.
 */
export async function signInWithApple() {
  const fb = getFirebase();
  if (!fb) throw new AppleNotReady();

  if (Platform.OS === 'web') {
    const provider = new OAuthProvider('apple.com');
    provider.addScope('email');
    provider.addScope('name');
    return (await signInWithPopup(fb.auth, provider)).user;
  }

  if (Platform.OS !== 'ios' || !(await AppleAuthentication.isAvailableAsync())) {
    throw new AppleNotReady();
  }

  const rawNonce = Crypto.randomUUID();
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
  const appleCred = await AppleAuthentication.signInAsync({
    requestedScopes: [
      AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
      AppleAuthentication.AppleAuthenticationScope.EMAIL,
    ],
    nonce: hashedNonce,
  });

  if (!appleCred.identityToken) {
    throw new Error('Apple didn’t return a sign-in token. Please try again.');
  }

  const provider = new OAuthProvider('apple.com');
  const credential = provider.credential({ idToken: appleCred.identityToken, rawNonce });
  return (await signInWithCredential(fb.auth, credential)).user;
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

/** Deletes all files under `users/{uid}` in Firebase Storage. */
async function deleteUserStorage(uid: string) {
  const fb = getFirebase();
  if (!fb) return;
  const folder = ref(fb.storage, `users/${uid}`);
  const listing = await listAll(folder);
  await Promise.all([
    ...listing.items.map((item) => deleteObject(item)),
    ...listing.prefixes.map(async (prefix) => {
      const nested = await listAll(prefix);
      await Promise.all(nested.items.map((item) => deleteObject(item)));
    }),
  ]);
}

/** Upload a private user file under `users/{uid}/{path}`. */
export async function uploadUserFile(uid: string, path: string, data: Blob | Uint8Array | ArrayBuffer, contentType: string) {
  const fb = getFirebase();
  if (!fb) throw new Error('Cloud storage is not set up yet.');
  const target = ref(fb.storage, `users/${uid}/${path}`);
  await uploadBytes(target, data, { contentType });
  return getDownloadURL(target);
}

export async function getUserFileUrl(uid: string, path: string) {
  const fb = getFirebase();
  if (!fb) return null;
  return getDownloadURL(ref(fb.storage, `users/${uid}/${path}`));
}

export async function deleteUserFile(uid: string, path: string) {
  const fb = getFirebase();
  if (!fb) return;
  await deleteObject(ref(fb.storage, `users/${uid}/${path}`));
}

/**
 * Deletes the signed-in user's cloud data (Storage files + Firestore doc)
 * and removes their Firebase Auth account (GDPR Art. 17 / App Store 5.1.1(v)).
 */
export async function deleteAccount() {
  const fb = getFirebase();
  if (!fb || !fb.auth.currentUser) return;
  const user = fb.auth.currentUser;
  const uid = user.uid;

  // Delete cloud data first while still authenticated.
  await deleteUserStorage(uid).catch(() => {});
  await deleteDoc(doc(fb.db, 'users', uid)).catch(() => {});

  try {
    await deleteUser(user);
  } catch (e) {
    const code = (e as { code?: string }).code ?? '';
    if (code.includes('requires-recent-login')) {
      throw new RequiresRecentLogin();
    }
    throw e;
  }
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
  | 'pathway_created'
  | 'checkpoints_planned'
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
