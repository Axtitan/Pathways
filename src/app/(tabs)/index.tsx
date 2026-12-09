import { router } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import { Icon } from '../../components/Icon';
import { SparkDeck } from '../../components/SparkDeck';
import { Bubble, Card, Patch, ProgressBar, Screen, SectionHeader, T, Tappable } from '../../components/ui';
import { confidenceBuilder, sparksForDay } from '../../data/content';
import { addDays, dayKey, daysUntil, greeting, shortDate } from '../../data/dates';
import { useStore } from '../../data/store';
import { goalTypeMeta } from '../../data/types';
import { track } from '../../lib/cloud';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';

const WEEKDAYS_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEKDAYS_SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export default function Home() {
  const { colors, cat } = useTheme();
  const { state, streak, markSparkRead, toggleReaction } = useStore();
  const cards = useMemo(() => sparksForDay(), []);
  const now = new Date();
  const today = dayKey(now);
  const weekday = WEEKDAYS_FULL[now.getDay()];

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

  const steps = [
    {
      label: 'Read your spark',
      sub: sparkRead ? 'Stitched' : '+5 XP',
      done: sparkRead,
      onStart: () => markSparkRead(),
    },
    {
      label: nextStep ? nextStep.title : "Today's challenge",
      sub: stepDoneToday ? 'Stitched' : `${nextStep?.minutes ?? 5} min · +${nextStep?.xp ?? 20} XP`,
      done: stepDoneToday,
      onStart: () => router.navigate('/(tabs)/path'),
    },
    {
      label: 'Reflect in journal',
      sub: reflectedToday ? 'Stitched' : '+15 XP',
      done: reflectedToday,
      onStart: () => router.navigate('/(tabs)/journal'),
    },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const firstPendingIdx = steps.findIndex((s) => !s.done);

  const sashColors = [cat.coral, cat.sunshine, cat.lavender, cat.sky, cat.pink, cat.sunshine, cat.coral];
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(now, i);
    const key = dayKey(d);
    const isToday = i === 0;
    const showedUp = isToday ? stepDoneToday || reflectedToday : true;
    return { key, letter: WEEKDAYS_SHORT[d.getDay()], showedUp, isToday, color: sashColors[i] };
  });

  const activeGoals = state.goals.filter((g) => !g.completedAt).slice(0, 2);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <T v="display" accessibilityRole="header">
            Today
          </T>
          <T v="label" c="muted">
            {weekday} · {greeting(now)}, {state.user?.firstName}
          </T>
        </View>
        <View style={{ alignItems: 'flex-end' }} accessibilityLabel={`${streak} day streak`}>
          <T style={{ fontFamily: fonts.black, fontSize: 32, lineHeight: 34 }} color={cat.coral}>
            {streak}
          </T>
          <T v="caption" c="muted">
            day streak
          </T>
        </View>
      </View>

      {/* 7-day merit sash */}
      <View
        style={{
          marginHorizontal: -24,
          paddingHorizontal: 24,
          paddingVertical: 12,
          backgroundColor: colors.primary,
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          transform: [{ rotate: '-2deg' }],
        }}
      >
        {weekDays.map((d) => (
          <View key={d.key} style={{ alignItems: 'center' }} accessibilityLabel={`${d.letter}: ${d.showedUp ? 'stitched' : 'not yet'}`}>
            {d.showedUp ? (
              <Patch
                status="earned"
                color={d.color}
                rimColor="#FFFFFF"
                iconColor={colors.onPrimary}
                size={36}
                label={d.letter}
              />
            ) : (
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  borderWidth: 1.5,
                  borderStyle: 'dashed',
                  borderColor: colors.onPrimary,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <T v="label" color={colors.onPrimary} style={{ fontFamily: fonts.extrabold }}>
                  {d.letter}
                </T>
              </View>
            )}
          </View>
        ))}
      </View>

      <SparkDeck
        cards={cards}
        liked={state.reactions.liked}
        saved={state.reactions.saved}
        onReact={toggleReaction}
        onSwipe={(i) => track('spark_swiped', { index: i })}
      />

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T v="heading">Today&apos;s 3 steps</T>
        <T v="caption" c="muted">
          {doneCount} of 3 stitched
        </T>
      </View>

      <Card style={{ paddingHorizontal: 16, paddingVertical: 8, gap: 0, borderRadius: 22 }}>
        {steps.map((s, i) => {
          const isNext = i === firstPendingIdx;
          return (
            <View
              key={s.label}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingVertical: 12,
                borderTopWidth: i > 0 ? 1 : 0,
                borderTopColor: colors.border,
              }}
            >
              <Patch
                status={s.done ? 'done' : isNext ? 'next' : 'todo'}
                color={s.done ? cat.sunshine : colors.primary}
                size={38}
                icon={s.done ? 'check' : undefined}
                label={s.done ? undefined : String(i + 1).padStart(2, '0')}
              />
              <View style={{ flex: 1, gap: 1 }}>
                <T v="bodyStrong" c={s.done ? 'muted' : 'text'} style={s.done ? { textDecorationLine: 'line-through' } : undefined}>
                  {s.label}
                </T>
                <T v="caption" c="muted">
                  {s.sub}
                </T>
              </View>
              {isNext ? (
                <Tappable
                  onPress={s.onStart}
                  style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: 99, backgroundColor: colors.primary }}
                >
                  <T v="label" color={colors.onPrimary} style={{ fontFamily: fonts.extrabold }}>
                    Start
                  </T>
                </Tappable>
              ) : null}
            </View>
          );
        })}
      </Card>

      <SectionHeader title="Your pathway" action="See all" onAction={() => router.navigate('/(tabs)/path')} />
      <Tappable onPress={() => router.navigate('/(tabs)/path')} accessibilityLabel="Open Confidence Builder pathway">
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 22 }}>
          <Patch status="done" icon={confidenceBuilder.icon} color={cat.coral} size={46} />
          <View style={{ flex: 1, gap: 6 }}>
            <T v="bodyStrong">{confidenceBuilder.title}</T>
            <T v="caption" c="muted">
              {nextStep
                ? `Step ${doneSteps.length + 1} of ${confidenceBuilder.steps.length} · ${nextStep.title}`
                : 'Completed! All 6 steps stitched'}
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
                <Patch status="done" icon={meta.icon} color={c} size={40} />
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
