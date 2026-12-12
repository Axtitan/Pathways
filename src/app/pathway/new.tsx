// Make your own pathway: the person names what they want to get better at and
// the planner designs a short guided pathway around their age and focus.
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Field } from '../../components/Field';
import { Icon } from '../../components/Icon';
import { Arrive, PlanNote, PlanSkeleton } from '../../components/Planner';
import { Button, Card, Chip, IconButton, Patch, Screen, T, tap } from '../../components/ui';
import { useStore } from '../../data/store';
import type { FocusArea } from '../../data/types';
import { coachErrorOf, coachErrorText, planPathway } from '../../lib/coach';
import type { PathwayResult } from '../../lib/coachSchema';
import { goBack } from '../../lib/nav';
import { useTheme } from '../../theme/ThemeProvider';
import { alpha, fonts } from '../../theme/tokens';

const STARTERS: Record<FocusArea, string[]> = {
  confidence: ['Talking to new people', 'Presenting in class', 'Saying no without guilt'],
  career: ['Getting work experience', 'Writing my first CV', 'Calming interview nerves'],
  skill: ['Drawing every day', 'Learning guitar', 'Building my first app'],
  calm: ['Sleeping better', 'Handling exam stress', 'Less time on my phone'],
};

export default function NewPathway() {
  const { colors, cat } = useTheme();
  const { state, addPathway } = useStore();
  const [idea, setIdea] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PathwayResult | null>(null);
  const [asked, setAsked] = useState('');
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  const close = () => goBack('/(tabs)/path');
  const ready = idea.trim().length >= 3;

  const design = async () => {
    if (!state.user || !ready || busy) return;
    pending.current?.abort();
    const ctrl = new AbortController();
    pending.current = ctrl;
    const text = idea.trim();
    setBusy(true);
    setError(null);
    setResult(null);
    setAsked(text);
    try {
      const r = await planPathway(state.user, text, ctrl.signal);
      if (ctrl.signal.aborted) return;
      setResult(r);
      tap('success');
    } catch (e) {
      if (!ctrl.signal.aborted) setError(coachErrorText[coachErrorOf(e)]);
    } finally {
      if (pending.current === ctrl) {
        pending.current = null;
        setBusy(false);
      }
    }
  };

  const start = () => {
    if (!result) return;
    addPathway({ ...result, idea: asked });
    tap('success');
    close();
  };

  const starters = STARTERS[state.user?.focus ?? 'skill'];
  const c = result ? cat[result.color] : colors.primary;

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton icon="x" label="Close" onPress={close} />
        <T v="title">New pathway</T>
        <View style={{ width: 40 }} />
      </View>

      {!result && !busy ? (
        <>
          <View style={{ gap: 8 }}>
            <T v="display" accessibilityRole="header">
              What do you want to get better at?
            </T>
            <T c="muted">
              A skill, a habit, a kind of courage. We’ll turn it into short steps that fit you, one sitting each.
            </T>
          </View>
          <Field
            placeholder="e.g. Drawing people"
            value={idea}
            onChangeText={setIdea}
            maxLength={80}
            autoFocus
            accessibilityLabel="What you want to get better at"
            returnKeyType="go"
            onSubmitEditing={design}
          />
          <View style={{ gap: 10 }}>
            <T v="overline" c="muted">
              Or start from one of these
            </T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {starters.map((s) => {
                const sel = idea.trim() === s;
                return (
                  <Pressable
                    key={s}
                    accessibilityRole="button"
                    accessibilityState={{ selected: sel }}
                    onPress={() => {
                      tap();
                      setIdea(s);
                    }}
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 9,
                      borderRadius: 99,
                      borderWidth: 1.5,
                      borderColor: sel ? colors.text : colors.border,
                      backgroundColor: sel ? colors.text : colors.surface,
                    }}
                  >
                    <T v="label" color={sel ? colors.bg : colors.text}>
                      {s}
                    </T>
                  </Pressable>
                );
              })}
            </View>
          </View>
          {error ? <PlanNote text={error} onRetry={error === coachErrorText.not_ready ? undefined : design} /> : null}
          <Button label="Design my pathway" icon="sparkle" disabled={!ready} onPress={design} />
        </>
      ) : null}

      {busy ? (
        <View style={{ gap: 16 }}>
          <View style={{ gap: 8 }}>
            <T v="display" accessibilityRole="header">
              Designing your steps
            </T>
            <T c="muted">For “{asked}”. This takes a few seconds.</T>
          </View>
          <PlanSkeleton rows={5} />
        </View>
      ) : null}

      {result && !busy ? (
        <>
          <Arrive index={0}>
            <Card style={{ gap: 12, borderRadius: 26, padding: 22, borderColor: alpha(c, 0.5), borderWidth: 1.5 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <Patch status="done" icon={result.icon} color={c} size={52} />
                <View style={{ flex: 1, gap: 4 }}>
                  <T v="overline" color={c}>
                    Your pathway
                  </T>
                  <T v="title">{result.title}</T>
                </View>
              </View>
              <T c="muted">{result.tagline}</T>
            </Card>
          </Arrive>
          <View style={{ gap: 10 }}>
            {result.steps.map((s, i) => (
              <Arrive key={`${s.title}-${i}`} index={i + 1}>
                <View
                  style={{
                    flexDirection: 'row',
                    gap: 12,
                    padding: 14,
                    borderRadius: 18,
                    borderWidth: 1.5,
                    borderColor: colors.border,
                    backgroundColor: colors.surface,
                  }}
                >
                  <View
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 17,
                      backgroundColor: alpha(cat[s.color], 0.16),
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Icon name={s.icon} size={17} color={cat[s.color]} />
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <T v="caption" c="muted" style={{ fontFamily: fonts.extrabold }}>
                      STEP {i + 1}
                    </T>
                    <T v="bodyStrong">{s.title}</T>
                    <T v="caption" c="muted">
                      {s.challenge}
                    </T>
                    <View style={{ marginTop: 4 }}>
                      <Chip label={`${s.minutes} min`} color={cat.sky} icon="clock" v="caption" />
                    </View>
                  </View>
                </View>
              </Arrive>
            ))}
          </View>
          <View style={{ gap: 4 }}>
            <Button label="Start this pathway" icon="check" onPress={start} />
            <Button label="Try a different take" icon="refresh" variant="ghost" onPress={design} />
            <Button
              label="Change what I asked for"
              icon={null}
              variant="ghost"
              onPress={() => {
                setResult(null);
                setError(null);
              }}
            />
          </View>
        </>
      ) : null}
    </Screen>
  );
}
