import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { alpha } from '../theme/tokens';
import { Icon, type IconName } from './Icon';
import { MAX_WIDTH, T, tap } from './ui';

export const tabs: { name: string; label: string; icon: IconName }[] = [
  { name: 'index', label: 'Home', icon: 'home' },
  { name: 'goals', label: 'Goals', icon: 'target' },
  { name: 'path', label: 'Path', icon: 'route' },
  { name: 'journal', label: 'Journal', icon: 'book' },
  { name: 'me', label: 'Me', icon: 'user' },
];

type Emit = (e: { type: 'tabPress'; target: string; canPreventDefault: true }) => { defaultPrevented: boolean };

/**
 * expo-router 58 passes `emitter` + `navigateToTab(key)` to custom tab bars;
 * older React Navigation passed `navigation`. Support both.
 */
type Props = {
  state: { index: number; routes: { key: string; name: string }[] };
  emitter?: { emit: Emit };
  navigateToTab?: (key: string) => void;
  navigation?: { emit: Emit; navigate: (name: string) => void };
};

/** Sticky bottom navigation from the Figma "Tab Bar" component. */
export function TabBar({ state, emitter, navigateToTab, navigation }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, 12), paddingTop: 10 }}>
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' }}>
        {state.routes.map((route, i) => {
          const tab = tabs.find((t) => t.name === route.name);
          if (!tab) return null;
          const focused = state.index === i;
          const fg = focused ? colors.primary : colors.muted;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: focused }}
              onPress={() => {
                const e = (emitter ?? navigation)?.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !e?.defaultPrevented) {
                  tap();
                  if (navigateToTab) navigateToTab(route.key);
                  else navigation?.navigate(route.name);
                }
              }}
              style={{ alignItems: 'center', gap: 4, minWidth: 56 }}
            >
              <View style={{ paddingHorizontal: 16, paddingVertical: 4, borderRadius: 99, backgroundColor: focused ? alpha(colors.primary, 0.16) : 'transparent' }}>
                <Icon name={tab.icon} size={22} color={fg} />
              </View>
              <T v="caption" color={fg}>
                {tab.label}
              </T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
