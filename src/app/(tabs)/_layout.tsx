import { Redirect, Tabs } from 'expo-router';
import { TabBar } from '../../components/TabBar';
import { useStore } from '../../data/store';
import { useTheme } from '../../theme/ThemeProvider';

export default function TabsLayout() {
  const { state } = useStore();
  const { colors } = useTheme();
  if (!state.user) return <Redirect href="/welcome" />;
  return (
    <Tabs
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      tabBar={(props) => <TabBar {...(props as any)} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="goals" options={{ title: 'Goals' }} />
      <Tabs.Screen name="path" options={{ title: 'Path' }} />
      <Tabs.Screen name="journal" options={{ title: 'Journal' }} />
      <Tabs.Screen name="me" options={{ title: 'Me' }} />
    </Tabs>
  );
}
