import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import { Logo } from '../components/Logo';
import { Button, Screen, T } from '../components/ui';
import { Icon, type IconName } from '../components/Icon';
import { useTheme } from '../theme/ThemeProvider';
import { alpha } from '../theme/tokens';

function Floater({ icon, label, color, style, delay }: { icon: IconName; label: string; color: string; style: object; delay: number }) {
  const { colors } = useTheme();
  const y = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(y, { toValue: -6, duration: 1600, delay, easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(y, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web' }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [y, delay]);
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          paddingHorizontal: 12,
          paddingVertical: 8,
          borderRadius: 99,
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: alpha(color, 0.5),
          transform: [{ translateY: y }],
          shadowColor: '#000',
          shadowOpacity: 0.12,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 6 },
        },
        style,
      ]}
    >
      <Icon name={icon} size={16} color={color} />
      <T v="label">{label}</T>
    </Animated.View>
  );
}

export default function Welcome() {
  const { colors, cat } = useTheme();
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 600, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [fade]);

  return (
    <Screen padBottom={40}>
      <View style={{ height: 340, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ position: 'absolute', width: 300, height: 300, borderRadius: 150, backgroundColor: alpha(colors.primary, 0.07) }} />
        <View style={{ position: 'absolute', width: 210, height: 210, borderRadius: 105, backgroundColor: alpha(colors.primary, 0.1) }} />
        <Logo size={128} />
        <Floater icon="flame" label="7-day streak" color={cat.coral} style={{ left: 0, top: 50 }} delay={0} />
        <Floater icon="star" label="+20 XP" color={cat.sunshine} style={{ right: 0, top: 90 }} delay={400} />
        <Floater icon="megaphone" label="Spoke up" color={cat.lavender} style={{ left: 6, top: 250 }} delay={800} />
        <Floater icon="target" label="Goal crushed" color={cat.teal} style={{ right: 0, top: 280 }} delay={1200} />
      </View>
      <Animated.View style={{ gap: 16, opacity: fade }}>
        <T v="overline" c="primary">
          Pathways
        </T>
        <T v="display" accessibilityRole="header">
          Let&apos;s build your future, one step at a time.
        </T>
        <T c="muted">Daily sparks, goals you can actually see, and guided pathways that grow your confidence.</T>
        <View style={{ height: 8 }} />
        <Button label="Get started" onPress={() => router.push('/onboarding')} />
        <Button label="I already have an account" variant="secondary" icon={null} onPress={() => router.push('/signin')} />
        <T v="caption" c="muted" center>
          For ages 13+. We only ask for your first name. No ads, ever.
        </T>
      </Animated.View>
    </Screen>
  );
}
