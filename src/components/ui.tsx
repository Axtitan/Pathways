import { useEffect, useState, type ReactNode } from "react";
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  Text as RNText,
  View,
  type PressableProps,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import Svg, { Circle } from "react-native-svg";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../theme/ThemeProvider";
import {
  alpha,
  radius,
  type,
  type CategoryColor,
  type TypeVariant,
} from "../theme/tokens";
import { Icon, type IconName } from "./Icon";
import {
  type FloatingBar,
  MIN_FLOATING_TAB_BAR,
  tabBarFootprint,
  useFloatingTabBar,
} from "./TabChrome";

export const MAX_WIDTH = 520;

let hapticsOn = true;
/** Settings → Haptics. Kept in sync from the root layout. */
export function setHapticsEnabled(on: boolean) {
  hapticsOn = on;
}

export function tap(style: "light" | "medium" | "success" = "light") {
  if (Platform.OS === "web" || !hapticsOn) return;
  if (style === "success")
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {},
    );
  else
    Haptics.impactAsync(
      style === "medium"
        ? Haptics.ImpactFeedbackStyle.Medium
        : Haptics.ImpactFeedbackStyle.Light,
    ).catch(() => {});
}

type ColorKey = "text" | "muted" | "primary" | "onPrimary";

export function T({
  v = "body",
  c = "text",
  color,
  style,
  center,
  ...rest
}: TextProps & {
  v?: TypeVariant;
  c?: ColorKey;
  color?: string;
  center?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <RNText
      {...rest}
      style={[
        type[v] as TextStyle,
        { color: color ?? colors[c] },
        center && { textAlign: "center" },
        style,
      ]}
    />
  );
}

/** Pressable with a gentle scale-down — the "tap-driven" feel from the brief. */
export function Tappable({
  children,
  style,
  onPress,
  haptic = true,
  ...rest
}: PressableProps & {
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
  haptic?: boolean;
}) {
  const [scale] = useState(() => new Animated.Value(1));
  const to = (v: number) =>
    Animated.spring(scale, {
      toValue: v,
      useNativeDriver: Platform.OS !== "web",
      speed: 40,
      bounciness: 6,
    }).start();
  return (
    <Pressable
      accessibilityRole="button"
      {...rest}
      onPressIn={() => to(0.97)}
      onPressOut={() => to(1)}
      onPress={(e) => {
        if (haptic) tap();
        onPress?.(e);
      }}
    >
      <Animated.View style={[{ transform: [{ scale }] }, style]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

export function Button({
  label,
  onPress,
  icon = "arrowRight",
  variant = "primary",
  disabled,
  style,
}: {
  label: string;
  onPress?: () => void;
  icon?: IconName | null;
  variant?: "primary" | "secondary" | "ghost";
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const fg =
    variant === "primary"
      ? colors.onPrimary
      : variant === "secondary"
        ? colors.text
        : colors.muted;
  return (
    <Tappable
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      accessibilityState={{ disabled }}
      style={[
        {
          height: 56,
          borderRadius: 60,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          paddingHorizontal: 24,
          opacity: disabled ? 0.45 : 1,
        },
        variant === "primary" && {
          backgroundColor: colors.primary,
          shadowColor: colors.primary,
          shadowOpacity: 0.22,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 6 },
          elevation: 3,
        },
        variant === "secondary" && {
          backgroundColor: colors.surface,
          borderWidth: 1.5,
          borderColor: colors.border,
        },
        style,
      ]}
    >
      <T v="bodyStrong" color={fg} style={{ fontSize: 16 }}>
        {label}
      </T>
      {icon ? <Icon name={icon} size={20} color={fg} /> : null}
    </Tappable>
  );
}

export function Card({
  children,
  style,
  tint,
  tintOpacity = 0.08,
  borderColor,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  tint?: string;
  tintOpacity?: number;
  borderColor?: string;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: colors.surface,
          borderRadius: 22,
          borderWidth: 1,
          borderColor: borderColor ?? colors.border,
          padding: 16,
          gap: 12,
          overflow: "hidden",
        },
        style,
      ]}
    >
      {tint ? (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: alpha(tint, tintOpacity),
          }}
        />
      ) : null}
      {children}
    </View>
  );
}

export function useCat() {
  const { cat } = useTheme();
  return (c: CategoryColor) => cat[c];
}

export function Chip({
  label,
  color,
  icon,
  solid,
  v = "overline",
  textColor,
}: {
  label: string;
  color: string;
  icon?: IconName | string;
  solid?: boolean;
  v?: TypeVariant;
  textColor?: string;
}) {
  const { colors } = useTheme();
  const fg = textColor ?? (solid ? colors.onPrimary : color);
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: radius.pill,
        backgroundColor: solid ? color : alpha(color, 0.16),
        alignSelf: "flex-start",
      }}
    >
      {icon ? <Icon name={icon} size={14} color={fg} /> : null}
      <T v={v} color={fg}>
        {label}
      </T>
    </View>
  );
}

