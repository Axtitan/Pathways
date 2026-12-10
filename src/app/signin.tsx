import { goBack } from '../lib/nav';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Field } from '../components/Field';
import { Logo } from '../components/Logo';
import { Button, Card, IconButton, Screen, Segmented, T } from '../components/ui';
import { useStore } from '../data/store';
import { firebaseEnabled, signIn, signUp } from '../lib/cloud';
import { useTheme } from '../theme/ThemeProvider';
import { alpha } from '../theme/tokens';

export default function SignIn() {
  const { colors, cat } = useTheme();
  const { state, cloudUser } = useStore();
  const [mode, setMode] = useState<'signin' | 'signup'>(state.user ? 'signup' : 'signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      if (mode === 'signup') await signUp(email.trim(), password);
      else await signIn(email.trim(), password);
      router.replace(state.user ? '/(tabs)/me' : '/');
    } catch (e) {
      const code = (e as { code?: string }).code ?? '';
      setError(
        code.includes('invalid-credential') || code.includes('wrong-password')
          ? 'That email and password don’t match.'
          : code.includes('email-already-in-use')
            ? 'That email already has an account. Try signing in.'
            : code.includes('weak-password')
              ? 'Use at least 6 characters for your password.'
              : (e as Error).message,
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <IconButton icon="x" label="Close" onPress={() => goBack('/(tabs)/me')} />
      <View style={{ alignItems: 'center', gap: 12 }}>
        <Logo size={72} />
        <T v="display" center accessibilityRole="header">
          {cloudUser ? 'You’re backed up' : mode === 'signin' ? 'Welcome back' : 'Back up your progress'}
        </T>
        <T c="muted" center>
          {cloudUser ? `Signed in as ${cloudUser.email}` : 'Keep your goals, journal and streak safe across devices.'}
        </T>
      </View>

      {!firebaseEnabled ? (
        <Card borderColor={alpha(cat.sky, 0.55)} style={{ gap: 8, borderWidth: 1.5, borderStyle: 'dashed', backgroundColor: colors.surface }}>
          <T v="bodyStrong">Cloud accounts are coming soon</T>
          <T v="label" c="muted">
            For now, everything is saved privately on this device. {state.user ? '' : 'Start fresh and your progress will be here when you come back.'}
          </T>
          {!state.user ? <Button label="Start fresh" onPress={() => router.replace('/onboarding')} style={{ marginTop: 6 }} /> : null}
        </Card>
      ) : cloudUser ? (
        <Button label="Done" icon={null} onPress={() => goBack('/(tabs)/me')} />
      ) : (
        <>
          <Segmented
            options={[
              { key: 'signin', label: 'Sign in' },
              { key: 'signup', label: 'Create account' },
            ]}
            value={mode}
            onChange={setMode}
          />
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} />
          {error ? (
            <T v="label" color={cat.coral}>
              {error}
            </T>
          ) : null}
          <Button label={busy ? 'One sec…' : mode === 'signin' ? 'Sign in' : 'Create account'} disabled={busy || !email.includes('@') || password.length < 6} onPress={submit} />
          <T v="caption" c="muted" center>
            We only use your email to sign you in. Ages 13+.
          </T>
        </>
      )}
    </Screen>
  );
}
