import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  LayoutAnimation,
  Platform,
  Pressable,
  TextInput,
  UIManager,
  View,
} from "react-native";
import { Icon } from "../../components/Icon";
import {
  Arrive,
  CheckpointCard,
  PlanButton,
  PlanNote,
  PlanSkeleton,
} from "../../components/Planner";
import { coachErrorOf, coachErrorText, planCheckpoints } from "../../lib/coach";
import {
  Card,
  Checkbox,
  Chip,
  Patch,
  ProgressBar,
  Screen,
  Segmented,
  T,
  Tappable,
  tap,
} from "../../components/ui";
import { daysUntil, shortDate } from "../../data/dates";
import { useStore } from "../../data/store";
import { goalTypeMeta, type DraftMilestone, type Goal } from "../../data/types";
import { useTheme } from "../../theme/ThemeProvider";
import { alpha, fonts } from "../../theme/tokens";

if (Platform.OS === "android")
  UIManager.setLayoutAnimationEnabledExperimental?.(true);

const pctOf = (g: Goal) =>
  g.milestones.length
    ? g.milestones.filter((m) => m.done).length / g.milestones.length
    : g.completedAt
      ? 1
      : 0;

/** Asks the planner for a goal's first checkpoints, or the next few once some exist. */
function GoalPlanner({ goal }: { goal: Goal }) {
  const { colors } = useTheme();
  const { state, addMilestones } = useStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ideas, setIdeas] = useState<DraftMilestone[]>([]);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  const first = goal.milestones.length === 0;
  const run = async () => {
    if (!state.user || busy) return;
    const ctrl = new AbortController();
    pending.current = ctrl;
    setBusy(true);
    setError(null);
    setIdeas([]);
    try {
      const plan = await planCheckpoints(
        state.user,
        {
          name: goal.name,
          type: goal.type,
          targetDate: goal.targetDate,
          existing: goal.milestones,
        },
        ctrl.signal,
      );
      if (!ctrl.signal.aborted) {
        LayoutAnimation.easeInEaseOut();
        setIdeas(plan.checkpoints);
      }
    } catch (e) {
      if (!ctrl.signal.aborted) setError(coachErrorText[coachErrorOf(e)]);
    } finally {
      if (pending.current === ctrl) {
        pending.current = null;
        setBusy(false);
      }
    }
  };

  const take = (items: DraftMilestone[]) => {
    tap("success");
    LayoutAnimation.easeInEaseOut();
    addMilestones(goal.id, items);
    setIdeas((all) => all.filter((x) => !items.includes(x)));
  };

  if (goal.completedAt) return null;
  return (
    <View style={{ gap: 10 }}>
      {ideas.length === 0 ? (
        <PlanButton
          label={first ? "Plan checkpoints for me" : "Suggest what's next"}
          busyLabel={first ? "Mapping your checkpoints…" : "Looking at your progress…"}
          busy={busy}
          onPress={run}
        />
      ) : null}
      {error ? (
        <PlanNote
          text={error}
          onRetry={error === coachErrorText.not_ready ? undefined : run}
        />
      ) : null}
      {busy ? <PlanSkeleton rows={first ? 4 : 2} /> : null}
      {ideas.length > 0 ? (
        <View style={{ gap: 10 }}>
          <T v="overline" c="muted">
            {first ? "Suggested checkpoints" : "Suggested next"}
          </T>
          {ideas.map((m, i) => (
            <Arrive key={`${m.title}-${i}`} index={i}>
              <CheckpointCard
                item={m}
                index={goal.milestones.length + i}
                trailing={
                  <Tappable
                    accessibilityLabel={`Add ${m.title}`}
                    onPress={() => take([m])}
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 17,
                      backgroundColor: alpha(colors.primary, 0.14),
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon name="plus" size={16} color={colors.primary} />
                  </Tappable>
                }
              />
            </Arrive>
          ))}
          <View style={{ flexDirection: "row", gap: 16, alignItems: "center" }}>
            <Tappable
              accessibilityLabel="Add all suggested checkpoints"
              onPress={() => take(ideas)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                paddingHorizontal: 14,
                paddingVertical: 9,
                borderRadius: 99,
                backgroundColor: colors.text,
              }}
            >
              <Icon name="check" size={15} color={colors.bg} />
              <T v="label" color={colors.bg}>
                Add {ideas.length > 1 ? `all ${ideas.length}` : "it"}
              </T>
            </Tappable>
            <Tappable accessibilityLabel="Try different suggestions" onPress={run}>
              <T v="label" c="muted">
                Try different ones
              </T>
            </Tappable>
            <Tappable
              accessibilityLabel="Dismiss suggestions"
              onPress={() => {
                LayoutAnimation.easeInEaseOut();
                setIdeas([]);
              }}
            >
              <T v="label" c="muted">
                Not now
              </T>
            </Tappable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

function GoalCard({
  goal,
  expanded,
  onToggle,
}: {
  goal: Goal;
  expanded: boolean;
  onToggle: () => void;
}) {
  const { colors, cat, mode } = useTheme();
  const { toggleMilestone, addMilestone } = useStore();
  const [draft, setDraft] = useState("");
  const meta = goalTypeMeta[goal.type];
  const c = cat[meta.color];
  const pct = pctOf(goal);
  const left = daysUntil(goal.targetDate);
  const urgent = !goal.completedAt && left <= 3;
  const done = goal.milestones.filter((m) => m.done).length;

  return (
    <Card
      borderColor={expanded ? alpha(c, 0.5) : undefined}
      style={{ padding: 18, borderRadius: 24 }}
    >
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${goal.name}, ${Math.round(pct * 100)} percent`}
        style={{ gap: 12 }}
      >
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <Chip label={meta.label} color={c} icon={meta.icon} />
          <T
            v="caption"
            color={
              goal.completedAt
                ? colors.primary
                : urgent
                  ? cat.coral
                  : colors.muted
            }
          >
            {goal.completedAt
              ? "Completed"
              : left > 0
                ? `${left} days left`
                : left === 0
                  ? "Due today"
                  : `${-left} days over`}
          </T>
        </View>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
          }}
        >
          <T v="title" style={{ flex: 1, fontSize: 20, lineHeight: 26 }}>
            {goal.name}
          </T>
          <Icon
            name={expanded ? "chevronDown" : "chevronRight"}
            size={18}
            color={colors.muted}
          />
        </View>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              flexWrap: "wrap",
              flex: 1,
            }}
          >
            {goal.milestones.length > 0 ? (
              goal.milestones.map((m) => (
                <Patch
                  key={m.id}
                  status={m.done ? "done" : "todo"}
                  color={c}
                  size={22}
                />
              ))
            ) : (
              <Patch
                status={goal.completedAt ? "done" : "todo"}
                color={c}
                size={22}
              />
            )}
          </View>
          <T v="caption" c="muted">
            {done} of {goal.milestones.length} · {shortDate(goal.targetDate)}
          </T>
        </View>
        <ProgressBar value={pct} color={c} height={6} />
      </Pressable>

      {expanded ? (
        <View style={{ gap: 12 }}>
          <View style={{ height: 1, backgroundColor: colors.border }} />
          {goal.milestones.length === 0 ? (
            <T v="label" c="muted">
              Break it into small checkpoints. Each one you tick earns XP.
            </T>
          ) : null}
          {goal.milestones.map((m) => (
            <Pressable
              key={m.id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: m.done }}
              onPress={() => {
                tap();
                const { goalCompleted } = toggleMilestone(goal.id, m.id);
                if (goalCompleted)
                  router.push({
                    pathname: "/celebrate",
                    params: { kind: "goal", title: goal.name },
                  });
              }}
              style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
            >
              <Checkbox checked={m.done} color={c} />
              <View style={{ flex: 1, gap: 2 }}>
                <T
                  v="label"
                  c={m.done ? "muted" : "text"}
                  style={m.done ? { textDecorationLine: "line-through" } : undefined}
                >
                  {m.title}
                </T>
                {!m.done && (m.note || m.due) ? (
                  <T v="caption" c="muted">
                    {m.due ? (
                      <T v="caption" color={cat.sky} style={{ fontFamily: fonts.bold }}>
                        {`by ${shortDate(m.due)}`}
                        {m.note ? " · " : ""}
                      </T>
                    ) : null}
                    {m.note ?? ""}
                  </T>
                ) : null}
              </View>
            </Pressable>
          ))}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Add a checkpoint…"
              placeholderTextColor={colors.muted}
              accessibilityLabel="New checkpoint"
              onSubmitEditing={() => {
                addMilestone(goal.id, draft);
                setDraft("");
              }}
              returnKeyType="done"
              style={
                {
                  flex: 1,
                  fontFamily: fonts.semibold,
                  fontSize: 14,
                  color: colors.text,
                  borderColor: colors.muted,
                  borderWidth: 1.5,
                  borderStyle: "dashed",
                  borderRadius: 99,
                  paddingHorizontal: 16,
                  paddingVertical: 10,
                  outlineStyle: "none",
                } as object
              }
            />
            <Tappable
              accessibilityLabel="Add checkpoint"
              onPress={() => {
                addMilestone(goal.id, draft);
                setDraft("");
              }}
              style={{
                width: 40,
                height: 40,
                borderRadius: 60,
                backgroundColor: colors.text,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="plus" size={18} color={colors.bg} />
            </Tappable>
          </View>
          <GoalPlanner goal={goal} />
          <Tappable
            onPress={() =>
              router.push({ pathname: "/goal/edit", params: { id: goal.id } })
            }
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              paddingVertical: 10,
              borderRadius: 50,
              borderColor: mode === "dark" ? "#FFFFFF" : "#000000",
              borderWidth: 2,
            }}
          >
            <Icon name="pencil" size={16} color={colors.text} />
            <T v="label">Edit goal</T>
          </Tappable>
        </View>
      ) : null}
    </Card>
  );
}

export default function Goals() {
  const { colors } = useTheme();
  const { state } = useStore();
  const [tab, setTab] = useState<"active" | "done">("active");
  const [open, setOpen] = useState<string | null>(
    state.goals.find((g) => !g.completedAt)?.id ?? null,
  );

  const active = state.goals.filter((g) => !g.completedAt);
  const completed = state.goals.filter((g) => g.completedAt);
  const list = tab === "active" ? active : completed;

  return (
    <Screen
      padBottom={110}
      footer={(bottomInset) => (
        <View style={{ position: "absolute", right: 24, bottom: 20 + bottomInset, zIndex: 10 }}>
          <Tappable
            onPress={() => router.push("/goal/edit")}
            accessibilityLabel="Add new goal"
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              paddingHorizontal: 20,
              paddingVertical: 16,
              borderRadius: 60,
              backgroundColor: colors.primary,
              shadowColor: colors.primary,
              shadowOpacity: 0.4,
              shadowRadius: 18,
              shadowOffset: { width: 0, height: 8 },
              elevation: 6,
            }}
          >
            <Icon name="plus" size={20} color={colors.onPrimary} />
            <T v="bodyStrong" color={colors.onPrimary}>
              New goal
            </T>
          </Tappable>
        </View>
      )}
    >
      <View style={{ gap: 4 }}>
        <T v="display" accessibilityRole="header">
          Goals
        </T>
        <T c="muted">
          {active.length} active · {completed.length} completed
        </T>
      </View>
      <Segmented
        options={[
          { key: "active", label: "Active" },
          { key: "done", label: "Completed" },
        ]}
        value={tab}
        onChange={setTab}
      />
      {list.length === 0 ? (
        <Card style={{ alignItems: "center", paddingVertical: 32, gap: 10 }}>
          <Icon
            name={tab === "active" ? "target" : "trophy"}
            size={36}
            color={colors.primary}
          />
          <T v="heading" center>
            {tab === "active"
              ? "No active goals yet"
              : "Your wins will live here"}
          </T>
          <T v="label" c="muted" center>
            {tab === "active"
              ? 'Tap "New goal" to set something small you can start this week.'
              : "Finish all milestones of a goal to complete it."}
          </T>
        </Card>
      ) : (
        list.map((g) => (
          <GoalCard
            key={g.id}
            goal={g}
            expanded={open === g.id}
            onToggle={() => {
              LayoutAnimation.configureNext(
                LayoutAnimation.Presets.easeInEaseOut,
              );
              setOpen(open === g.id ? null : g.id);
            }}
          />
        ))
      )}
    </Screen>
  );
}