export function Bubble({
  icon,
  color,
  size = 40,
  solid,
  round,
}: {
  icon: IconName | string;
  color: string;
  size?: number;
  solid?: boolean;
  round?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: round ? size / 2 : size * 0.35,
        backgroundColor: solid ? color : alpha(color, 0.16),
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icon name={icon} size={size * 0.5} color={solid ? colors.bg : color} />
    </View>
  );
}

export type PatchStatus = "todo" | "next" | "done" | "earned";

/** Merit patch circle: dashed = still to do, dashed+action = next, filled = done, rimmed = earned. */
export function Patch({
  status = "done",
  color,
  size = 40,
  icon,
  label,
  rimColor,
  iconColor,
  welcome = false,
  stitchColor,
}: {
  status?: PatchStatus;
  color?: string;
  size?: number;
  icon?: IconName | string;
  label?: string;
  rimColor?: string;
  iconColor?: string;
  welcome?: boolean;
  stitchColor?: string;
}) {
  const { colors, cat, mode } = useTheme();
  const c = color ?? colors.primary;
  const filled = status === "done" || status === "earned";
  const ink = mode === "dark" ? colors.bg : colors.text;
  const fg = iconColor ?? (filled ? ink : status === "next" ? c : colors.muted);
  const borderColor =
    status === "earned"
      ? (rimColor ?? cat.sunshine)
      : status === "done"
        ? (rimColor ?? (mode === "dark" ? "#FFFFFF" : "#0B1528"))
        : status === "next"
          ? (stitchColor ?? c)
          : (stitchColor ?? colors.border);

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: filled
          ? c
          : status === "next"
            ? alpha(c, 0.1)
            : "transparent",
        borderWidth:
          status === "earned"
            ? 2.5
            : status === "done"
              ? 2
              : status === "next"
                ? 2
                : 1.5,
        borderStyle: filled ? "solid" : "dashed",
        borderColor: welcome
          ? mode === "dark"
            ? "#FFFFFF"
            : "#000000"
          : borderColor,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {filled ? (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 3,
            left: 3,
            right: 3,
            bottom: 3,
            borderRadius: (size - 6) / 2,
            borderWidth: 1,
            borderStyle: "dashed",
            borderColor: stitchColor ?? alpha(ink, 0.35),
          }}
        />
      ) : null}
      {icon ? (
        <Icon name={icon} size={size * 0.46} color={fg} strokeWidth={2.2} />
      ) : label ? (
        <T
          v="label"
          color={fg}
          style={{
            fontSize: Math.max(11, Math.round(size * 0.34)),
            lineHeight: Math.max(14, Math.round(size * 0.42)),
          }}
        >
          {label}
        </T>
      ) : null}
    </View>
  );
}

