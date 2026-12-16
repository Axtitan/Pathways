// Congratulations for a streak milestone or a newly earned patch. Colours come
// from the person's theme; the copy names what they just did to earn it.
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  ScrollView,
  Share,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Confetti } from "../components/Confetti";
import { Icon } from "../components/Icon";
import {
  Button,
  Card,
  Chip,
  MAX_WIDTH,
  Patch,
  ProgressBar,
  T,
  tap,
} from "../components/ui";
import { badgeCatalog } from "../data/content";
import { addDays, dayKey } from "../data/dates";
import { useStore } from "../data/store";
import { nextMilestone, type Trigger } from "../lib/milestones";
import { goBack } from "../lib/nav";
import { useTheme } from "../theme/ThemeProvider";
import { alpha, type } from "../theme/tokens";

const native = Platform.OS !== "web";

const STREAK_TITLES: Record<number, string> = {
  3: "Three days running!",
  7: "A whole week!",
  14: "Two weeks strong!",
  21: "Three weeks in!",
  30: "A month of showing up!",
  50: "Fifty days!",
  75: "75 days!",
  100: "One hundred days!",
  150: "150 days!",
  200: "200 days!",
  365: "A full year!",
};

const STREAK_LINES: Record<number, string> = {
  3: "That's how habits start: one small day at a time.",
  7: "Seven days straight. Most people never get this far.",
  14: "Showing up is starting to feel normal. That is the whole idea.",
  21: "This is about how long it takes for a habit to stick.",
  30: "Look back at day one and see how far you have come.",
  50: "This is not a streak any more. It is who you are.",
  75: "Most streaks fade long before this. Yours did not.",
  100: "Triple digits. That is rare, and it is yours.",
  150: "Five months of small steps. They add up.",
  200: "Two hundred days of choosing to grow.",
  365: "Every single day for a year. Take a moment with that.",
};

const KEPT_BY: Record<Trigger, string> = {
  spark: "Reading today's spark kept the chain going.",
  journal: "Your journal entry kept the chain going.",
  goal: "Finishing a goal kept the chain going.",
  step: "Stitching a pathway step kept the chain going.",
  checkpoint: "Ticking off a checkpoint kept the chain going.",
  newGoal: "Setting a new goal kept the chain going.",
  pathway: "Starting a new pathway kept the chain going.",
  other: "You showed up today, and that is what counts.",
};

const EARNED_BY: Record<string, string> = {
  "first-spark":
    "You opened your first Daily Spark. Small sparks start big things.",
  "spark-7":
    "Seven days of Daily Sparks. You’re building a bright daily habit.",
  "spark-collector":
    "You saved three Daily Sparks to come back to when you need them.",
  "streak-3": "Three days in a row. The habit is forming.",
  "streak-7": "A full week without missing a day.",
  "streak-14": "Two full weeks of showing up for yourself.",
  "streak-30": "Thirty days in a row. That kind of consistency changes everything.",
  "goal-setter":
    "You set your first goal. Naming it is the first step to getting it.",
  "milestone-5":
    "Five checkpoints ticked off. Big goals are just small steps stacked up.",
  "goal-getter": "You finished a goal. That is proof you follow through.",
  "first-entry":
    "You wrote your first journal entry. Putting feelings into words is a real skill.",
  "journal-5":
    "Five journal entries written. You’re getting clearer on who you are.",
  "brave-voice": "You completed Speak up. That took real nerve.",
  "pathway-done":
    "You finished Confidence Builder. Look how far you have come.",
  "custom-path":
    "You designed your own pathway. You’re charting your own course.",
  "level-3":
    "You reached Level 3 — Trailblazer. Keep that momentum going.",
};

/** Plays an entrance once, or jumps to the end when Reduce Motion is on. */
function useEntrance(
  duration: number,
  easing = Easing.out(Easing.back(1.6)),
  delay = 0,
) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (!live) return;
        if (reduce) v.setValue(1);
        else
          Animated.timing(v, {
            toValue: 1,
            duration,
            delay,
            easing,
            useNativeDriver: native,
          }).start();
      });
    return () => {
      live = false;
    };
  }, [v, duration, easing, delay]);
  return v;
}

