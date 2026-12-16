import { goBack } from '../lib/nav';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { AppleButton, GoogleButton, OrDivider } from '../components/AuthButtons';
import { Field } from '../components/Field';
import { Icon } from '../components/Icon';
import { Logo } from '../components/Logo';
import { Button, Card, IconButton, Screen, Segmented, T, Tappable } from '../components/ui';
import { useStore } from '../data/store';
import {
  AppleNotReady,
  firebaseEnabled,
  GoogleNotReady,
  MIN_PASSWORD_LENGTH,
  resendVerificationEmail,
  resetPassword,
  signIn,
  signInWithApple,
  signOut,
  signUp,
} from '../lib/cloud';
import { useGoogleAuth } from '../lib/useGoogleAuth';
import { useTheme } from '../theme/ThemeProvider';
import { alpha } from '../theme/tokens';

export default function SignIn() {
  const { colors, cat } = useTheme();
  const { state, cloudUser, authHydrating, pendingMerge, resolveMerge, refreshCloudUser } = useStore();
  const { signInWithGoogle } = useGoogleAuth();
  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>(state.user ? 'signup' : 'signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [appleBusy, setAppleBusy] = useState(false);
  const [oauthNote, setOauthNote] = useState<string | null>(null);
  const [verifyBusy, setVerifyBusy] = useState(false);
  // Each sign-in attempt gets a number; the routing effect handles each one once.
  const [attempt, setAttempt] = useState(0);
  const handledAttempt = useRef(0);
  const hadUserOnMount = useRef(Boolean(state.user));
  const awaitAuth = () => setAttempt((n) => n + 1);

  // Route only after `onAuthChange` finishes loading cloud state so returning
  // users aren't bounced to /welcome, new users reach /onboarding, and merge
  // or email-verification screens stay visible.
  useEffect(() => {
    if (attempt === handledAttempt.current || !cloudUser || authHydrating) return;
    handledAttempt.current = attempt;
    if (pendingMerge || !cloudUser.emailVerified) return;
    if (router.canDismiss()) router.dismissAll();
    router.replace(state.user ? '/(tabs)/me' : '/onboarding');
  }, [attempt, cloudUser, authHydrating, pendingMerge, state.user]);

  const google = async (signOutFirst = false) => {
    setOauthNote(null);
    setGoogleBusy(true);
    try {
      if (signOutFirst) await signOut().catch(() => {});
      await signInWithGoogle();
      awaitAuth();
    } catch (e) {
      setOauthNote(
        e instanceof GoogleNotReady
          ? 'Google sign-in isn’t configured yet. Use email for now, or start fresh and back up later.'
          : (e as { code?: string }).code?.includes('popup-closed')
            ? 'Sign-in was closed before it finished.'
            : (e as Error).message || 'Couldn’t reach Google just now. Try again, or use email.',
      );
    } finally {
      setGoogleBusy(false);
    }
  };

  const apple = async () => {
    setOauthNote(null);
    setAppleBusy(true);
    try {
      await signInWithApple();
      awaitAuth();
    } catch (e) {
      const code = (e as { code?: string }).code ?? '';
      if (code === 'ERR_CANCELED' || code.includes('popup-closed')) {
        setOauthNote('Sign-in was closed before it finished.');
      } else {
        setOauthNote(
          e instanceof AppleNotReady
            ? 'Sign in with Apple isn’t available on this device. Use Google or email instead.'
            : (e as Error).message || 'Couldn’t sign in with Apple right now.',
        );
      }
    } finally {
      setAppleBusy(false);
    }
  };

  const submit = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === 'reset') {
        await resetPassword(email.trim());
        setNotice('Check your inbox for a password reset link.');
        return;
      }
      if (mode === 'signup') {
        await signUp(email.trim(), password);
        setNotice('Account created! We sent a verification link to your email.');
        return;
      }
      await signIn(email.trim(), password);
      awaitAuth();
    } catch (e) {
      const code = (e as { code?: string }).code ?? '';
      setError(
        code.includes('invalid-credential') || code.includes('wrong-password')
          ? 'That email and password don’t match.'
          : code.includes('email-already-in-use')
            ? 'That email already has an account. Try signing in.'
            : code.includes('weak-password')
              ? `Use at least ${MIN_PASSWORD_LENGTH} characters for your password.`
              : code.includes('invalid-email')
                ? 'Please enter a valid email address.'
                : (e as Error).message,
      );
    } finally {
      setBusy(false);
    }
  };

  const checkVerified = async () => {
    setVerifyBusy(true);
    setNotice(null);
    setError(null);
    try {
      const verified = await refreshCloudUser();
      if (verified) setNotice('Email verified — cloud backup is now on.');
      else setError('Not verified yet. Open the link in your email, then try again.');
    } finally {
      setVerifyBusy(false);
    }
  };

  const resendVerify = async () => {
    setVerifyBusy(true);
    setNotice(null);
    setError(null);
    try {
      await resendVerificationEmail();
      setNotice('Verification email sent again.');
    } catch (e) {
      setError((e as Error).message || 'Could not resend right now.');
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleMerge = (choice: 'local' | 'cloud' | 'merge') => {
    resolveMerge(choice);
    router.replace('/(tabs)/me');
  };

  const finishSignedIn = () => {
    if (state.user && hadUserOnMount.current) {
      goBack('/(tabs)/me');
      return;
    }
    if (router.canDismiss()) router.dismissAll();
    router.replace(state.user ? '/(tabs)/me' : '/onboarding');
  };

  const close = () => {
    if (state.user && !hadUserOnMount.current) {
      if (router.canDismiss()) router.dismissAll();
      router.replace('/(tabs)/me');
      return;
    }
    goBack('/(tabs)/me');
  };

  const showApple = Platform.OS === 'ios' || Platform.OS === 'web';

  return (
    <Screen>
      <IconButton icon="x" label="Close" onPress={close} />
      <View style={{ alignItems: 'center', gap: 12 }}>
        <Logo size={72} />
        <T v="display" center accessibilityRole="header">
          {pendingMerge
            ? 'Choose your data'
            : cloudUser
              ? cloudUser.emailVerified
                ? 'You’re backed up'
                : 'Verify your email'
              : mode === 'reset'
                ? 'Reset password'
                : mode === 'signin'
                  ? 'Welcome back'
                  : 'Back up your progress'}
        </T>
        <T c="muted" center>
          {pendingMerge
            ? 'We found progress on this device and in your account. Pick what to keep so nothing is lost.'
            : cloudUser
              ? `Signed in as ${cloudUser.email}`
              : mode === 'reset'
                ? 'Enter your email and we’ll send a link to reset your password.'
                : 'Keep your goals, journal and streak safe across devices.'}
        </T>
      </View>

      {pendingMerge ? (
        <Card style={{ gap: 12, padding: 18 }}>
          <T v="label" c="muted">
            On this device: {pendingMerge.local.goals.length} goals · {pendingMerge.local.journal.entries.length} entries
          </T>
          <T v="label" c="muted">
            In your account: {pendingMerge.cloud.goals.length} goals · {pendingMerge.cloud.journal.entries.length} entries
          </T>
          <Button label="Merge both (recommended)" icon="check" onPress={() => handleMerge('merge')} />
          <Button label="Keep this device’s data" variant="secondary" icon={null} onPress={() => handleMerge('local')} />
          <Button label="Use account backup" variant="secondary" icon={null} onPress={() => handleMerge('cloud')} />
        </Card>
      ) : cloudUser ? (
        <>
          {!cloudUser.emailVerified ? (
            <Card borderColor={alpha(cat.sky, 0.55)} style={{ gap: 12, borderWidth: 1.5, backgroundColor: colors.surface }}>
              <T v="bodyStrong">Confirm your email to turn on backup</T>
              <T v="label" c="muted">
                We sent a link to {cloudUser.email}. Cloud sync stays paused until your email is verified.
              </T>
              {notice ? <T v="label" color={cat.sky}>{notice}</T> : null}
              {error ? <T v="label" color={cat.coral}>{error}</T> : null}
              <Button label={verifyBusy ? 'Checking…' : 'I’ve verified my email'} disabled={verifyBusy} onPress={checkVerified} />
              <Button label="Resend link" variant="secondary" icon={null} disabled={verifyBusy} onPress={resendVerify} />
            </Card>
          ) : null}
          <Button
            label={authHydrating ? 'One sec…' : state.user ? 'Done' : 'Continue setup'}
            icon={null}
            disabled={authHydrating}
            onPress={finishSignedIn}
          />
          <GoogleButton label="Switch Google account" onPress={() => google(true)} busy={googleBusy} />
          <Button
            label="Sign out"
            variant="secondary"
            icon="logout"
            onPress={() => signOut().catch(() => {})}
          />
        </>
      ) : (
        <>
          <View style={{ gap: 10 }}>
            <GoogleButton onPress={() => google()} busy={googleBusy} />
            {showApple ? <AppleButton onPress={apple} busy={appleBusy} /> : null}
          </View>
          {oauthNote ? (
            <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', gap: 10, padding: 14, borderRadius: 18, backgroundColor: alpha(cat.sky, 0.12), borderWidth: 1, borderColor: alpha(cat.sky, 0.35) }}>
              <Icon name="info" size={18} color={cat.sky} />
              <T v="label" style={{ flex: 1 }}>
                {oauthNote}
              </T>
            </View>
          ) : null}
          <OrDivider />

          {!firebaseEnabled ? (
            <Card borderColor={alpha(cat.sky, 0.55)} style={{ gap: 8, borderWidth: 1.5, borderStyle: 'dashed', backgroundColor: colors.surface }}>
              <T v="bodyStrong">Cloud accounts are coming soon</T>
              <T v="label" c="muted">
                For now, everything is saved privately on this device. {state.user ? '' : 'Start fresh and your progress will be here when you come back.'}
              </T>
              {!state.user ? <Button label="Start fresh" onPress={() => router.replace('/onboarding')} style={{ marginTop: 6 }} /> : null}
            </Card>
          ) : (
            <>
              {mode === 'reset' || !state.user ? null : (
                <Segmented
                  options={[
                    { key: 'signin', label: 'Sign in' },
                    { key: 'signup', label: 'Create account' },
                  ]}
                  value={mode}
                  onChange={(m) => {
                    setMode(m);
                    setError(null);
                    setNotice(null);
                  }}
                />
              )}
              <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
              {mode === 'reset' ? null : (
                <Field
                  label={mode === 'signup' ? `Password (${MIN_PASSWORD_LENGTH}+ characters)` : 'Password'}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                />
              )}
              {notice ? (
                <T v="label" color={cat.sky}>
                  {notice}
                </T>
              ) : null}
              {error ? (
                <T v="label" color={cat.coral}>
                  {error}
                </T>
              ) : null}
              <Button
                label={
                  busy
                    ? 'One sec…'
                    : mode === 'reset'
                      ? 'Send reset link'
                      : mode === 'signin'
                        ? 'Sign in'
                        : 'Create account'
                }
                disabled={
                  busy ||
                  !email.includes('@') ||
                  (mode === 'signup'
                    ? password.length < MIN_PASSWORD_LENGTH
                    : mode === 'signin'
                      ? password.length < 1
                      : false)
                }
                onPress={submit}
              />
              <Tappable
                onPress={() => {
                  setMode(mode === 'reset' ? 'signin' : 'reset');
                  setError(null);
                  setNotice(null);
                }}
                accessibilityLabel={mode === 'reset' ? 'Back to sign in' : 'Forgot password?'}
                style={{ alignSelf: 'center', paddingVertical: 6 }}
              >
                <T v="label" c="muted">
                  {mode === 'reset' ? 'Back to sign in' : 'Forgot password?'}
                </T>
              </Tappable>
              {!state.user && mode !== 'reset' ? (
                <Tappable
                  onPress={() => {
                    if (router.canDismiss()) router.dismissAll();
                    router.replace('/onboarding');
                  }}
                  accessibilityLabel="New here? Get started"
                  style={{ alignSelf: 'center', paddingVertical: 6 }}
                >
                  <T v="label" c="muted">
                    New here? <T v="label" color={cat.sky}>Get started</T>
                  </T>
                </Tappable>
              ) : null}
              <T v="caption" c="muted" center>
                We only use your email to sign you in. Ages 13+.
              </T>
            </>
          )}
        </>
      )}
    </Screen>
  );
}
