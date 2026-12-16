// Import each weight from its own entry point: the package index pulls in
// all 18 Nunito files (~1.8 MB), but the app only uses these four.
import { Nunito_400Regular } from '@expo-google-fonts/nunito/400Regular';
import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { Nunito_900Black } from '@expo-google-fonts/nunito/900Black';
import { useFonts } from 'expo-font';
import { router, Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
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

// Screens where a congratulations would interrupt: forms, onboarding, other celebrations.
const BUSY = ['/celebrate', '/milestone', '/onboarding', '/welcome', '/signin', '/feedback', '/goal', '/pathway', '/privacy'];

/** Opens the congratulations screen for a streak or patch once the person is somewhere calm. */
function CelebrationWatcher({ enabled }: { enabled: boolean }) {
  const pathname = usePathname();
  const { state, nextCelebration, takeCelebration } = useStore();
  const where = useRef(pathname);
  useEffect(() => {
    where.current = pathname;
  }, [pathname]);
  const busy = (p: string) => BUSY.some((b) => p === b || p.startsWith(b + '/'));

  useEffect(() => {
    if (!enabled || !state.user || busy(pathname)) return;
    const c = nextCelebration();
    if (!c) return;
    // A beat after the tap, so the action's own feedback lands first, and the
    // step celebration (if this action opens one) gets there before us.
    const t = setTimeout(() => {
      if (busy(where.current)) return;
      const item = takeCelebration(c.key);
      if (!item) return;
      router.push(
        item.kind === 'streak'
          ? { pathname: '/milestone', params: { kind: 'streak', days: String(item.days), from: item.from, badge: item.badge ?? '' } }
          : { pathname: '/milestone', params: { kind: 'badge', id: item.id, from: item.from } },
      );
    }, 900);
    return () => clearTimeout(t);
  }, [enabled, pathname, state, nextCelebration, takeCelebration]);
  return null;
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
        <Stack.Screen name="pathway/new" options={{ presentation: 'modal' }} />
        {/* The sheet animates itself (slide + backdrop), so the navigator adds no transition. */}
        <Stack.Screen name="feedback" options={{ presentation: 'transparentModal', animation: 'none' }} />
        <Stack.Screen name="celebrate" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="milestone" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="privacy" options={{ presentation: 'modal' }} />
        {/* A regular push, so iOS gives the swipe-from-the-edge back gesture. */}
        <Stack.Screen name="settings" options={{ animation: 'slide_from_right', gestureEnabled: true }} />
        <Stack.Screen name="patches" options={{ animation: 'slide_from_right', gestureEnabled: true }} />
      </Stack>
      <CelebrationWatcher enabled={splashDone} />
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

// The web build is served by a server (web.output "server", needed for the
// /api/coach route), but the app lives in the browser's storage. So the server
// sends only the background, and the browser renders everything after it loads:
// false on the server and while hydrating, true from then on.
const noop = () => () => {};
const useInBrowser = () => useSyncExternalStore(noop, () => true, () => false);

export default function RootLayout() {
  const inBrowser = useInBrowser();
  const [loaded] = useFonts({ Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold, Nunito_900Black });
  if (!loaded || !inBrowser) return <View style={{ flex: 1, backgroundColor: '#0A1A12' }} />;
  return (
    <SafeAreaProvider style={{ flex: 1, backgroundColor: '#0A1A12' }}>
      <StoreProvider>
        <Themed />
      </StoreProvider>
    </SafeAreaProvider>
  );
}
