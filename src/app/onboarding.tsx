import { goBack } from '../lib/nav';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Field } from '../components/Field';
import { Icon } from '../components/Icon';
import { Bubble, Button, Card, IconButton, Screen, T, tap } from '../components/ui';
import { focusMeta, suggestedGoals } from '../data/content';
import { addDays } from '../data/dates';
import { useStore } from '../data/store';
import type { AgeRange, FocusArea, GoalType } from '../data/types';
import { useTheme } from '../theme/ThemeProvider';
import { alpha } from '../theme/tokens';

const ages: { key: AgeRange; label: string }[] = [
  { key: '13-15', label: '13–15' },
  { key: '16-18', label: '16–18' },
  { key: '19-21', label: '19–21' },
  { key: '22+', label: '22+' },
];

const horizons = [
  { label: '2 weeks', days: 14 },
  { label: '1 month', days: 30 },
  { label: '3 months', days: 90 },
];

function Steps({ step }: { step: number }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, flexDirection: 'row', gap: 6 }} accessibilityLabel={`Step ${step} of 3`}>
      {[1, 2, 3].map((i) => (
        <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i <= step ? colors.primary : colors.surface2 }} />
      ))}
    </View>
  );
}

export default function Onboarding() {
  const { colors, cat } = useTheme();
  const { completeOnboarding } = useStore();
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [age, setAge] = useState<AgeRange | null>(null);
  const [under13, setUnder13] = useState(false);
  const [focus, setFocus] = useState<FocusArea | null>(null);
  const [goalIdx, setGoalIdx] = useState<number | 'custom'>(0);
  const [custom, setCustom] = useState('');
  const [horizon, setHorizon] = useState(1);

  const suggestions = focus ? suggestedGoals[focus] : [];

  const finish = (withGoal: boolean) => {
    if (!age || !focus) return;
    let goal;
    if (withGoal) {
      const targetDate = addDays(new Date(), horizons[horizon].days).toISOString();
      if (goalIdx === 'custom') {
        if (custom.trim()) goal = { name: custom, type: 'wellbeing' as GoalType, targetDate, milestones: [] };
      } else {
        const s = suggestions[goalIdx];
        goal = { name: s.name, type: s.type, targetDate, milestones: s.milestones };
      }
    }
    completeOnboarding({ firstName: name, ageRange: age, focus, goal });
    router.replace('/(tabs)');
  };

  if (under13) {
    return (
      <Screen>
        <IconButton icon="chevronLeft" label="Back" onPress={() => setUnder13(false)} />
        <Bubble icon="heart" color={cat.pink} size={64} />
        <T v="title">Pathways is for ages 13 and up</T>
        <T c="muted">
          Thanks for your interest! To keep things safe, Pathways is built for people aged 13+. Ask a parent or guardian about
          other tools made for your age. We haven&apos;t saved anything you typed.
        </T>
        <Button label="Got it" icon={null} onPress={() => { setUnder13(false); setName(''); router.replace('/welcome'); }} />
      </Screen>
    );
  }

  const canNext = step === 1 ? name.trim().length > 0 && !!age : step === 2 ? !!focus : goalIdx !== 'custom' || custom.trim().length > 2;

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <IconButton icon="chevronLeft" label="Back" onPress={() => (step === 1 ? goBack('/welcome') : setStep(step - 1))} />
        <Steps step={step} />
        <T v="label" c="muted">
          {step} of 3
        </T>
      </View>

      {step === 1 && (
        <>
          <View style={{ gap: 6 }}>
            <T v="title" accessibilityRole="header">Nice to meet you!</T>
            <T c="muted">Tell us a little so we can shape your path. You can change this anytime.</T>
          </View>
          <Field label="What should we call you?" placeholder="Your first name" value={name} onChangeText={setName} autoComplete="given-name" maxLength={30} autoFocus />
          <View style={{ gap: 10 }}>
            <T v="label" c="muted">
              How old are you?
            </T>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {ages.map((a) => {
                const sel = age === a.key;
                return (
                  <Pressable
                    key={a.key}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: sel }}
                    onPress={() => { tap(); setAge(a.key); }}
                    style={{ flex: 1, paddingVertical: 12, borderRadius: 14, alignItems: 'center', backgroundColor: sel ? colors.primary : colors.surface, borderWidth: sel ? 0 : 1, borderColor: colors.border }}
                  >
                    <T v="bodyStrong" color={sel ? colors.onPrimary : colors.text}>
                      {a.label}
                    </T>
                  </Pressable>
                );
              })}
            </View>
            <Pressable onPress={() => setUnder13(true)} hitSlop={8} accessibilityRole="link">
              <T v="caption" c="muted">
                I&apos;m under 13
              </T>
            </Pressable>
          </View>
        </>
      )}

      {step === 2 && (
        <>
          <View style={{ gap: 6 }}>
            <T v="title" accessibilityRole="header">What do you want to grow first, {name.trim()}?</T>
            <T c="muted">Pick one. We&apos;ll suggest goals and a pathway to match.</T>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {(Object.keys(focusMeta) as FocusArea[]).map((k) => {
              const m = focusMeta[k];
              const sel = focus === k;
              const c = cat[m.color];
              return (
                <Pressable
                  key={k}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: sel }}
                  onPress={() => { tap(); setFocus(k); setGoalIdx(0); }}
                  style={{
                    flexBasis: '47%',
                    flexGrow: 1,
                    minHeight: 132,
                    padding: 16,
                    gap: 14,
                    borderRadius: 20,
                    backgroundColor: sel ? alpha(colors.primary, 0.08) : colors.surface,
                    borderWidth: sel ? 2 : 1,
                    borderColor: sel ? colors.primary : colors.border,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Bubble icon={m.icon} color={c} size={44} />
                    {sel ? (
                      <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
                        <Icon name="check" size={14} color={colors.onPrimary} strokeWidth={3} />
                      </View>
                    ) : null}
                  </View>
                  <T v="bodyStrong">{m.label}</T>
                </Pressable>
              );
            })}
          </View>
        </>
      )}

      {step === 3 && focus && (
        <>
          <View style={{ gap: 6 }}>
            <T v="title" accessibilityRole="header">Set your first goal</T>
            <T c="muted">Choose one to start with, or write your own. Small is perfect.</T>
          </View>
          <View style={{ gap: 10 }}>
            {suggestions.map((s, i) => {
              const sel = goalIdx === i;
              return (
                <Pressable key={s.name} accessibilityRole="radio" accessibilityState={{ selected: sel }} onPress={() => { tap(); setGoalIdx(i); }}>
                  <Card borderColor={sel ? colors.primary : undefined} tint={sel ? colors.primary : undefined} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: sel ? 2 : 1 }}>
                    <View style={{ flex: 1, gap: 4 }}>
                      <T v="bodyStrong">{s.name}</T>
                      <T v="caption" c="muted">
                        {s.milestones.length} milestones · {s.milestones[0]} → …
                      </T>
                    </View>
                    <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: sel ? colors.primary : colors.border, alignItems: 'center', justifyContent: 'center' }}>
                      {sel ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary }} /> : null}
                    </View>
                  </Card>
                </Pressable>
              );
            })}
            <Pressable accessibilityRole="radio" accessibilityState={{ selected: goalIdx === 'custom' }} onPress={() => setGoalIdx('custom')}>
              <Card borderColor={goalIdx === 'custom' ? colors.primary : undefined} style={{ borderWidth: goalIdx === 'custom' ? 2 : 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Icon name="pencil" size={16} color={colors.primary} />
                  <T v="bodyStrong">Write my own</T>
                </View>
                {goalIdx === 'custom' ? <Field placeholder="e.g. Learn 10 songs on guitar" value={custom} onChangeText={setCustom} maxLength={60} autoFocus /> : null}
              </Card>
            </Pressable>
          </View>
          <View style={{ gap: 10 }}>
            <T v="label" c="muted">
              When do you want to reach it?
            </T>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {horizons.map((h, i) => {
                const sel = horizon === i;
                return (
                  <Pressable
                    key={h.label}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: sel }}
                    onPress={() => { tap(); setHorizon(i); }}
                    style={{ flex: 1, paddingVertical: 12, borderRadius: 14, alignItems: 'center', backgroundColor: sel ? alpha(colors.primary, 0.16) : colors.surface, borderWidth: 1.5, borderColor: sel ? colors.primary : colors.border }}
                  >
                    <T v="label" color={sel ? colors.primary : colors.text}>
                      {h.label}
                    </T>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </>
      )}

      <View style={{ gap: 10, marginTop: 4 }}>
        <Button label={step < 3 ? 'Continue' : 'Start my journey'} disabled={!canNext} onPress={() => (step < 3 ? setStep(step + 1) : finish(true))} />
        {step === 3 ? <Button label="Skip for now" variant="ghost" icon={null} onPress={() => finish(false)} /> : null}
      </View>
    </Screen>
  );
}