export default function Milestone() {
  const p = useLocalSearchParams<{
    kind?: string;
    days?: string;
    id?: string;
    from?: string;
    badge?: string;
  }>();
  const from = (p.from ?? "other") as Trigger;
  useEffect(() => tap("success"), []);
  if (p.kind === "streak")
    return (
      <StreakMoment
        days={Number(p.days) || 3}
        from={from}
        badgeId={p.badge || undefined}
      />
    );
  return <BadgeMoment id={p.id ?? ""} />;
}

function Stage({
  backdrop,
  children,
  actions,
}: {
  backdrop: ReactNode;
  children: ReactNode;
  actions: ReactNode;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {backdrop}
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          paddingTop: insets.top + 28,
          paddingBottom: insets.bottom + 24,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={{
            width: "100%",
            maxWidth: MAX_WIDTH,
            alignSelf: "center",
            paddingHorizontal: 28,
            alignItems: "center",
            gap: 14,
          }}
        >
          {children}
          <View style={{ alignSelf: "stretch", gap: 10, marginTop: 14 }}>
            {actions}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

/** A big stitched patch that pops and untwists into place. */
function Hero({
  color,
  size = 132,
  children,
}: {
  color: string;
  size?: number;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  const pop = useEntrance(720);
  const rotate = pop.interpolate({
    inputRange: [0, 1],
    outputRange: ["-16deg", "0deg"],
  });
  return (
    <Animated.View style={{ transform: [{ scale: pop }, { rotate }] }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
          borderWidth: 5,
          borderColor: colors.text,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 7,
            left: 7,
            right: 7,
            bottom: 7,
            borderRadius: size / 2,
            borderWidth: 1.5,
            borderStyle: "dashed",
            borderColor: colors.text,
          }}
        />
        {children}
      </View>
    </Animated.View>
  );
}

// ---------- Streak ----------

type Ember = {
  x: number;
  rise: number;
  drift: number;
  size: number;
  delay: number;
  color: string;
};

function makeEmbers(width: number, palette: string[]): Ember[] {
  return Array.from({ length: 26 }, (_, i) => ({
    x: Math.random() * width,
    rise: 260 + Math.random() * 360,
    drift: (Math.random() - 0.5) * 70,
    size: 4 + Math.random() * 7,
    delay: Math.random() * 0.45,
    color: palette[i % palette.length],
  }));
}

/** Sparks drifting up from the bottom of the screen, instead of confetti falling. */
function Embers({ palette }: { palette: string[] }) {
  const { width, height } = useWindowDimensions();
  const [pieces] = useState(() => makeEmbers(width, palette));
  const [t] = useState(() => new Animated.Value(0));
  const [on, setOn] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (!live || reduce) return;
        setOn(true);
        Animated.timing(t, {
          toValue: 1,
          duration: 3400,
          easing: Easing.out(Easing.quad),
          useNativeDriver: native,
        }).start();
      });
    return () => {
      live = false;
    };
  }, [t]);
  if (!on) return null;
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        overflow: "hidden",
      }}
    >
      {pieces.map((p, i) => {
        const local = t.interpolate({
          inputRange: [0, p.delay, Math.min(1, p.delay + 0.55), 1],
          outputRange: [0, 0, 1, 1],
          extrapolate: "clamp",
        });
        return (
          <Animated.View
            key={i}
            style={{
              position: "absolute",
              left: p.x,
              top: height * 0.78,
              width: p.size,
              height: p.size,
              borderRadius: p.size / 2,
              backgroundColor: p.color,
              opacity: local.interpolate({
                inputRange: [0, 0.12, 0.7, 1],
                outputRange: [0, 1, 0.85, 0],
              }),
              transform: [
                {
                  translateY: local.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, -p.rise],
                  }),
                },
                {
                  translateX: local.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, p.drift],
                  }),
                },
                {
                  scale: local.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 0.35],
                  }),
                },
              ],
            }}
          />
        );
      })}
    </View>
  );
}

const DAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"];

