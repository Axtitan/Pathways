import { goBack } from '../../lib/nav';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Platform, Pressable, View } from 'react-native';
import { Field } from '../../components/Field';
import { Icon } from '../../components/Icon';
import { Arrive, PlanButton, PlanNote, PlanSkeleton } from '../../components/Planner';
import { coachErrorOf, coachErrorText, planCheckpoints } from '../../lib/coach';
import { Button, IconButton, Screen, T, tap } from '../../components/ui';
import { addDays, daysUntil, shortDate } from '../../data/dates';
import { useStore } from '../../data/store';
import { useSingleFlight } from '../../lib/useSingleFlight';
import { goalTypeMeta, type DraftMilestone, type GoalType } from '../../data/types';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';

const horizons = [
  { label: '1 week', days: 7 },
  { label: '2 weeks', days: 14 },
  { label: '1 month', days: 30 },
  { label: '3 months', days: 90 },
  { label: '6 months', days: 180 },
  { label: '1 year', days: 365 },
];

function confirm(message: string, onYes: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm(message)) onYes();
    return;
  }
  Alert.alert(message, undefined, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: onYes },
  ]);
}

export default function EditGoal() {
  const { colors, cat } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { state, addGoal, updateGoal, deleteGoal } = useStore();
  const existing = state.goals.find((g) => g.id === id);

  const [name, setName] = useState(existing?.name ?? '');
  const [kind, setKind] = useState<GoalType>(existing?.type ?? 'learning');
  const [target, setTarget] = useState(existing?.targetDate ?? addDays(new Date(), 30).toISOString());
  const [milestones, setMilestones] = useState<DraftMilestone[]>([{ title: '' }, { title: '' }]);
  // The planner may pick the goal type, but never over one the person chose.
  const [kindTouched, setKindTouched] = useState(Boolean(existing));
  const [planning, setPlanning] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [planned, setPlanned] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  const plan = async () => {
    if (!state.user || name.trim().length < 3 || planning) return;
    pending.current?.abort();
    const ctrl = new AbortController();
    pending.current = ctrl;
    setPlanning(true);
    setPlanError(null);
    try {
      const result = await planCheckpoints(
        state.user,
        { name, type: kindTouched ? kind : undefined, targetDate: target },
        ctrl.signal,
      );
      if (ctrl.signal.aborted) return;
      setMilestones(result.checkpoints);
      if (!kindTouched) setKind(result.type);
      setPlanned(true);
      tap('success');
    } catch (e) {
      if (!ctrl.signal.aborted) setPlanError(coachErrorText[coachErrorOf(e)]);
    } finally {
      if (pending.current === ctrl) {
        pending.current = null;
        setPlanning(false);
      }
    }
  };

  const save = () => {
    if (!name.trim()) return;
    if (existing) updateGoal(existing.id, { name: name.trim(), type: kind, targetDate: target });
    else addGoal({ name, type: kind, targetDate: target, milestones });
    goBack('/(tabs)/goals');
  };
  const [saveOnce, saving] = useSingleFlight(save);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton icon="x" label="Close" onPress={() => goBack('/(tabs)/goals')} />
        <T v="title">{existing ? 'Edit goal' : 'New goal'}</T>
        {existing ? (
          <IconButton
            icon="trash"
            label="Delete goal"
            color={cat.coral}
            onPress={() =>
              confirm(`Delete "${existing.name}"?`, () => {
                deleteGoal(existing.id);
                goBack('/(tabs)/goals');
              })
            }
          />
        ) : (
          <View style={{ width: 40 }} />
        )}
      </View>

      <Field label="What do you want to achieve?" placeholder="e.g. Run a 5K" value={name} onChangeText={setName} maxLength={60} autoFocus={!existing} />

      <View style={{ gap: 10 }}>
        <T v="label" c="muted">
          Type
        </T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(Object.keys(goalTypeMeta) as GoalType[]).map((t) => {
            const m = goalTypeMeta[t];
            const c = cat[m.color];
            const sel = kind === t;
            return (
              <Pressable
                key={t}
                accessibilityRole="radio"
                accessibilityState={{ selected: sel }}
                onPress={() => { tap(); setKind(t); setKindTouched(true); }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                  borderRadius: 99,
                  borderWidth: 1.5,
                  borderColor: sel ? c : colors.border,
                  backgroundColor: sel ? c : colors.surface,
                }}
              >
                <Icon name={m.icon} size={16} color={sel ? colors.bg : c} />
                <T v="label" color={sel ? colors.bg : colors.text}>
                  {m.label}
                </T>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={{ gap: 10 }}>
        <T v="label" c="muted">
          Target date · {shortDate(target)} ({Math.max(0, daysUntil(target))} days)
        </T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {horizons.map((h) => {
            const iso = addDays(new Date(), h.days).toISOString();
            const sel = Math.abs(daysUntil(target) - h.days) <= 1;
            return (
              <Pressable
                key={h.label}
                accessibilityRole="radio"
                accessibilityState={{ selected: sel }}
                onPress={() => { tap(); setTarget(iso); }}
                style={{
                  flexBasis: '31%',
                  flexGrow: 1,
                  paddingVertical: 12,
                  borderRadius: 99,
                  alignItems: 'center',
                  borderWidth: 1.5,
                  borderColor: sel ? colors.text : colors.border,
                  backgroundColor: sel ? colors.text : colors.surface,
                }}
              >
                <T v="label" color={sel ? colors.bg : colors.text}>
                  {h.label}
                </T>
              </Pressable>
            );
          })}
        </View>
      </View>

      {!existing ? (
        <View style={{ gap: 12 }}>
          <View style={{ gap: 4 }}>
            <T v="label" c="muted">
              Checkpoints
            </T>
            <T v="caption" c="muted">
              Small steps on the way there. Write your own, or let the planner map them out for this exact goal.
            </T>
          </View>
          <PlanButton
            label={planned ? 'Try different ones' : 'Plan them for me'}
            busyLabel="Mapping your checkpoints…"
            busy={planning}
            disabled={name.trim().length < 3}
            onPress={plan}
          />
          {planError ? <PlanNote text={planError} onRetry={planError === coachErrorText.not_ready ? undefined : plan} /> : null}
          {planning ? (
            <PlanSkeleton rows={4} />
          ) : (
            milestones.map((m, i) => (
              <Arrive key={planned ? `p${i}-${m.title}` : i} index={planned ? i : 0}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                  <View style={{ flex: 1, gap: 6 }}>
                    <Field
                      placeholder={i === 0 ? 'e.g. Run 1K without stopping' : 'Next step…'}
                      value={m.title}
                      accessibilityLabel={`Checkpoint ${i + 1}`}
                      onChangeText={(v) => setMilestones((all) => all.map((x, j) => (j === i ? { ...x, title: v } : x)))}
                      maxLength={60}
                    />
                    {m.note || m.due ? (
                      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 6, alignItems: 'flex-start' }}>
                        {m.due ? (
                          <T v="caption" color={cat.sky} style={{ fontFamily: fonts.bold }}>
                            by {shortDate(m.due)}
                          </T>
                        ) : null}
                        {m.note ? (
                          <T v="caption" c="muted" style={{ flex: 1 }}>
                            {m.note}
                          </T>
                        ) : null}
                      </View>
                    ) : null}
                  </View>
                  {milestones.length > 1 ? (
                    <IconButton
                      icon="x"
                      label={`Remove checkpoint ${i + 1}`}
                      color={colors.muted}
                      onPress={() => setMilestones((all) => all.filter((_, j) => j !== i))}
                    />
                  ) : null}
                </View>
              </Arrive>
            ))
          )}
          {milestones.length < 8 && !planning ? (
            <Pressable onPress={() => setMilestones((all) => [...all, { title: '' }])} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} accessibilityRole="button">
              <Icon name="plus" size={16} color={colors.primary} />
              <T v="label" c="primary">
                Add checkpoint
              </T>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <Button label={existing ? 'Save changes' : 'Create goal'} icon={existing ? 'check' : 'plus'} disabled={!name.trim() || saving} onPress={saveOnce} />
    </Screen>
  );
}
