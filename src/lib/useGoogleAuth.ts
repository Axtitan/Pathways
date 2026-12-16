import type { User as FbUser } from 'firebase/auth';
import { Platform } from 'react-native';
import {
  firebaseEnabled,
  googleClientIds,
  GoogleNotReady,
  signInWithGoogle,
  signInWithGoogleIdToken,
} from './cloud';

type NativeGoogleSigninModule = typeof import('@react-native-google-signin/google-signin');

let configured = false;

function getNativeGoogleSignin(): NativeGoogleSigninModule | null {
  if (Platform.OS === 'web') return null;
  try {
    // Loaded lazily so web bundles never touch the native module.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('@react-native-google-signin/google-signin') as NativeGoogleSigninModule;
  } catch {
    return null;
  }
}

/**
 * Cross-platform Google Sign-In hook.
 * - Web: Firebase's popup flow (`signInWithGoogle`).
 * - iOS/Android: Native Google Sign-In sheet via `@react-native-google-signin/google-signin`
 *   (no browser opens), then exchanges the ID token with Firebase via `signInWithCredential`.
 */
export function useGoogleAuth() {
  const signIn = async (): Promise<FbUser> => {
    if (!firebaseEnabled) throw new GoogleNotReady();

    if (Platform.OS === 'web') {
      return signInWithGoogle();
    }

    if (!googleClientIds.web) {
      throw new GoogleNotReady();
    }

    const mod = getNativeGoogleSignin();
    if (!mod) throw new GoogleNotReady();

    const { GoogleSignin, isCancelledResponse, isErrorWithCode, statusCodes } = mod;

    if (!configured) {
      GoogleSignin.configure({
        webClientId: googleClientIds.web,
        iosClientId: googleClientIds.ios,
      });
      configured = true;
    }

    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      // Clear any cached native Google session so the account picker always lets the user choose/switch accounts.
      await GoogleSignin.signOut().catch(() => {});
      const res = await GoogleSignin.signIn();

      if (isCancelledResponse(res)) {
        const err = new Error('Sign-in was closed before it finished.') as Error & { code?: string };
        err.code = 'auth/popup-closed-by-user';
        throw err;
      }

      const idToken = res.data?.idToken;
      if (!idToken) {
        throw new Error('Google didn’t return a sign-in token. Try again, or use email.');
      }

      return await signInWithGoogleIdToken(idToken);
    } catch (e) {
      if (isErrorWithCode(e) && e.code === statusCodes.SIGN_IN_CANCELLED) {
        const err = new Error('Sign-in was closed before it finished.') as Error & { code?: string };
        err.code = 'auth/popup-closed-by-user';
        throw err;
      }
      if (isErrorWithCode(e) && e.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new Error('Google Play Services is unavailable or outdated on this device.');
      }
      throw e;
    }
  };

  return { signInWithGoogle: signIn };
}