/** The last seven days, stitched in one after another. */
function WeekStrip() {
  const { state } = useStore();
  const { colors, cat } = useTheme();
  const run = useEntrance(1100, Easing.out(Easing.quad), 350);
  const active = new Set(state.activityDays);
  const today = new Date();
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  return (
    <View
      style={{
        flexDirection: "row",
        gap: 8,
        justifyContent: "center",
        marginTop: 4,
      }}
      accessible
      accessibilityLabel={`Last 7 days: ${days.filter((d) => active.has(dayKey(d))).length} days with activity`}
    >
      {days.map((d, i) => {
        const on = active.has(dayKey(d));
        const isToday = i === 6;
        const range = {
          inputRange: [i * 0.1, i * 0.1 + 0.32],
          extrapolate: "clamp" as const,
        };
        return (
          <Animated.View
            key={dayKey(d)}
            style={{
              alignItems: "center",
              gap: 6,
              opacity: run.interpolate({ ...range, outputRange: [0, 1] }),
              transform: [
                { scale: run.interpolate({ ...range, outputRange: [0.4, 1] }) },
              ],
            }}
          >
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: on ? cat.coral : "transparent",
                borderWidth: isToday ? 3 : on ? 2 : 1.5,
                borderStyle: on || isToday ? "solid" : "dashed",
                borderColor: isToday
                  ? cat.sunshine
                  : on
                    ? colors.text
                    : colors.border,
              }}
            >
              {on ? (
                <Icon
                  name="flame"
                  size={16}
                  color={colors.bg}
                  fill={colors.bg}
                />
              ) : null}
            </View>
            <T v="caption" c={isToday ? "text" : "muted"}>
              {DAY_LETTERS[d.getDay()]}
            </T>
          </Animated.View>
        );
      })}
    </View>
  );
}

function StreakMoment({
  days,
  from,
  badgeId,
}: {
  days: number;
  from: Trigger;
  badgeId?: string;
}) {
  const { colors, cat } = useTheme();
  const { state } = useStore();
  const next = nextMilestone(days);
  const badge = badgeCatalog.find((b) => b.id === badgeId);
  const name = state.user?.firstName;
  const share = () =>
    Share.share({
      message: `I've shown up ${days} days in a row on Pathways.`,
    }).catch(() => {});

  return (
    <Stage
      backdrop={
        <Embers palette={[cat.coral, cat.sunshine, alpha(cat.coral, 0.6)]} />
      }
      actions={
        <>
          <Button label="Keep it going" onPress={() => goBack("/")} />
          {native ? (
            <Button
              label="Share my streak"
              icon="share"
              variant="ghost"
              onPress={share}
            />
          ) : null}
        </>
      }
    >
      <Hero color={cat.coral}>
        <Icon name="flame" size={28} color={colors.bg} fill={colors.bg} />
        <T
          style={[
            type.display,
            { fontSize: 46, lineHeight: 48, color: colors.bg },
          ]}
          accessibilityLabel={`${days} days`}
        >
          {days}
        </T>
      </Hero>
      <View style={{ alignSelf: "center" }}>
        <Chip
          label={`${days}-day streak`}
          color={cat.sunshine}
          icon="flame"
          solid
          textColor={colors.bg}
          v="bodyStrong"
        />
      </View>
      <T v="display" center accessibilityRole="header">
        {STREAK_TITLES[days] ?? `${days} days in a row!`}
      </T>
      <T c="muted" center>
        {name ? `${name}, you've` : "You've"} shown up {days} days in a row.{" "}
        {STREAK_LINES[days] ?? "Every one of them counts."}
      </T>
      <WeekStrip />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <Icon name="check" size={14} color={cat.coral} />
        <T v="label" c="muted">
          {KEPT_BY[from]}
        </T>
      </View>
      <Card style={{ alignSelf: "stretch", gap: 8, marginTop: 4 }}>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <T v="label">Next stop: {next} days</T>
          <T v="label" color={cat.coral}>
            {next - days} to go
          </T>
        </View>
        <ProgressBar value={days / next} color={cat.coral} />
      </Card>
      {badge ? (
        <View
          style={{
            alignSelf: "stretch",
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            padding: 12,
            borderRadius: 18,
            borderWidth: 1.5,
            borderStyle: "dashed",
            borderColor: alpha(cat.sunshine, 0.8),
            backgroundColor: alpha(cat.sunshine, 0.1),
          }}
        >
          <Patch
            status="earned"
            color={cat[badge.color]}
            rimColor={cat.sunshine}
            size={44}
            icon={badge.icon}
          />
          <View style={{ flex: 1 }}>
            <T v="overline" c="muted">
              New patch earned
            </T>
            <T v="bodyStrong">{badge.title}</T>
          </View>
        </View>
      ) : null}
    </Stage>
  );
}

