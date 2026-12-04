import { router } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import { Icon } from '../../components/Icon';
import { SparkDeck } from '../../components/SparkDeck';
import { Bubble, Button, Card, Checkbox, ProgressBar, ProgressRing, Screen, SectionHeader, T, Tappable } from '../../components/ui';
import { confidenceBuilder, sparksForDay } from '../../data/content';
import { dayKey, daysUntil, greeting, shortDate } from '../../data/dates';
import { useStore } from '../../data/store';
import { goalTypeMeta } from '../../data/types';
import { track } from '../../lib/cloud';
import { useTheme } from '../../theme/ThemeProvider';
import { alpha } from '../../theme/tokens';

export default function Home() {
  const { colors, cat } = useTheme();
  const { state, streak, markSparkRead, toggleReaction } = useStore();
  const cards = useMemo(() => sparksForDay(), []);
  const today = dayKey();

  // Opening Home shows today's spark → counts as "read".
  useEffect(() => {
    markSparkRead();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pw = state.pathways.find((p) => p.id === confidenceBuilder.id);
  const doneSteps = pw?.completedSteps ?? [];
  const nextStep = confidenceBuilder.steps.find((s) => !doneSteps.includes(s.id));
  const stepDoneToday = Object.values(pw?.completedAt ?? {}).some((iso) => dayKey(new Date(iso)) === today);
  const reflectedToday = state.journal.entries.some((e) => dayKey(new Date(e.createdAt)) === today);
  const sparkRead = state.sparkReads.includes(today);
  const checklist = [
    { label: 'Read your spark', done: sparkRead },
    { label: "Today's challenge", done: stepDoneToday },
    { label: 'Reflect in journal', done: reflectedToday },
  ];
  const doneCount = checklist.filter((c) => c.done).length;
  const activeGoals = state.goals.filter((g) => !g.completedAt).slice(0, 2);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <T c="muted">
            {greeting()} {state.user?.firstName},
          </T>
          <T v="title" accessibilityRole="header">
            Ready to rise?
          </T>
        </View>
        <View
          accessibilityLabel={`${streak} day streak`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 99, backgroundColor: alpha(cat.coral, 0.16) }}
        >
          <Icon name="flame" size={18} color={cat.coral} fill={streak > 0 ? alpha(cat.coral, 0.35) : 'none'} />
          <T v="bodyStrong" color={cat.coral}>
            {streak}
          </T>
        </View>
        <Tappable
          onPress={() => router.navigate('/(tabs)/me')}
          accessibilityLabel="Your profile"
          style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: alpha(colors.primary, 0.18), borderWidth: 2, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}
        >
          <T v="heading" c="primary">
            {state.user?.firstName.slice(0, 1).toUpperCase()}
          </T>
        </Tappable>
      </View>

      <SparkDeck
        cards={cards}
        liked={state.reactions.liked}
        saved={state.reactions.saved}
        onReact={toggleReaction}
        onSwipe={(i) => track('spark_swiped', { index: i })}
      />

      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 18, padding: 18, borderRadius: 24 }}>
        <ProgressRing value={doneCount / 3} size={84} thickness={9}>
          <T v="heading">{doneCount}/3</T>
        </ProgressRing>
        <View style={{ flex: 1, gap: 10 }}>
          <T v="bodyStrong">Today&apos;s progress</T>
          {checklist.map((c) => (
            <View key={c.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Checkbox checked={c.done} size={20} />
              <T v="label" c={c.done ? 'muted' : 'text'} style={c.done ? { textDecorationLine: 'line-through' } : undefined}>
                {c.label}
              </T>
            </View>
          ))}
        </View>
      </Card>

      {nextStep && !stepDoneToday ? (
        <Button label="Start today's challenge" icon="zap" onPress={() => router.navigate('/(tabs)/path')} />
      ) : !reflectedToday ? (
        <Button label="Write today's reflection" icon="pencil" onPress={() => router.navigate('/(tabs)/journal')} />
      ) : (
        <Card tint={colors.primary} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Icon name="sparkle" size={22} color={colors.primary} />
          <T v="bodyStrong" style={{ flex: 1 }}>
            All done for today. See you tomorrow!
          </T>
        </Card>
      )}

      <SectionHeader title="Your pathway" action="See all" onAction={() => router.navigate('/(tabs)/path')} />
      <Tappable onPress={() => router.navigate('/(tabs)/path')} accessibilityLabel="Open Confidence Builder pathway">
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 22 }}>
          <Bubble icon={confidenceBuilder.icon} color={cat.coral} size={48} />
          <View style={{ flex: 1, gap: 6 }}>
            <T v="bodyStrong">{confidenceBuilder.title}</T>
            <T v="caption" c="muted">
              {nextStep
                ? `Step ${doneSteps.length + 1} of ${confidenceBuilder.steps.length} · ${nextStep.title}`
                : 'Completed! You did all 6 steps 🎉'}
            </T>
            <ProgressBar value={doneSteps.length / confidenceBuilder.steps.length} color={cat.coral} height={6} />
          </View>
          <Icon name="chevronRight" size={20} color={colors.muted} />
        </Card>
      </Tappable>

      <SectionHeader title="Goals in motion" action="My goals" onAction={() => router.navigate('/(tabs)/goals')} />
      {activeGoals.length === 0 ? (
        <Tappable onPress={() => router.push('/goal/edit')}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14, borderStyle: 'dashed' }}>
            <Bubble icon="plus" color={colors.primary} />
            <View style={{ flex: 1 }}>
              <T v="bodyStrong">Set a goal</T>
              <T v="caption" c="muted">
                Something small you&apos;d love to do this month.
              </T>
            </View>
          </Card>
        </Tappable>
      ) : (
        <Card style={{ padding: 6, gap: 0, borderRadius: 22 }}>
          {activeGoals.map((g) => {
            const meta = goalTypeMeta[g.type];
            const c = cat[meta.color];
            const pct = g.milestones.length ? g.milestones.filter((m) => m.done).length / g.milestones.length : 0;
            const left = daysUntil(g.targetDate);
            return (
              <Tappable key={g.id} onPress={() => router.navigate('/(tabs)/goals')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
                <Bubble icon={meta.icon} color={c} />
                <View style={{ flex: 1, gap: 6 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                    <T v="label" numberOfLines={1} style={{ flex: 1 }}>
                      {g.name}
                    </T>
                    <T v="label" color={c}>
                      {Math.round(pct * 100)}%
                    </T>
                  </View>
                  <ProgressBar value={pct} color={c} height={6} />
                  <T v="caption" c="muted">
                    {left > 0 ? `${left} days left` : left === 0 ? 'Due today' : `Due ${shortDate(g.targetDate)}`}
                  </T>
                </View>
              </Tappable>
            );
          })}
        </Card>
      )}
    </Screen>
  );
}