export function ProgressBar({
  value,
  color,
  height = 6,
  style,
}: {
  value: number;
  color?: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const [w] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(w, {
      toValue: Math.max(0, Math.min(1, value)),
      duration: 600,
      useNativeDriver: false,
    }).start();
  }, [value, w]);
  return (
    <View
      style={[
        { height: Math.max(height, 10), justifyContent: "center", flex: 1 },
        style,
      ]}
    >
      <View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          height: 0,
          borderBottomWidth: 1.5,
          borderStyle: "dashed",
          borderColor: colors.border,
        }}
      />
      <Animated.View
        style={{
          height,
          borderRadius: 99,
          backgroundColor: color ?? colors.primary,
          width: w.interpolate({
            inputRange: [0, 1],
            outputRange: ["0%", "100%"],
          }),
          minWidth: value > 0 ? height : 0,
        }}
      />
    </View>
  );
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export function ProgressRing({
  value,
  size = 84,
  thickness = 9,
  color,
  children,
}: {
  value: number;
  size?: number;
  thickness?: number;
  color?: string;
  children?: ReactNode;
}) {
  const { colors } = useTheme();
  const r = (size - thickness) / 2;
  const circ = 2 * Math.PI * r;
  const [anim] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(anim, {
      toValue: Math.max(0, Math.min(1, value)),
      duration: 900,
      useNativeDriver: false,
    }).start();
  }, [value, anim]);
  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Svg
        width={size}
        height={size}
        style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}
      >
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors.surface2}
          strokeWidth={thickness}
          fill="none"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color ?? colors.primary}
          strokeWidth={thickness}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circ} ${circ}`}
          strokeDashoffset={anim.interpolate({
            inputRange: [0, 1],
            outputRange: [circ, 0],
          })}
        />
      </Svg>
      {children}
    </View>
  );
}

export function Toggle({
  value,
  onChange,
  label,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  const { colors } = useTheme();
  const [x] = useState(() => new Animated.Value(value ? 1 : 0));
  useEffect(() => {
    Animated.spring(x, {
      toValue: value ? 1 : 0,
      useNativeDriver: false,
      bounciness: 8,
    }).start();
  }, [value, x]);
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={() => {
        tap();
        onChange(!value);
      }}
      style={{
        width: 50,
        height: 30,
        borderRadius: 99,
        padding: 3,
        backgroundColor: value ? colors.primary : colors.surface2,
        justifyContent: "center",
      }}
    >
      <Animated.View
        style={{
          width: 24,
          height: 24,
          borderRadius: 12,
          backgroundColor: value ? colors.onPrimary : colors.muted,
          transform: [
            {
              translateX: x.interpolate({
                inputRange: [0, 1],
                outputRange: [0, 20],
              }),
            },
          ],
        }}
      />
    </Pressable>
  );
}

export function Segmented<K extends string>({
  options,
  value,
  onChange,
  quiet,
}: {
  options: { key: K; label: string; icon?: IconName }[];
  value: K;
  onChange: (k: K) => void;
  quiet?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: "row",
        padding: 4,
        gap: 4,
        borderRadius: 99,
        backgroundColor: quiet ? colors.surface2 : colors.surface,
        borderWidth: quiet ? 0 : 1,
        borderColor: colors.border,
      }}
    >
      {options.map((o) => {
        const active = o.key === value;
        const bg = active ? colors.text : "transparent";
        const fg = active ? colors.bg : colors.muted;
        return (
          <Pressable
            key={o.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => {
              tap();
              onChange(o.key);
            }}
            style={{
              flex: 1,
              flexDirection: "row",
              gap: 6,
              alignItems: "center",
              justifyContent: "center",
              paddingVertical: 10,
              borderRadius: 99,
              backgroundColor: bg,
            }}
          >
            {o.icon ? <Icon name={o.icon} size={16} color={fg} /> : null}
            <T v={quiet ? "label" : "bodyStrong"} color={fg}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Checkbox({
  checked,
  color,
  size = 22,
}: {
  checked: boolean;
  color?: string;
  size?: number;
}) {
  const { colors } = useTheme();
  const c = color ?? colors.primary;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: checked ? c : "transparent",
        borderWidth: checked ? 0 : 1.5,
        borderStyle: checked ? "solid" : "dashed",
        borderColor: colors.muted,
      }}
    >
      {checked ? (
        <Icon
          name="check"
          size={size * 0.58}
          color={colors.bg}
          strokeWidth={3}
        />
      ) : null}
    </View>
  );
}

export function SectionHeader({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <T v="heading">{title}</T>
      {action ? (
        <Pressable onPress={onAction} hitSlop={10} accessibilityRole="link">
          <T v="label" c="primary">
            {action}
          </T>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Scrollable screen body with safe-area padding and a comfortable max width on web/tablets. */
type ScreenProps = {
  children: ReactNode;
  scroll?: boolean;
  padBottom?: number;
  /**
   * Content pinned to the bottom of the screen. Pass a function to receive the
   * height of anything floating over the bottom edge (the tab bar) so the
   * footer can sit above it.
   */
  footer?: ReactNode | ((bottomInset: number) => ReactNode);
};

export function Screen(props: ScreenProps) {
  const floating = useFloatingTabBar();
  if (floating !== "native")
    return <ScreenBody {...props} floating={floating} />;
  // A nested provider measures this screen's own native safe area, which on iOS
  // includes the floating tab bar, so content can scroll underneath the glass.
  return (
    <SafeAreaProvider style={{ flex: 1 }}>
      <ScreenBody {...props} floating="native" />
    </SafeAreaProvider>
  );
}

function ScreenBody({
  children,
  scroll = true,
  padBottom = 32,
  footer,
  floating,
}: ScreenProps & { floating: FloatingBar }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const bottom =
    floating === "native"
      ? Math.max(insets.bottom, MIN_FLOATING_TAB_BAR)
      : floating === "custom"
        ? tabBarFootprint(insets.bottom)
        : insets.bottom;
  const inner = (
    <View
      style={{
        width: "100%",
        maxWidth: MAX_WIDTH,
        alignSelf: "center",
        paddingHorizontal: 24,
        paddingTop: insets.top + 12,
        paddingBottom: padBottom + bottom,
        gap: 22,
      }}
    >
      {children}
    </View>
  );
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {scroll ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {inner}
        </ScrollView>
      ) : (
        inner
      )}
      {floating === "custom" ? (
        // Content fades out as it slides under the floating bar.
        <LinearGradient
          pointerEvents="none"
          colors={[alpha(colors.bg, 0), alpha(colors.bg, 0.92)]}
          locations={[0, 0.7]}
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: bottom + 20,
          }}
        />
      ) : null}
      {typeof footer === "function" ? footer(bottom) : footer}
    </View>
  );
}

export function IconButton({
  icon,
  onPress,
  label,
  color,
  radius = 60,
}: {
  icon: IconName;
  onPress: () => void;
  label: string;
  color?: string;
  radius?: number;
}) {
  const { colors } = useTheme();
  return (
    <Tappable
      onPress={onPress}
      accessibilityLabel={label}
      hitSlop={8}
      style={{
        width: 40,
        height: 40,
        borderRadius: radius || 12,
        backgroundColor: colors.surface,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icon name={icon} size={20} color={color ?? colors.text} />
    </Tappable>
  );
}