// ---------- Patch ----------

/** Rings that ripple out from behind the new patch. */
function Burst({ color }: { color: string }) {
  const ring = useEntrance(1300, Easing.out(Easing.cubic), 120);
  return (
    <>
      {[0, 0.3].map((lag) => {
        const local = ring.interpolate({
          inputRange: [lag, 1],
          outputRange: [0, 1],
          extrapolate: "clamp",
        });
        return (
          <Animated.View
            key={lag}
            pointerEvents="none"
            style={{
              position: "absolute",
              width: 150,
              height: 150,
              borderRadius: 75,
              borderWidth: 3,
              borderColor: color,
              opacity: local.interpolate({
                inputRange: [0, 0.1, 1],
                outputRange: [0, 0.6, 0],
              }),
              transform: [
                {
                  scale: local.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.7, 1.9],
                  }),
                },
              ],
            }}
          />
        );
      })}
    </>
  );
}

function BadgeMoment({ id }: { id: string }) {
  const { colors, cat } = useTheme();
  const { state } = useStore();
  const badge = badgeCatalog.find((b) => b.id === id);
  const pop = useEntrance(760);
  const rotate = pop.interpolate({
    inputRange: [0, 1],
    outputRange: ["-24deg", "0deg"],
  });

  useEffect(() => {
    if (!badge) goBack("/");
  }, [badge]);
  if (!badge) return null;

  const color = cat[badge.color];
  const earned = new Set(state.badges);
  const upNext = badgeCatalog.find((b) => !earned.has(b.id));

  return (
    <Stage
      backdrop={<Confetti />}
      actions={
        <>
          <Button label="Keep going" onPress={() => goBack("/")} />
          <Button
            label="See all my patches"
            icon="award"
            variant="ghost"
            onPress={() => {
              goBack("/");
              router.push("/patches");
            }}
          />
        </>
      }
    >
      <View
        style={{
          width: 220,
          height: 176,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Burst color={color} />
        <Animated.View style={{ transform: [{ scale: pop }, { rotate }] }}>
          <Patch
            status="earned"
            color={color}
            rimColor={cat.sunshine}
            size={128}
            icon={badge.icon}
          />
        </Animated.View>
      </View>
      <View style={{ alignSelf: "center" }}>
        <Chip
          label="New patch earned"
          color={color}
          icon="award"
          solid
          textColor={colors.bg}
          v="bodyStrong"
        />
      </View>
      <T v="display" center accessibilityRole="header">
        {badge.title}
      </T>
      <T c="muted" center>
        {EARNED_BY[badge.id] ?? badge.hint}
      </T>
      <Card style={{ alignSelf: "stretch", gap: 12, marginTop: 6 }}>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <T v="label">Your patches</T>
          <T v="label" c="muted">
            {state.badges.length} of {badgeCatalog.length}
          </T>
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 10 }}>
          {badgeCatalog.map((b) => {
            const has = earned.has(b.id);
            const isNew = b.id === badge.id;
            return (
              <View
                key={b.id}
                accessible
                accessibilityLabel={`${b.title}${has ? "" : ", not earned yet"}${isNew ? ", new" : ""}`}
                style={{ width: "25%", alignItems: "center" }}
              >
                <View
                  style={{
                    padding: 2,
                    borderRadius: 99,
                    borderWidth: 2,
                    borderColor: isNew ? cat.sunshine : "transparent",
                  }}
                >
                  <Patch
                    status={has ? "earned" : "todo"}
                    color={cat[b.color]}
                    rimColor={colors.text}
                    size={30}
                    icon={has ? b.icon : "lock"}
                  />
                </View>
              </View>
            );
          })}
        </View>
        {upNext ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Icon name="lock" size={13} color={colors.muted} />
            <T v="caption" c="muted" style={{ flex: 1 }}>
              Up next: {upNext.title} · {upNext.hint}
            </T>
          </View>
        ) : (
          <T v="caption" color={cat.coral}>
            {"That's every patch. Incredible."}
          </T>
        )}
      </Card>
    </Stage>
  );
}
