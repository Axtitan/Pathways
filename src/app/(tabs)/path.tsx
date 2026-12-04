import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, useWindowDimensions, View } from 'react-native';
import { Icon } from '../../components/Icon';
import { Bubble, Button, Card, Chip, MAX_WIDTH, ProgressBar, Screen, SectionHeader, T, tap } from '../../components/ui';
import { comingSoonPathways, confidenceBuilder, levelFor, type PathwayStep } from '../../data/content';
import { useStore } from '../../data/store';
import { useSingleFlight } from '../../lib/useSingleFlight';
import { useTheme } from '../../theme/ThemeProvider';
import { alpha } from '../../theme/tokens';

export default function Path() {
  const { colors, cat } = useTheme();
  const { width } = useWindowDimensions();
  const { state, completeStep } = useStore();
  const pw = state.pathways.find((p) => p.id === confidenceBuilder.id);
  const done = pw?.completedSteps ?? [];
  const steps = confidenceBuilder.steps;
  const currentIdx = Math.min(done.length, steps.length - 1);
  const allDone = done.length === steps.length;
  const level = levelFor(state.xp);

  const cardW = Math.min(width, MAX_WIDTH) - 48 - 40;
  const listRef = useRef<FlatList<PathwayStep>>(null);
  const [visible, setVisible] = useState(currentIdx);

  useEffect(() => {
    const t = setTimeout(() => listRef.current?.scrollToIndex({ index: currentIdx, animated: false }), 50);
    return () => clearTimeout(t);
  }, [currentIdx]);

  const onViewable = useRef(({ viewableItems }: { viewableItems: { index?: number | null }[] }) => {
    if (viewableItems[0]?.index != null) setVisible(viewableItems[0].index);
  }).current;

  const statusOf = (i: number) => (done.includes(steps[i].id) ? 'done' : i === done.length ? 'now' : 'locked');
  const focused = steps[visible] ?? steps[currentIdx];
  const focusedStatus = statusOf(steps.indexOf(focused));

  const complete = () => {
    const step = steps[done.length];
    if (!step) return;
    tap('success');
    const { xp, newBadges } = completeStep(step.id);
    router.push({ pathname: '/celebrate', params: { kind: 'step', stepId: step.id, xp: String(xp), badges: newBadges.join(',') } });
  };
  // A double-tap would otherwise open two celebration screens and log the step twice.
  const [completeOnce, completing] = useSingleFlight(complete, 1000);

  return (
    <Screen
      padBottom={170}
      footer={(bottomInset) => (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border }}>
          <View style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 14, paddingBottom: 14 + bottomInset, gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <T v="bodyStrong" c="primary">
                {Math.round((done.length / steps.length) * 100)}%
              </T>
              <ProgressBar value={done.length / steps.length} />
              <T v="caption" c="muted">
                {done.length}/{steps.length}
              </T>
            </View>
            {allDone ? (
              <Button label="Pathway complete! Reflect" icon="pencil" onPress={() => router.navigate('/(tabs)/journal')} />
            ) : (
              <Button label={`Complete step ${done.length + 1}`} icon="check" disabled={completing} onPress={completeOnce} />
            )}
          </View>
        </View>
      )}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T v="overline" color={cat.coral}>
          Pathway
        </T>
        <View
          accessibilityLabel={`Level ${level.level}, ${level.name}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 6, paddingRight: 14, borderRadius: 99, backgroundColor: alpha(cat.sunshine, 0.14), borderWidth: 1, borderColor: alpha(cat.sunshine, 0.4) }}
        >
          <Bubble icon="award" color={cat.sunshine} size={30} solid round />
          <T v="label" color={cat.sunshine}>
            Lv {level.level} · {level.name}
          </T>
        </View>
      </View>
      <View style={{ gap: 6, marginTop: -10 }}>
        <T v="display" accessibilityRole="header">
          {confidenceBuilder.title}
        </T>
        <T c="muted">{confidenceBuilder.tagline}</T>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <ProgressBar value={level.progress} color={cat.sunshine} height={10} />
        <T v="label" c="muted">
          {state.xp} / {level.next} XP
        </T>
      </View>

      <View style={{ marginHorizontal: -24 }}>
        <FlatList
          ref={listRef}
          data={steps}
          horizontal
          keyExtractor={(s) => s.id}
          showsHorizontalScrollIndicator={false}
          snapToInterval={cardW + 12}
          decelerationRate="fast"
          contentContainerStyle={{ paddingHorizontal: 24, gap: 12 }}
          getItemLayout={(_, index) => ({ length: cardW + 12, offset: (cardW + 12) * index, index })}
          onViewableItemsChanged={onViewable}
          viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
          renderItem={({ item, index }) => {
            const st = statusOf(index);
            const c = cat[item.color];
            const locked = st === 'locked';
            return (
              <Card
                tint={locked ? undefined : c}
                borderColor={st === 'now' ? alpha(c, 0.6) : undefined}
                style={{ width: cardW, minHeight: 290, padding: 22, gap: 14, borderRadius: 28, opacity: locked ? 0.6 : 1, borderWidth: st === 'now' ? 1.5 : 1 }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Bubble icon={locked ? 'lock' : item.icon} color={locked ? colors.muted : c} size={52} />
                  <Chip label={st === 'done' ? `Step ${index + 1} · Done` : st === 'now' ? `Step ${index + 1} · Now` : `Step ${index + 1}`} color={st === 'done' ? colors.primary : locked ? colors.muted : c} icon={st === 'done' ? 'check' : undefined} />
                </View>
                <T v="title" c={locked ? 'muted' : 'text'}>
                  {item.title}
                </T>
                <T c="muted">{locked ? `Unlocks after step ${index}. ${item.summary}` : item.challenge}</T>
                <View style={{ flex: 1 }} />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Chip label={`${item.minutes} min`} color={cat.sky} icon="clock" v="caption" />
                  <Chip label={`+${item.xp} XP`} color={cat.sunshine} icon="star" v="caption" />
                </View>
              </Card>
            );
          }}
        />
      </View>

      {focusedStatus !== 'locked' ? (
        <Card tint={cat.lavender} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
          <Icon name="book" size={20} color={cat.lavender} />
          <View style={{ flex: 1, gap: 4 }}>
            <T v="overline" color={cat.lavender}>
              Reflect after
            </T>
            <T v="label">{focused.reflection}</T>
          </View>
        </Card>
      ) : null}

      <SectionHeader title="All steps" action={`${done.length} of ${steps.length} done`} />
      <Card style={{ padding: 8, gap: 0, borderRadius: 24 }}>
        {steps.map((s, i) => {
          const st = statusOf(i);
          const c = cat[s.color];
          return (
            <Pressable
              key={s.id}
              disabled={st === 'locked'}
              onPress={() => listRef.current?.scrollToIndex({ index: i, animated: true })}
              accessibilityRole="button"
              accessibilityState={{ disabled: st === 'locked' }}
              accessibilityLabel={`Step ${i + 1}, ${s.title}, ${st === 'done' ? 'completed' : st === 'now' ? 'in progress' : 'locked'}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: 16, backgroundColor: st === 'now' ? alpha(cat.coral, 0.1) : 'transparent' }}
            >
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: st === 'done' ? colors.primary : st === 'now' ? c : 'transparent',
                  borderWidth: st === 'locked' ? 2 : 0,
                  borderColor: colors.border,
                }}
              >
                {st === 'done' ? (
                  <Icon name="check" size={16} color={colors.onPrimary} strokeWidth={3} />
                ) : st === 'now' ? (
                  <T v="label" color={colors.bg}>
                    {i + 1}
                  </T>
                ) : (
                  <Icon name="lock" size={14} color={colors.muted} />
                )}
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <T v="bodyStrong" c={st === 'locked' ? 'muted' : 'text'}>
                  {s.title}
                </T>
                <T v="caption" color={st === 'now' ? cat.coral : colors.muted}>
                  {st === 'done' ? 'Completed' : st === 'now' ? `In progress · +${s.xp} XP` : `Unlocks after step ${i}`}
                </T>
              </View>
              {st !== 'locked' ? <Icon name="chevronRight" size={18} color={colors.muted} /> : null}
            </Pressable>
          );
        })}
      </Card>

      <SectionHeader title="More pathways" />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {comingSoonPathways.map((p) => (
          <Card key={p.id} style={{ flex: 1, gap: 10, opacity: 0.75 }}>
            <Bubble icon={p.icon} color={cat[p.color]} />
            <T v="bodyStrong">{p.title}</T>
            <Chip label="Coming soon" color={colors.muted} v="caption" />
          </Card>
        ))}
      </View>
    </Screen>
  );
}
