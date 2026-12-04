import { goBack } from '../lib/nav';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import { Confetti } from '../components/Confetti';
import { Icon } from '../components/Icon';
import { Button, Chip, MAX_WIDTH, T, tap } from '../components/ui';
import { badgeCatalog, confidenceBuilder } from '../data/content';
import { useStore } from '../data/store';
import { useTheme } from '../theme/ThemeProvider';
import { alpha } from '../theme/tokens';

const headlines: Record<string, string> = {
  strengths: 'You know your strengths!',
  wins: 'Wins celebrated!',
  'speak-up': 'You spoke up!',
  'role-models': 'Inspired and learning!',
  challenge: 'You stretched yourself!',
  'own-story': 'Your story, your way!',
};

export default function Celebrate() {
  const { colors, cat } = useTheme();
  const { streak } = useStore();
  const p = useLocalSearchParams<{ kind?: string; stepId?: string; xp?: string; badges?: string; title?: string }>();
  const isGoal = p.kind === 'goal';
  const step = confidenceBuilder.steps.find((s) => s.id === p.stepId);
  const color = isGoal ? cat.teal : step ? cat[step.color] : colors.primary;
  const newBadges = badgeCatalog.filter((b) => (p.badges ?? '').split(',').includes(b.id));
  const idx = step ? confidenceBuilder.steps.indexOf(step) + 1 : 0;

  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    tap('success');
    Animated.timing(pop, { toValue: 1, duration: 700, easing: Easing.out(Easing.back(1.8)), useNativeDriver: Platform.OS !== 'web' }).start();
  }, [pop]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Confetti />
      <View style={{ flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: 28, justifyContent: 'center', alignItems: 'center', gap: 18 }}>
        <Animated.View style={{ transform: [{ scale: pop }], padding: 14, borderRadius: 99, backgroundColor: alpha(color, 0.14), borderWidth: 2, borderColor: alpha(color, 0.5) }}>
          <View style={{ width: 112, height: 112, borderRadius: 56, backgroundColor: color, alignItems: 'center', justifyContent: 'center', shadowColor: color, shadowOpacity: 0.5, shadowRadius: 24 }}>
            <Icon name={isGoal ? 'trophy' : step?.icon ?? 'star'} size={54} color={colors.bg} />
          </View>
        </Animated.View>
        <View style={{ alignSelf: 'center' }}>
          <Chip label={isGoal ? '+50 XP' : `+${p.xp ?? 20} XP`} color={cat.sunshine} icon="star" v="bodyStrong" />
        </View>
        <T v="display" center accessibilityRole="header">
          {isGoal ? 'Goal crushed!' : step ? headlines[step.id] : 'Nice work!'}
        </T>
        <T c="muted" center>
          {isGoal
            ? `You completed "${p.title}". Take a second to feel proud. You earned it.`
            : `Step ${idx} of ${confidenceBuilder.title} is done. That took real courage. Want to capture how it felt?`}
        </T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 99, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
          <Icon name="flame" size={18} color={cat.coral} />
          <T v="label">{streak}-day streak</T>
          <T v="label" color={cat.coral}>
            · keep it going!
          </T>
        </View>
        {newBadges.length ? (
          <View style={{ gap: 8, alignItems: 'center' }}>
            <T v="overline" c="muted">
              New badge{newBadges.length > 1 ? 's' : ''} unlocked
            </T>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
              {newBadges.map((b) => (
                <Chip key={b.id} label={b.title} color={cat[b.color]} icon={b.icon} v="label" />
              ))}
            </View>
          </View>
        ) : null}
        <View style={{ height: 24 }} />
        <View style={{ alignSelf: 'stretch', gap: 10 }}>
          {step ? (
            <Button
              label="Reflect in journal"
              icon="pencil"
              onPress={() => {
                goBack('/');
                router.navigate({ pathname: '/(tabs)/journal', params: { prompt: step.reflection } });
              }}
            />
          ) : null}
          <Button label={isGoal ? 'Back to my goals' : 'Back to my pathway'} variant={step ? 'ghost' : 'primary'} icon={null} onPress={() => goBack('/')} />
        </View>
      </View>
    </View>
  );
}
