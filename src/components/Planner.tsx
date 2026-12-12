// Shared pieces for the checkpoint and pathway planner: the button that starts
// a plan, the stitched placeholder while it thinks, notes when it can't help,
// and the rows that show a suggested checkpoint.
import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, ActivityIndicator, Animated, Easing, Platform, View } from 'react-native';
import { shortDate } from '../data/dates';
import type { DraftMilestone } from '../data/types';
import { useTheme } from '../theme/ThemeProvider';
import { alpha, fonts } from '../theme/tokens';
import { Icon } from './Icon';
import { T, Tappable } from './ui';

const native = Platform.OS !== 'web';

/** Pill that starts a plan. Shows a spinner and its busy label while waiting. */
export function PlanButton({
  label,
  busyLabel = 'Planning…',
  busy,
  disabled,
  onPress,
}: {
  label: string;
  busyLabel?: string;
  busy?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const off = disabled || busy;
  return (
    <Tappable
      onPress={onPress}
      disabled={off}
      accessibilityLabel={busy ? busyLabel : label}
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        alignSelf: 'flex-start',
        paddingHorizontal: 14,
        paddingVertical: 9,
        borderRadius: 99,
        borderWidth: 1.5,
        borderColor: disabled ? colors.border : alpha(colors.primary, 0.6),
        backgroundColor: disabled ? 'transparent' : alpha(colors.primary, 0.1),
        opacity: disabled ? 0.55 : 1,
      }}
    >
      {busy ? (
        <ActivityIndicator size="small" color={colors.primary} />
      ) : (
        <Icon name="sparkle" size={16} color={disabled ? colors.muted : colors.primary} />
      )}
      <T v="label" color={disabled ? colors.muted : colors.primary} style={{ fontFamily: fonts.extrabold }}>
        {busy ? busyLabel : label}
      </T>
    </Tappable>
  );
}

/** Breathing placeholder rows while the planner works. */
export function PlanSkeleton({ rows = 3, caption }: { rows?: number; caption?: string }) {
  const { colors } = useTheme();
  const [pulse] = useState(() => new Animated.Value(0.45));
  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (!alive || reduce) return;
        loop = Animated.loop(
          Animated.sequence([
            Animated.timing(pulse, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
            Animated.timing(pulse, { toValue: 0.45, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
          ]),
        );
        loop.start();
      });
    return () => {
      alive = false;
      loop?.stop();
    };
  }, [pulse]);

  return (
    <View style={{ gap: 10 }} accessibilityLabel={caption ?? 'Planning'} accessibilityRole="progressbar">
      {caption ? (
        <T v="caption" c="muted">
          {caption}
        </T>
      ) : null}
      {Array.from({ length: rows }, (_, i) => (
        <Animated.View
          key={i}
          style={{
            opacity: pulse,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            padding: 14,
            borderRadius: 16,
            borderWidth: 1.5,
            borderStyle: 'dashed',
            borderColor: colors.border,
          }}
        >
          <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.border }} />
          <View style={{ flex: 1, gap: 8 }}>
            <View style={{ height: 11, width: `${78 - i * 12}%`, borderRadius: 6, backgroundColor: colors.border }} />
            <View style={{ height: 9, width: `${52 + i * 9}%`, borderRadius: 6, backgroundColor: alpha(colors.border, 0.6) }} />
          </View>
        </Animated.View>
      ))}
    </View>
  );
}

/** A quiet inline note: why the planner couldn't help, with an optional retry. */
export function PlanNote({ text, onRetry }: { text: string; onRetry?: () => void }) {
  const { cat } = useTheme();
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        flexDirection: 'row',
        gap: 10,
        alignItems: 'flex-start',
        padding: 12,
        borderRadius: 14,
        backgroundColor: alpha(cat.sky, 0.12),
      }}
    >
      <Icon name="info" size={16} color={cat.sky} />
      <View style={{ flex: 1, gap: 6 }}>
        <T v="caption">{text}</T>
        {onRetry ? (
          <Tappable onPress={onRetry} accessibilityLabel="Try again" style={{ alignSelf: 'flex-start' }}>
            <T v="caption" color={cat.sky} style={{ fontFamily: fonts.extrabold }}>
              Try again
            </T>
          </Tappable>
        ) : null}
      </View>
    </View>
  );
}

/** Fades and lifts its child in, one after another by index. */
export function Arrive({ index, children }: { index: number; children: ReactNode }) {
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(t, {
      toValue: 1,
      duration: 320,
      delay: Math.min(index, 8) * 70,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: native,
    }).start();
  }, [t, index]);
  return (
    <Animated.View
      style={{ opacity: t, transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}
    >
      {children}
    </Animated.View>
  );
}

/** One suggested checkpoint: number, title, how-to note and due date. */
export function CheckpointCard({
  item,
  index,
  trailing,
}: {
  item: DraftMilestone;
  index: number;
  trailing?: ReactNode;
}) {
  const { colors, cat } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
        padding: 14,
        borderRadius: 16,
        borderWidth: 1.5,
        borderColor: colors.border,
        backgroundColor: colors.surface,
      }}
    >
      <View
        style={{
          width: 28,
          height: 28,
          borderRadius: 14,
          borderWidth: 1.5,
          borderStyle: 'dashed',
          borderColor: alpha(colors.primary, 0.7),
          alignItems: 'center',
          justifyContent: 'center',
          marginTop: 1,
        }}
      >
        <T v="caption" color={colors.primary} style={{ fontFamily: fonts.black }}>
          {index + 1}
        </T>
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <T v="bodyStrong">{item.title}</T>
        {item.note ? (
          <T v="caption" c="muted">
            {item.note}
          </T>
        ) : null}
        {item.due ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 }}>
            <Icon name="calendar" size={13} color={cat.sky} />
            <T v="caption" color={cat.sky} style={{ fontFamily: fonts.bold }}>
              by {shortDate(item.due)}
            </T>
          </View>
        ) : null}
      </View>
      {trailing}
    </View>
  );
}
