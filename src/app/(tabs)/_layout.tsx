import { Redirect, Tabs } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { Platform } from 'react-native';
import { TabBar } from '../../components/TabBar';
import { FloatingTabBarContext } from '../../components/TabChrome';
import { useStore } from '../../data/store';
import { useTheme } from '../../theme/ThemeProvider';

export default function TabsLayout() {
  const { state } = useStore();
  const { colors } = useTheme();
  if (!state.user) return <Redirect href="/welcome" />;

  // iOS: the system tab bar, which is Liquid Glass on iOS 26+ (and a standard
  // opaque bar on older iOS). Screens pad themselves via FloatingTabBarContext,
  // so automatic content insets are turned off to avoid double padding.
  if (Platform.OS === 'ios') {
    return (
      <FloatingTabBarContext.Provider value="native">
        <NativeTabs tintColor={colors.primary} disableTransparentOnScrollEdge>
          <NativeTabs.Trigger name="index" disableAutomaticContentInsets>
            <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} />
            <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
          </NativeTabs.Trigger>
          <NativeTabs.Trigger name="goals" disableAutomaticContentInsets>
            <NativeTabs.Trigger.Icon sf="target" />
            <NativeTabs.Trigger.Label>Goals</NativeTabs.Trigger.Label>
          </NativeTabs.Trigger>
          <NativeTabs.Trigger name="path" disableAutomaticContentInsets>
            <NativeTabs.Trigger.Icon
              sf={{ default: 'point.topleft.down.to.point.bottomright.curvepath', selected: 'point.topleft.down.to.point.bottomright.curvepath.fill' }}
            />
            <NativeTabs.Trigger.Label>Path</NativeTabs.Trigger.Label>
          </NativeTabs.Trigger>
          <NativeTabs.Trigger name="journal" disableAutomaticContentInsets>
            <NativeTabs.Trigger.Icon sf={{ default: 'book', selected: 'book.fill' }} />
            <NativeTabs.Trigger.Label>Journal</NativeTabs.Trigger.Label>
          </NativeTabs.Trigger>
          <NativeTabs.Trigger name="me" disableAutomaticContentInsets>
            <NativeTabs.Trigger.Icon sf={{ default: 'person', selected: 'person.fill' }} />
            <NativeTabs.Trigger.Label>Me</NativeTabs.Trigger.Label>
          </NativeTabs.Trigger>
        </NativeTabs>
      </FloatingTabBarContext.Provider>
    );
  }

  // Android + web: our floating glass bar (TabBar.tsx).
  return (
    <FloatingTabBarContext.Provider value="custom">
      <Tabs
        tabBar={(props) => <TabBar {...(props as unknown as Parameters<typeof TabBar>[0])} />}
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}
      >
        <Tabs.Screen name="index" options={{ title: 'Home' }} />
        <Tabs.Screen name="goals" options={{ title: 'Goals' }} />
        <Tabs.Screen name="path" options={{ title: 'Path' }} />
        <Tabs.Screen name="journal" options={{ title: 'Journal' }} />
        <Tabs.Screen name="me" options={{ title: 'Me' }} />
      </Tabs>
    </FloatingTabBarContext.Provider>
  );
}
