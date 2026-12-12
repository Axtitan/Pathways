import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Animated, Keyboard, PanResponder, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { alpha } from '../theme/tokens';
import { Icon, type IconName } from './Icon';
import { TAB_BAR_HEIGHT, tabBarOffset } from './TabChrome';
import { T, tap } from './ui';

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

const native = Platform.OS !== 'web';
const SIDE = 16; // gap between the bar and the screen edges
const PAD = 5; // gap between the bar's rim and the lens
const MAX_BAR = 440;
const LENS_H = TAB_BAR_HEIGHT - PAD * 2 - 2;

/** Android leaves the bar sitting on top of the keyboard; step aside while typing. */
function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', () => setOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}

function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(setReduce)
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => sub.remove();
  }, []);
  return reduce;
}

/**
 * Android + web: a floating glass capsule. One tinted lens slides to the
 * selected tab, stretching on the way like a droplet; dragging along the bar
 * carries the lens with your finger and opens the tab you let go on.
 *
 * The lens is a single view that is always mounted and only ever moves by
 * transform. Giving each tab its own pill and toggling its background let
 * Android redraw the pill without its rounded corners.
 */
export function TabBar({ state, emitter, navigateToTab, navigation }: Props) {
  const { colors, mode } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const keyboardOpen = useKeyboardOpen();
  const reduce = useReduceMotion();
  const dark = mode === 'dark';

  const count = state.routes.length;
  const barW = Math.min(screenW - SIDE * 2, MAX_BAR);
  const slot = (barW - PAD * 2 - 2) / count;
  const laneLeft = (screenW - barW) / 2 + PAD + 1;

  const [pos] = useState(() => new Animated.Value(state.index)); // in tabs, e.g. 1.5
  const [stretch] = useState(() => new Animated.Value(0));
  const [lift] = useState(() => new Animated.Value(0));
  const [hover, setHover] = useState<number | null>(null); // tab under the finger while dragging

  const settle = useCallback(
    (to: number) => {
      if (reduce) {
        pos.setValue(to);
        return;
      }
      Animated.spring(pos, { toValue: to, stiffness: 260, damping: 24, mass: 0.9, useNativeDriver: native }).start();
    },
    [pos, reduce],
  );

  useEffect(() => {
    settle(state.index);
    if (reduce) return;
    Animated.sequence([
      Animated.timing(stretch, { toValue: 1, duration: 110, useNativeDriver: native }),
      Animated.spring(stretch, { toValue: 0, stiffness: 240, damping: 14, mass: 0.8, useNativeDriver: native }),
    ]).start();
  }, [state.index, settle, stretch, reduce]);

  const select = useCallback(
    (i: number) => {
      const route = state.routes[i];
      const e = (emitter ?? navigation)?.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (i === state.index || e?.defaultPrevented) {
        settle(state.index);
        return;
      }
      if (navigateToTab) navigateToTab(route.key);
      else navigation?.navigate(route.name);
    },
    [state, emitter, navigateToTab, navigation, settle],
  );

  const pan = useMemo(() => {
    const at = (x: number) => Math.max(0, Math.min(count - 1, (x - laneLeft) / slot - 0.5));
    const raise = (v: number) => Animated.spring(lift, { toValue: v, speed: 30, bounciness: 8, useNativeDriver: native }).start();
    const drop = () => {
      raise(0);
      setHover(null);
    };
    return PanResponder.create({
      // Taps stay with the tabs; only a sideways drag picks up the lens.
      onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderGrant: () => raise(1),
      onPanResponderMove: (_, g) => {
        pos.setValue(at(g.moveX));
        setHover(Math.round(at(g.moveX)));
      },
      onPanResponderRelease: (_, g) => {
        const i = Math.round(at(g.moveX));
        drop();
        settle(i);
        select(i);
      },
      onPanResponderTerminate: () => {
        drop();
        settle(state.index);
      },
    });
  }, [count, laneLeft, slot, pos, lift, settle, select, state.index]);

  // A tick as the dragged lens passes over each tab.
  useEffect(() => {
    if (hover !== null) tap();
  }, [hover]);

  if (keyboardOpen) return null;

  const lit = hover ?? state.index;
  const grow = (v: Animated.Value, to: number) => v.interpolate({ inputRange: [0, 1], outputRange: [1, to] });

  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: tabBarOffset(insets.bottom), alignItems: 'center' }}>
      <View
        {...pan.panHandlers}
        accessibilityRole="tablist"
        style={{
          width: barW,
          height: TAB_BAR_HEIGHT,
          borderRadius: TAB_BAR_HEIGHT / 2,
          borderWidth: 1,
          borderColor: dark ? alpha(colors.text, 0.16) : alpha(colors.text, 0.1),
          backgroundColor: alpha(dark ? colors.surface2 : colors.surface, 0.96),
          boxShadow: `0px 10px 28px ${dark ? 'rgba(0,0,0,0.45)' : alpha(colors.text, 0.16)}`,
        }}
      >
        {/* Light catching the top of the glass. */}
        <LinearGradient
          pointerEvents="none"
          colors={dark ? [alpha('#FFFFFF', 0.1), alpha('#FFFFFF', 0)] : [alpha('#FFFFFF', 0.9), alpha(colors.primary, 0.05)]}
          style={[StyleSheet.absoluteFill, { borderRadius: TAB_BAR_HEIGHT / 2 }]}
        />
        {/* Keyed by colour so a theme change mounts a fresh lens instead of recolouring it. */}
        <Animated.View
          key={colors.primary}
          pointerEvents="none"
          collapsable={false}
          testID="tab-lens"
          style={{
            position: 'absolute',
            top: PAD,
            left: PAD,
            width: slot,
            height: LENS_H,
            borderRadius: LENS_H / 2,
            overflow: 'hidden',
            backgroundColor: alpha(colors.primary, dark ? 0.2 : 0.14),
            borderWidth: 1,
            borderColor: alpha(colors.primary, dark ? 0.45 : 0.32),
            transform: [
              { translateX: pos.interpolate({ inputRange: [0, 1], outputRange: [0, slot] }) },
              { scaleX: Animated.multiply(grow(stretch, 1.16), grow(lift, 1.1)) },
              { scaleY: Animated.multiply(grow(stretch, 0.9), grow(lift, 1.1)) },
            ],
          }}
        >
          <LinearGradient
            colors={[alpha('#FFFFFF', dark ? 0.2 : 0.75), alpha('#FFFFFF', 0)]}
            style={{ position: 'absolute', top: 0, left: 0, right: 0, height: LENS_H * 0.55 }}
          />
        </Animated.View>
        <View style={{ flex: 1, flexDirection: 'row', paddingHorizontal: PAD }}>
          {state.routes.map((route, i) => {
            const tab = tabs.find((t) => t.name === route.name);
            if (!tab) return null;
            const fg = lit === i ? colors.primary : colors.muted;
            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityLabel={tab.label}
                aria-selected={state.index === i}
                onPress={() => {
                  if (i !== state.index) tap();
                  select(i);
                }}
                style={{ width: slot, alignItems: 'center', justifyContent: 'center', gap: 2 }}
              >
                <Icon name={tab.icon} size={22} color={fg} />
                <T v="caption" color={fg} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                  {tab.label}
                </T>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}
