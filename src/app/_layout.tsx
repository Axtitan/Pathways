import {
  Nunito_400Regular,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/nunito';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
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

  useEffect(() => {
    if (ready) syncDailyReminder(reminders && !!state.user, reminderHour, reminderMinute).catch(() => {});
  }, [ready, reminders, reminderHour, reminderMinute, state.user]);

  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  return (
    <>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'fade_from_bottom' }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="signin" options={{ presentation: 'modal' }} />
        <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        <Stack.Screen name="goal/edit" options={{ presentation: 'modal' }} />
        <Stack.Screen name="feedback" options={{ presentation: 'transparentModal', animation: 'fade' }} />
        <Stack.Screen name="celebrate" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="privacy" options={{ presentation: 'modal' }} />
      </Stack>
    </>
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
  const [loaded] = useFonts({ Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold });
  if (!loaded) return <View style={{ flex: 1, backgroundColor: '#0A1A10' }} />;
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <Themed />
      </StoreProvider>
    </SafeAreaProvider>
  );
}
