// Import each weight from its own entry point: the package index pulls in
// all 18 Nunito files (~1.8 MB), but the app only uses these four.
import { Nunito_400Regular } from '@expo-google-fonts/nunito/400Regular';
import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { Nunito_900Black } from '@expo-google-fonts/nunito/900Black';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
import { SplashAnimation } from '../components/SplashAnimation';
import { setHapticsEnabled } from '../components/ui';
import { StoreProvider, useStore } from '../data/store';
import { syncDailyReminder } from '../lib/reminders';
import { ThemeProvider, useTheme } from '../theme/ThemeProvider';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

function Navigator() {
  const { colors, mode } = useTheme();
  const { ready, state } = useStore();
  const { reminders, reminderHour, reminderMinute } = state.settings;
  // The launch animation plays once per app start, after the saved theme has loaded.
  const [splashDone, setSplashDone] = useState(false);
  const finishSplash = useCallback(() => setSplashDone(true), []);

  useEffect(() => setHapticsEnabled(state.settings.haptics), [state.settings.haptics]);

  useEffect(() => {
    if (ready) syncDailyReminder(reminders && !!state.user, reminderHour, reminderMinute).catch(() => {});
  }, [ready, reminders, reminderHour, reminderMinute, state.user]);

  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'fade_from_bottom' }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="signin" options={{ presentation: 'modal' }} />
        <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        <Stack.Screen name="goal/edit" options={{ presentation: 'modal' }} />
        {/* The sheet animates itself (slide + backdrop), so the navigator adds no transition. */}
        <Stack.Screen name="feedback" options={{ presentation: 'transparentModal', animation: 'none' }} />
        <Stack.Screen name="celebrate" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="privacy" options={{ presentation: 'modal' }} />
        {/* A regular push, so iOS gives the swipe-from-the-edge back gesture. */}
        <Stack.Screen name="settings" options={{ animation: 'slide_from_right', gestureEnabled: true }} />
      </Stack>
      {splashDone ? null : <SplashAnimation onDone={finishSplash} />}
    </View>
  );
}

function Themed() {
  const { state } = useStore();
  return (
    <ThemeProvider name={state.settings.theme} mode={state.settings.mode}>
      <Navigator />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const [loaded] = useFonts({ Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold, Nunito_900Black });
  if (!loaded) return <View style={{ flex: 1, backgroundColor: '#0A1A12' }} />;
  return (
    <SafeAreaProvider style={{ flex: 1, backgroundColor: '#0A1A12' }}>
      <StoreProvider>
        <Themed />
      </StoreProvider>
    </SafeAreaProvider>
  );
}
