import { goBack } from '../lib/nav';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { Animated, KeyboardAvoidingView, Platform, Pressable, View } from 'react-native';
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
  const slide = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(slide, { toValue: 1, useNativeDriver: Platform.OS !== 'web', bounciness: 4 }).start();
  }, [slide]);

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
      <Pressable accessibilityLabel="Close feedback" onPress={() => goBack('/(tabs)/me')} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.55)' }} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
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
            transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [600, 0] }) }],
          }}
        >
          <View style={{ alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border }} />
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
              <Button label="Done" icon={null} onPress={() => goBack('/(tabs)/me')} style={{ alignSelf: 'stretch', marginTop: 8 }} />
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
      </KeyboardAvoidingView>
    </View>
  );
}
