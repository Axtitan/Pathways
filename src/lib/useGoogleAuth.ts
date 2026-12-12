import * as AuthSession from 'expo-auth-session';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import {
  firebaseEnabled,
  googleClientIds,
  googleNativeConfigured,
  GoogleNotReady,
  signInWithGoogle,
  signInWithGoogleIdToken,
} from './cloud';

WebBrowser.maybeCompleteAuthSession();

/**
 * Cross-platform Google Sign-In hook.
 * - Web: uses Firebase's popup flow directly (`signInWithGoogle`).
 * - iOS/Android: uses `expo-auth-session` to obtain an ID token and exchanges
 *   it with Firebase via `signInWithCredential`.
 */
export function useGoogleAuth() {
  const [, , promptAsync] = Google.useIdTokenAuthRequest({
    webClientId: googleClientIds.web,
    iosClientId: googleClientIds.ios,
    androidClientId: googleClientIds.android,
    redirectUri: AuthSession.makeRedirectUri({ scheme: 'pathways' }),
  });

  const signIn = async () => {
    if (!firebaseEnabled) throw new GoogleNotReady();
    if (Platform.OS === 'web') {
      return signInWithGoogle();
    }
    if (!googleNativeConfigured) {
      throw new GoogleNotReady();
    }
    const res = await promptAsync();
    if (res.type === 'cancel' || res.type === 'dismiss') {
      const err = new Error('Sign-in was closed before it finished.') as Error & { code?: string };
      err.code = 'auth/popup-closed-by-user';
      throw err;
    }
    if (res.type !== 'success') {
      throw new Error('Couldn’t reach Google just now. Try again, or use email.');
    }
    const idToken = res.params?.id_token;
    if (!idToken) {
      throw new Error('Google didn’t return a sign-in token. Try again, or use email.');
    }
    return signInWithGoogleIdToken(idToken);
  };

  return { signInWithGoogle: signIn };
}
