import { goBack } from '../lib/nav';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, BackHandler, Easing, KeyboardAvoidingView, PanResponder, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Field } from '../components/Field';
import { Icon, type IconName } from '../components/Icon';
import { Button, MAX_WIDTH, T, tap } from '../components/ui';
import { uid } from '../data/store';
import { sendFeedback, track, type FeedbackInput } from '../lib/cloud';
import { useSingleFlight } from '../lib/useSingleFlight';
import { useTheme } from '../theme/ThemeProvider';
import { alpha, type CategoryColor } from '../theme/tokens';

const kinds: { key: FeedbackInput['kind']; label: string; icon: IconName; color: CategoryColor }[] = [
  { key: 'idea', label: 'Idea', icon: 'bulb', color: 'sunshine' },
  { key: 'bug', label: 'Something broke', icon: 'alert', color: 'coral' },
  { key: 'love', label: 'Love it', icon: 'heart', color: 'pink' },
];

export default function Feedback() {
  const { colors, cat } = useTheme();
  const insets = useSafeAreaInsets();
  const [kind, setKind] = useState<FeedbackInput['kind']>('idea');
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const native = Platform.OS !== 'web';
  // open: 0 = off screen, 1 = up (native driver). drag: finger offset while pulling down (JS driver).
  // They sit on different views, so the two drivers never meet on one node.
  const [open] = useState(() => new Animated.Value(0));
  const [drag] = useState(() => new Animated.Value(0));
  const [sheetH, setSheetH] = useState(640);
  const closing = useRef(false);

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled) return;
      if (reduce) open.setValue(1);
      else Animated.timing(open, { toValue: 1, duration: 360, easing: Easing.bezier(0.2, 0.9, 0.25, 1), useNativeDriver: native }).start();
    });
    return () => {
      cancelled = true;
    };
  }, [open, native]);

  /** Slide the sheet down and fade the backdrop, then leave the screen. */
  const close = () => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(open, { toValue: 0, duration: 260, easing: Easing.bezier(0.4, 0, 0.9, 0.6), useNativeDriver: native }).start(() =>
      goBack('/(tabs)/me'),
    );
  };
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      closeRef.current();
      return true;
    });
    return () => sub.remove();
  }, []);

  // Pull the sheet down by its top edge to dismiss it. The handlers read refs only
  // while a gesture runs, never during render.
  // eslint-disable-next-line react-hooks/refs
  const [pull] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (g.dy > 110 || g.vy > 0.9) closeRef.current();
        else Animated.spring(drag, { toValue: 0, useNativeDriver: false, bounciness: 6 }).start();
      },
      onPanResponderTerminate: () => Animated.spring(drag, { toValue: 0, useNativeDriver: false }).start(),
    }),
  );

  const submit = async () => {
    const id = uid();
    const input = { kind, rating, message: message.trim() };
    const cloud = await sendFeedback(id, input).catch(() => false);
    if (!cloud) {
      // Keep it on-device until cloud is configured so nothing is lost.
      const raw = await AsyncStorage.getItem('pathways:feedback').catch(() => null);
      let list: unknown[] = [];
      try {
        const parsed: unknown = raw ? JSON.parse(raw) : [];
        if (Array.isArray(parsed)) list = parsed;
      } catch {
        // Corrupt queue: start a fresh one rather than failing the submit.
      }
      list.push({ id, ...input, createdAt: new Date().toISOString() });
      await AsyncStorage.setItem('pathways:feedback', JSON.stringify(list)).catch(() => {});
    }
    track('feedback_sent', { kind, rating });
    tap('success');
    setSent(true);
  };
  const [submitOnce, sending] = useSingleFlight(submit);

  return (
    <View style={{ flex: 1, justifyContent: 'flex-end' }}>
      <Animated.View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.55)', opacity: open }}>
        <Pressable accessibilityLabel="Close feedback" onPress={close} style={{ flex: 1 }} />
      </Animated.View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Animated.View
          onLayout={(e) => setSheetH(e.nativeEvent.layout.height + 40)}
          style={{ transform: [{ translateY: open.interpolate({ inputRange: [0, 1], outputRange: [sheetH, 0] }) }] }}
        >
          <Animated.View
            style={{
              width: '100%',
              maxWidth: MAX_WIDTH,
              alignSelf: 'center',
              backgroundColor: colors.surface,
              borderTopLeftRadius: 32,
              borderTopRightRadius: 32,
              borderWidth: 1,
              borderColor: colors.border,
              paddingHorizontal: 24,
              paddingTop: 12,
              paddingBottom: insets.bottom + 28,
              gap: 20,
              transform: [{ translateY: drag }],
            }}
          >
            <View {...pull.panHandlers} accessibilityLabel="Drag down to close" style={{ alignSelf: 'stretch', alignItems: 'center', paddingVertical: 10, marginVertical: -10 }}>
              <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border }} />
            </View>
            {sent ? (
              <View style={{ alignItems: 'center', gap: 12, paddingVertical: 24 }}>
                <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: alpha(colors.primary, 0.18), alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="heart" size={34} color={colors.primary} fill={alpha(colors.primary, 0.3)} />
                </View>
                <T v="title" center>
                  Thank you!
                </T>
                <T c="muted" center>
                  We read every message. You&apos;re helping shape Pathways for everyone.
                </T>
                <Button label="Done" icon={null} onPress={close} style={{ alignSelf: 'stretch', marginTop: 8 }} />
              </View>
            ) : (
              <>
                <View style={{ gap: 6 }}>
                  <T v="title" accessibilityRole="header">
                    Help us make Pathways better
                  </T>
                  <T c="muted">You&apos;re an early tester, so what you say shapes what we build next.</T>
                </View>
                <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                  {kinds.map((k) => {
                    const c = cat[k.color];
                    const sel = kind === k.key;
                    return (
                      <Pressable
                        key={k.key}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: sel }}
                        onPress={() => { tap(); setKind(k.key); }}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                          paddingHorizontal: 14,
                          paddingVertical: 10,
                          borderRadius: 99,
                          borderWidth: 1.5,
                          borderColor: sel ? c : 'transparent',
                          backgroundColor: sel ? alpha(c, 0.14) : colors.surface2,
                        }}
                      >
                        <Icon name={k.icon} size={16} color={c} />
                        <T v="label" color={sel ? c : colors.text}>
                          {k.label}
                        </T>
                      </Pressable>
                    );
                  })}
                </View>
                <View style={{ gap: 10 }}>
                  <T v="label" c="muted">
                    How&apos;s Pathways so far?
                  </T>
                  <View style={{ flexDirection: 'row', gap: 10 }} accessibilityRole="radiogroup">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Pressable key={n} accessibilityRole="radio" accessibilityLabel={`${n} star${n > 1 ? 's' : ''}`} accessibilityState={{ selected: rating === n }} hitSlop={4} onPress={() => { tap(); setRating(n); }}>
                        <Icon name="star" size={32} color={n <= rating ? cat.sunshine : colors.border} fill={n <= rating ? cat.sunshine : 'none'} />
                      </Pressable>
                    ))}
                  </View>
                </View>
                <Field placeholder="Tell us anything: what you love, what's confusing, what you wish it did…" value={message} onChangeText={setMessage} multiline maxLength={500} style={{ minHeight: 120, backgroundColor: colors.surface2 }} />
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Icon name="lock" size={14} color={colors.muted} />
                  <T v="caption" c="muted" style={{ flex: 1 }}>
                    Sent anonymously. No email needed.
                  </T>
                  <T v="caption" c="muted">
                    {message.length} / 500
                  </T>
                </View>
                <Button label={sending ? 'Sending…' : 'Send feedback'} icon="send" disabled={(!message.trim() && rating === 0) || sending} onPress={submitOnce} />
              </>
            )}
          </Animated.View>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}
