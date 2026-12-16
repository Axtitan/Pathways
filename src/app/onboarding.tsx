import { router } from "expo-router";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from "react";
import {
  AccessibilityInfo,
  Animated,
  BackHandler,
  Easing,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EmailButton, GoogleButton } from "../components/AuthButtons";
import { Confetti } from "../components/Confetti";
import { Field } from "../components/Field";
import { Icon, type IconName } from "../components/Icon";
import { Logo } from "../components/Logo";
import {
  Bubble,
  Button,
  IconButton,
  MAX_WIDTH,
  Patch,
  T,
  Tappable,
  tap,
} from "../components/ui";
import { confidenceBuilder, focusMeta, suggestedGoals } from "../data/content";
import { addDays, shortDate, timeLabel } from "../data/dates";
import { useStore } from "../data/store";
import type { AgeRange, FocusArea, GoalType } from "../data/types";
import { goalTypeMeta } from "../data/types";
import { GoogleNotReady } from "../lib/cloud";
import { useGoogleAuth } from "../lib/useGoogleAuth";
import { planCheckpoints, type PlannedCheckpoints } from "../lib/coach";
import { goBack } from "../lib/nav";
import { syncDailyReminder } from "../lib/reminders";
import { useTheme } from "../theme/ThemeProvider";
import { alpha, fonts } from "../theme/tokens";

const native = Platform.OS !== "web";

type Step = "name" | "age" | "focus" | "goal" | "rhythm" | "plan" | "save";
const FLOW: Step[] = ["name", "age", "focus", "goal", "rhythm", "plan", "save"];
/** Steps that count toward the progress thread (the last two are the payoff). */
const COUNTED = 5;

const AGES: { key: AgeRange; label: string }[] = [
  { key: "13-15", label: "13–15" },
  { key: "16-18", label: "16–18" },
  { key: "19-24", label: "19–24" },
  { key: "25+", label: "25+" },
];

const FOCUS_BLURB: Record<FocusArea, string> = {
  confidence: "Speak up, try new things, back yourself.",
  career: "Explore jobs, build your CV, meet mentors.",
  skill: "Pick up something new, a little every day.",
  calm: "Less stress, more focus, better days.",
};

const HORIZONS = [
  { label: "1 week", days: 7 },
  { label: "2 weeks", days: 14 },
  { label: "1 month", days: 30 },
  { label: "3 months", days: 90 },
  { label: "6 months", days: 180 },
  { label: "1 year", days: 365 },
];

const RHYTHMS: { label: string; h: number; m: number; icon: IconName }[] = [
  { label: "Morning", h: 7, m: 30, icon: "sun" },
  { label: "After school", h: 16, m: 0, icon: "zap" },
  { label: "Evening", h: 19, m: 0, icon: "star" },
  { label: "Before bed", h: 21, m: 0, icon: "moon" },
];

/* ───────────────────────── building blocks ───────────────────────── */

/** The stitched progress thread: a dashed track that fills in as you go. */
function Thread({ progress }: { progress: number }) {
  const { colors } = useTheme();
  const [p] = useState(() => new Animated.Value(progress));
  useEffect(() => {
    Animated.spring(p, {
      toValue: progress,
      useNativeDriver: false,
      speed: 10,
      bounciness: 4,
    }).start();
  }, [p, progress]);
  return (
    <View
      style={{ flex: 1, height: 14, justifyContent: "center" }}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
    >
      <View
        style={{
          height: 0,
          borderBottomWidth: 2,
          borderStyle: "dashed",
          borderColor: colors.border,
        }}
      />
      <Animated.View
        style={{
          position: "absolute",
          left: 0,
          height: 4,
          borderRadius: 2,
          backgroundColor: colors.primary,
          width: p.interpolate({
            inputRange: [0, 1],
            outputRange: ["0%", "100%"],
          }),
        }}
      >
        <View
          style={{
            position: "absolute",
            right: -5,
            top: -3,
            width: 10,
            height: 10,
            borderRadius: 5,
            backgroundColor: colors.primary,
          }}
        />
      </Animated.View>
    </View>
  );
}

/** A selectable card. Selection gets a primary outline and a check patch that pops in. */
function Option({
  selected,
  onPress,
  children,
  label,
  style,
}: {
  selected: boolean;
  onPress: () => void;
  children: ReactNode;
  label: string;
  /** Layout of the tile in its row (flex basis, height, alignment). */
  style?: object;
}) {
  const { colors } = useTheme();
  const [pop] = useState(() => new Animated.Value(selected ? 1 : 0));
  useEffect(() => {
    Animated.spring(pop, {
      toValue: selected ? 1 : 0,
      useNativeDriver: native,
      speed: 18,
      bounciness: 12,
    }).start();
  }, [pop, selected]);
  const { flexBasis, flexGrow, ...inner } = (style ?? {}) as {
    flexBasis?: string;
    flexGrow?: number;
  };
  return (
    // The wrapper owns the tile's place in the row; the card fills it.
    <View style={{ flexBasis, flexGrow }}>
      <Tappable
        onPress={onPress}
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        accessibilityLabel={label}
        style={[
          {
            borderRadius: 22,
            padding: 16,
            backgroundColor: selected
              ? alpha(colors.primary, 0.1)
              : colors.surface,
            borderWidth: 2,
            borderColor: selected ? colors.primary : colors.border,
          },
          inner,
        ]}
      >
        {children}
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 10,
            right: 10,
            opacity: pop,
            transform: [
              {
                scale: pop.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.4, 1],
                }),
              },
            ],
          }}
        >
          <Patch status="done" size={24} icon="check" color={colors.primary} />
        </Animated.View>
      </Tappable>
    </View>
  );
}

function Heading({ title, sub }: { title: string; sub?: string }) {
  return (
    <View style={{ gap: 8 }}>
      <T v="display" accessibilityRole="header">
        {title}
      </T>
      {sub ? <T c="muted">{sub}</T> : null}
    </View>
  );
}

/** Rows of the plan summary come in one after another, as if being stitched on. */
function Stitched({ index, children }: { index: number; children: ReactNode }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(v, {
      toValue: 1,
      duration: 420,
      delay: 180 + index * 140,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: native,
    }).start();
  }, [v, index]);
  return (
    <Animated.View
      style={{
        opacity: v,
        transform: [
          {
            translateY: v.interpolate({
              inputRange: [0, 1],
              outputRange: [14, 0],
            }),
          },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

/** Header, scrolling body and a footer pinned above the keyboard and home bar. */
function Frame({
  header,
  children,
  footer: foot,
  scrollRef,
  confetti,
}: {
  header: ReactNode;
  children: ReactNode;
  footer: ReactNode;
  scrollRef?: React.RefObject<ComponentRef<typeof ScrollView> | null>;
  confetti?: boolean;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ flex: 1, backgroundColor: colors.bg }}
    >
      <View
        style={{
          width: "100%",
          maxWidth: MAX_WIDTH,
          alignSelf: "center",
          flex: 1,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 14,
            paddingHorizontal: 24,
            paddingTop: insets.top + 12,
            paddingBottom: 8,
          }}
        >
          {header}
        </View>
        <ScrollView
          ref={scrollRef}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 24, paddingTop: 16, gap: 24 }}
        >
          {children}
        </ScrollView>
        <View
          style={{
            paddingHorizontal: 24,
            paddingTop: 8,
            paddingBottom: Math.max(insets.bottom, 16) + 8,
          }}
        >
          {foot}
        </View>
      </View>
      {confetti ? <Confetti /> : null}
    </KeyboardAvoidingView>
  );
}

/* ───────────────────────────── the flow ───────────────────────────── */

export default function Onboarding() {
  const { colors, cat } = useTheme();
  const { completeOnboarding, setSettings, cloudUser } = useStore();
  const { signInWithGoogle } = useGoogleAuth();

  const [index, setIndex] = useState(0);
  const step = FLOW[index];
  const [name, setName] = useState("");
  const [age, setAge] = useState<AgeRange | null>(null);
  const [under13, setUnder13] = useState(false);
  const [focus, setFocus] = useState<FocusArea | null>(null);
  const [goalIdx, setGoalIdx] = useState<number | "custom" | null>(0);
  const [custom, setCustom] = useState("");
  const [horizon, setHorizon] = useState(2);
  const [rhythm, setRhythm] = useState(2);
  const [remind, setRemind] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleNote, setGoogleNote] = useState<string | null>(null);

  const first = name.trim();
  const suggestions = focus ? suggestedGoals[focus] : [];
  const nameInput = useRef<ComponentRef<typeof TextInput>>(null);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);

  // Step transitions: the old step drifts out the way you're going, the new one settles in.
  const [fade] = useState(() => new Animated.Value(1));
  const [shift] = useState(() => new Animated.Value(0));
  const moving = useRef(false);
  /** Where the flow is right now, for handlers and timers that outlive a render. */
  const at = useRef(0);
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reduce = useRef(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((r) => (reduce.current = r))
      .catch(() => {});
  }, []);

  const go = (to: number) => {
    if (moving.current || to < 0 || to >= FLOW.length || to === at.current)
      return;
    const dir = to > at.current ? 1 : -1;
    at.current = to;
    if (pending.current) clearTimeout(pending.current);
    Keyboard.dismiss();
    if (reduce.current) {
      setIndex(to);
      if (FLOW[to] === "name") setTimeout(() => nameInput.current?.focus(), 0);
      return;
    }
    moving.current = true;
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 0,
        duration: 140,
        easing: Easing.in(Easing.quad),
        useNativeDriver: native,
      }),
      Animated.timing(shift, {
        toValue: -dir * 18,
        duration: 140,
        easing: Easing.in(Easing.quad),
        useNativeDriver: native,
      }),
    ]).start(() => {
      setIndex(to);
      scroller.current?.scrollTo({ y: 0, animated: false });
      shift.setValue(dir * 30);
      // The spring settles on its own; the flow is usable as soon as the step has faded in.
      Animated.spring(shift, {
        toValue: 0,
        useNativeDriver: native,
        speed: 14,
        bounciness: 3,
      }).start();
      Animated.timing(fade, {
        toValue: 1,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: native,
      }).start(() => {
        moving.current = false;
        if (FLOW[to] === "name") nameInput.current?.focus();
      });
    });
  };
  const next = () => go(at.current + 1);
  const back = () =>
    at.current === 0 ? goBack("/welcome") : go(at.current - 1);

  // Android back steps back through the flow instead of leaving it.
  const backRef = useRef(back);
  useLayoutEffect(() => {
    backRef.current = back;
  });
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      backRef.current();
      return true;
    });
    return () => {
      sub.remove();
      if (pending.current) clearTimeout(pending.current);
    };
  }, []);

  /** Single-choice questions move on by themselves, after the check has had a beat to land. */
  const pickThenNext = (apply: () => void) => {
    tap();
    apply();
    const from = at.current;
    if (pending.current) clearTimeout(pending.current);
    pending.current = setTimeout(() => {
      if (at.current === from) next();
    }, 380);
  };

  // The goal as picked, before the planner shapes its checkpoints.
  const baseGoal = () => {
    if (goalIdx === null) return undefined;
    const targetDate = addDays(
      new Date(),
      HORIZONS[horizon].days,
    ).toISOString();
    if (goalIdx === "custom") {
      return custom.trim().length > 2
        ? {
            name: custom.trim(),
            type: "wellbeing" as GoalType,
            targetDate,
            milestones: [] as string[],
            custom: true,
          }
        : undefined;
    }
    const s = suggestions[goalIdx];
    return s
      ? { name: s.name, type: s.type, targetDate, milestones: s.milestones, custom: false }
      : undefined;
  };

  // Checkpoints planned for this person's goal while they finish onboarding.
  // Keyed by goal and horizon, so a changed choice never gets a stale plan.
  const [plan, setPlan] = useState<{
    key: string;
    status: "busy" | "ready" | "failed";
    result?: PlannedCheckpoints;
  } | null>(null);
  const planKey = () => {
    const g = baseGoal();
    return g ? `${g.name}|${horizon}` : "";
  };
  const startPlan = () => {
    const g = baseGoal();
    if (!g || !age || !focus) return;
    const key = planKey();
    if (plan?.key === key && plan.status !== "failed") return;
    setPlan({ key, status: "busy" });
    planCheckpoints(
      { id: "", firstName: first, ageRange: age, focus, createdAt: "" },
      { name: g.name, type: g.custom ? undefined : g.type, targetDate: g.targetDate },
    ).then(
      (result) =>
        setPlan((p) => (p?.key === key ? { key, status: "ready", result } : p)),
      () => setPlan((p) => (p?.key === key ? { key, status: "failed" } : p)),
    );
  };
  const planFor = () => (plan && plan.key === planKey() ? plan : null);

  /** The goal to save: the planner's checkpoints when they're ready, else the picked ones. */
  const goalFor = () => {
    const g = baseGoal();
    if (!g) return undefined;
    const p = planFor();
    if (p?.status === "ready" && p.result) {
      return {
        name: g.name,
        type: g.custom ? p.result.type : g.type,
        targetDate: g.targetDate,
        milestones: p.result.checkpoints,
      };
    }
    return { name: g.name, type: g.type, targetDate: g.targetDate, milestones: g.milestones };
  };

  const saved = useRef(false);
  /** Creates the profile once, whichever way the person leaves the last screen. */
  const save = () => {
    if (saved.current || !age || !focus) return;
    saved.current = true;
    completeOnboarding({
      firstName: first,
      ageRange: age,
      focus,
      goal: goalFor(),
    });
    const r = RHYTHMS[rhythm];
    setSettings(
      remind
        ? { reminders: true, reminderHour: r.h, reminderMinute: r.m }
        : { reminders: false },
    );
  };
  const enter = () => {
    save();
    tap("success");
    router.replace("/(tabs)");
  };
  const withEmail = () => {
    save();
    router.replace("/(tabs)");
    router.push("/signin");
  };
  const withGoogle = async () => {
    setGoogleNote(null);
    setGoogleBusy(true);
    try {
      await signInWithGoogle();
      save();
      tap("success");
      router.replace("/(tabs)");
    } catch (e) {
      setGoogleNote(
        e instanceof GoogleNotReady
          ? "Google sign-in is almost ready. For now, use email or skip; you can back up any time from Settings."
          : (e as { code?: string }).code?.includes("popup-closed")
            ? "Sign-in was closed before it finished. Try again whenever you’re ready."
            : "Couldn’t reach Google just now. Try again, or use email.",
      );
    } finally {
      setGoogleBusy(false);
    }
  };

  const chooseRhythm = async (on: boolean) => {
    if (on) {
      const r = RHYTHMS[rhythm];
      const ok = await syncDailyReminder(true, r.h, r.m).catch(() => false);
      setRemind(ok);
    } else setRemind(false);
    next();
  };

  /* ── Under 13: a kind stop, nothing saved ── */
  if (under13) {
    return (
      <Frame
        header={
          <IconButton
            icon="chevronLeft"
            label="Back"
            onPress={() => setUnder13(false)}
          />
        }
        footer={
          <Button
            label="Got it"
            icon={null}
            onPress={() => {
              setUnder13(false);
              setName("");
              setAge(null);
              router.replace("/welcome");
            }}
          />
        }
      >
        <Bubble icon="heart" color={cat.pink} size={64} round />
        <Heading
          title="Pathways is for ages 13 and up"
          sub="Thanks for wanting to grow! To keep things safe, Pathways is built for people 13+. Ask a parent or guardian about tools made for your age. Nothing you typed has been saved."
        />
      </Frame>
    );
  }

  const progress = Math.min(
    1,
    (index + (step === "plan" || step === "save" ? 1 : 0.35)) / COUNTED,
  );
  const footer = (() => {
    switch (step) {
      case "name":
        return <Button label="Continue" disabled={!first} onPress={next} />;
      case "age":
        return <Button label="Continue" disabled={!age} onPress={next} />;
      case "focus":
        return <Button label="Continue" disabled={!focus} onPress={next} />;
      case "goal":
        return (
          <View style={{ gap: 4 }}>
            <Button
              label="Set this goal"
              disabled={
                goalIdx === null ||
                (goalIdx === "custom" && custom.trim().length < 3)
              }
              onPress={() => {
                startPlan();
                next();
              }}
            />
            <Button
              label="I’ll pick one later"
              variant="ghost"
              icon={null}
              onPress={() => {
                setGoalIdx(null);
                next();
              }}
            />
          </View>
        );
      case "rhythm":
        return (
          <View style={{ gap: 4 }}>
            <Button
              label={`Remind me at ${timeLabel(RHYTHMS[rhythm].h, RHYTHMS[rhythm].m)}`}
              icon="bell"
              onPress={() => chooseRhythm(true)}
            />
            <Button
              label="Not now"
              variant="ghost"
              icon={null}
              onPress={() => chooseRhythm(false)}
            />
          </View>
        );
      case "plan":
        return <Button label="Continue" onPress={cloudUser ? enter : next} />;
      case "save":
        return cloudUser ? (
          <Button label="Start my path" onPress={enter} />
        ) : (
          <View style={{ gap: 10 }}>
            <GoogleButton onPress={withGoogle} busy={googleBusy} />
            <EmailButton onPress={withEmail} />
            <Button
              label="Not now, start my path"
              variant="ghost"
              icon={null}
              onPress={enter}
            />
          </View>
        );
    }
  })();

  return (
    <Frame
      scrollRef={scroller}
      header={
        <>
          <IconButton
            icon="chevronLeft"
            label={index === 0 ? "Back to welcome" : "Back"}
            onPress={back}
          />
          {step === "plan" || step === "save" ? (
            <View style={{ flex: 1 }} />
          ) : (
            <Thread progress={progress} />
          )}
          <View style={{ width: 40, alignItems: "flex-end" }}>
            {step !== "plan" && step !== "save" ? (
              <T v="caption" c="muted">
                {index + 1}/{COUNTED}
              </T>
            ) : null}
          </View>
        </>
      }
      footer={footer}
      confetti={step === "plan"}
    >
      <Animated.View
        style={{ gap: 24, opacity: fade, transform: [{ translateX: shift }] }}
      >
        {step === "name" && (
          <>
            <View style={{ alignSelf: "flex-start" }}>
              <Logo size={52} />
            </View>
            <Heading
              title="First things first. What should we call you?"
              sub="Just your first name. That’s all we need."
            />
            <View style={{ gap: 10 }}>
              <TextInput
                ref={nameInput}
                value={name}
                onChangeText={setName}
                placeholder="Your first name"
                placeholderTextColor={alpha(colors.muted, 0.7)}
                selectionColor={colors.primary}
                autoFocus
                autoCapitalize="words"
                autoComplete="given-name"
                textContentType="givenName"
                maxLength={30}
                returnKeyType="next"
                onSubmitEditing={() => first && next()}
                accessibilityLabel="Your first name"
                style={
                  {
                    fontFamily: fonts.black,
                    fontSize: 30,
                    lineHeight: 38,
                    color: colors.text,
                    paddingVertical: 6,
                    outlineStyle: "none",
                  } as object
                }
              />
              <View
                style={{
                  height: 0,
                  borderBottomWidth: 2,
                  borderStyle: first ? "solid" : "dashed",
                  borderColor: first ? colors.primary : colors.border,
                }}
              />
            </View>
          </>
        )}

        {step === "age" && (
          <>
            <Heading
              title={`Nice to meet you, ${first}! How old are you?`}
              sub="So your sparks and goals fit where you are right now."
            />
            <View
              style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}
              accessibilityRole="radiogroup"
            >
              {AGES.map((a) => (
                <Option
                  key={a.key}
                  label={`${a.label} years old`}
                  selected={age === a.key}
                  onPress={() => pickThenNext(() => setAge(a.key))}
                  style={{
                    flexBasis: "46%",
                    flexGrow: 1,
                    height: 96,
                    justifyContent: "center",
                    alignItems: "center",
                  }}
                >
                  <T
                    style={{
                      fontFamily: fonts.black,
                      fontSize: 28,
                      lineHeight: 32,
                    }}
                  >
                    {a.label}
                  </T>
                </Option>
              ))}
            </View>
            <Pressable
              onPress={() => setUnder13(true)}
              accessibilityRole="button"
              style={{ alignSelf: "center", padding: 8 }}
              hitSlop={8}
            >
              <T
                v="label"
                c="muted"
                style={{ textDecorationLine: "underline" }}
              >
                I’m under 13
              </T>
            </Pressable>
          </>
        )}

        {step === "focus" && (
          <>
            <Heading
              title="What do you want to grow first?"
              sub="Pick one to start. Everything else is still there to explore."
            />
            <View style={{ gap: 12 }} accessibilityRole="radiogroup">
              {(Object.keys(focusMeta) as FocusArea[]).map((k) => {
                const m = focusMeta[k];
                return (
                  <Option
                    key={k}
                    label={m.label}
                    selected={focus === k}
                    onPress={() =>
                      pickThenNext(() => {
                        setFocus(k);
                        setGoalIdx(0);
                      })
                    }
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 14,
                        paddingRight: 28,
                      }}
                    >
                      <Bubble icon={m.icon} color={cat[m.color]} size={48} />
                      <View style={{ flex: 1, gap: 2 }}>
                        <T v="bodyStrong">{m.label}</T>
                        <T v="caption" c="muted">
                          {FOCUS_BLURB[k]}
                        </T>
                      </View>
                    </View>
                  </Option>
                );
              })}
            </View>
          </>
        )}

        {step === "goal" && focus && (
          <>
            <Heading
              title="Set your first goal"
              sub="Small is perfect. We’ll break it into steps you can tick off."
            />
            <View style={{ gap: 12 }} accessibilityRole="radiogroup">
              {suggestions.map((s, i) => {
                const meta = goalTypeMeta[s.type];
                return (
                  <Option
                    key={s.name}
                    label={s.name}
                    selected={goalIdx === i}
                    onPress={() => {
                      tap();
                      setGoalIdx(i);
                    }}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 14,
                        paddingRight: 28,
                      }}
                    >
                      <Patch
                        status="done"
                        icon={meta.icon}
                        color={cat[meta.color]}
                        size={44}
                      />
                      <View style={{ flex: 1, gap: 3 }}>
                        <T v="bodyStrong">{s.name}</T>
                        <T v="caption" c="muted" numberOfLines={1}>
                          {s.milestones.length} steps · starts with “
                          {s.milestones[0]}”
                        </T>
                      </View>
                    </View>
                  </Option>
                );
              })}
              <Option
                label="Write my own"
                selected={goalIdx === "custom"}
                onPress={() => {
                  tap();
                  setGoalIdx("custom");
                }}
              >
                <View style={{ gap: 12 }}>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 14,
                    }}
                  >
                    <Patch
                      status="todo"
                      icon="pencil"
                      color={cat.lavender}
                      size={44}
                    />
                    <T v="bodyStrong">Write my own</T>
                  </View>
                  {goalIdx === "custom" ? (
                    <Field
                      placeholder="e.g. Learn 10 songs on guitar"
                      value={custom}
                      onChangeText={setCustom}
                      maxLength={60}
                      autoFocus
                    />
                  ) : null}
                </View>
              </Option>
            </View>
            <View style={{ gap: 10 }}>
              <T v="label" c="muted">
                By when?
              </T>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8 }}
                style={{ marginHorizontal: -24 }}
              >
                <View style={{ width: 16 }} />
                {HORIZONS.map((h, i) => {
                  const sel = horizon === i;
                  return (
                    <Tappable
                      key={h.label}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: sel }}
                      onPress={() => setHorizon(i)}
                      style={{
                        paddingHorizontal: 16,
                        paddingVertical: 10,
                        borderRadius: 99,
                        backgroundColor: sel ? colors.text : colors.surface,
                        borderWidth: 1.5,
                        borderColor: sel ? colors.text : colors.border,
                      }}
                    >
                      <T
                        v="label"
                        color={sel ? colors.bg : colors.text}
                        style={{ fontFamily: fonts.bold }}
                      >
                        {h.label}
                      </T>
                    </Tappable>
                  );
                })}
                <View style={{ width: 16 }} />
              </ScrollView>
              <T v="caption" c="muted">
                That’s{" "}
                {shortDate(
                  addDays(new Date(), HORIZONS[horizon].days).toISOString(),
                )}
                .
              </T>
            </View>
          </>
        )}

        {step === "rhythm" && (
          <>
            <Heading
              title="When should your daily spark land?"
              sub="One small nudge a day keeps your streak alive. Change it any time."
            />
            {/* What the nudge will look like on the lock screen. */}
            <View
              accessibilityLabel={`Preview: Pathways reminder at ${timeLabel(RHYTHMS[rhythm].h, RHYTHMS[rhythm].m)}`}
              style={{
                flexDirection: "row",
                gap: 12,
                padding: 14,
                borderRadius: 22,
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
                shadowColor: "#000",
                shadowOpacity: 0.08,
                shadowRadius: 16,
                shadowOffset: { width: 0, height: 8 },
              }}
            >
              <View
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 10,
                  backgroundColor: colors.bg,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Logo size={30} background={colors.bg} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                  }}
                >
                  <T v="caption" c="muted" style={{ fontFamily: fonts.bold }}>
                    PATHWAYS
                  </T>
                  <T v="caption" c="muted">
                    {timeLabel(RHYTHMS[rhythm].h, RHYTHMS[rhythm].m)}
                  </T>
                </View>
                <T v="bodyStrong">Your daily spark is ready, {first}</T>
                <T v="caption" c="muted">
                  30 seconds to keep your streak going.
                </T>
              </View>
            </View>
            <View
              style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}
              accessibilityRole="radiogroup"
            >
              {RHYTHMS.map((r, i) => (
                <Option
                  key={r.label}
                  label={`${r.label}, ${timeLabel(r.h, r.m)}`}
                  selected={rhythm === i}
                  onPress={() => {
                    tap();
                    setRhythm(i);
                  }}
                  style={{ flexBasis: "46%", flexGrow: 1, gap: 10 }}
                >
                  <Icon
                    name={r.icon}
                    size={22}
                    color={rhythm === i ? colors.primary : colors.muted}
                  />
                  <View style={{ gap: 1 }}>
                    <T v="bodyStrong">{r.label}</T>
                    <T v="caption" c="muted">
                      {timeLabel(r.h, r.m)}
                    </T>
                  </View>
                </Option>
              ))}
            </View>
          </>
        )}

        {step === "plan" && focus && (
          <>
            <Heading
              title={`Your path is ready, ${first}.`}
              sub="Here’s what you’re starting with today."
            />
            <View>
              {(() => {
                const g = goalFor();
                const p = planFor();
                const firstCheckpoint = g?.milestones[0];
                const firstTitle =
                  typeof firstCheckpoint === "string"
                    ? firstCheckpoint
                    : firstCheckpoint?.title;
                const r = RHYTHMS[rhythm];
                const rows: {
                  icon: string;
                  color: string;
                  title: string;
                  sub: string;
                }[] = [
                  {
                    icon: "sparkle",
                    color: cat[focusMeta[focus].color],
                    title: focusMeta[focus].label,
                    sub: "Your focus",
                  },
                  g
                    ? {
                        icon: goalTypeMeta[g.type].icon,
                        color: cat[goalTypeMeta[g.type].color],
                        title: g.name,
                        sub:
                          p?.status === "busy"
                            ? "First goal · mapping your checkpoints…"
                            : firstTitle
                              ? `${g.milestones.length} checkpoints · first: “${firstTitle}”`
                              : `First goal · by ${shortDate(g.targetDate)}`,
                      }
                    : {
                        icon: "target",
                        color: cat.sky,
                        title: "Pick a goal when you’re ready",
                        sub: "Goals tab",
                      },
                  {
                    icon: "mountain",
                    color: cat.lavender,
                    title: confidenceBuilder.title,
                    sub: `Guided pathway · ${confidenceBuilder.steps.length} steps`,
                  },
                  {
                    icon: "bell",
                    color: cat.sunshine,
                    title: remind
                      ? `Daily spark at ${timeLabel(r.h, r.m)}`
                      : "Daily spark on Home",
                    sub: remind
                      ? "Reminder on"
                      : "Turn on a reminder any time in Settings",
                  },
                  {
                    icon: "flame",
                    color: cat.coral,
                    title: "Day 1 starts now",
                    sub: "Your streak starts today. Come back tomorrow for day 2.",
                  },
                ];
                return rows.map((row, i) => (
                  <Stitched key={row.title} index={i}>
                    <View style={{ flexDirection: "row", gap: 14 }}>
                      <View style={{ alignItems: "center" }}>
                        <Patch
                          status="done"
                          icon={row.icon}
                          color={row.color}
                          size={44}
                        />
                        {i < rows.length - 1 ? (
                          <View
                            style={{
                              flex: 1,
                              minHeight: 16,
                              width: 0,
                              borderLeftWidth: 2,
                              borderStyle: "dashed",
                              borderColor: colors.border,
                              marginVertical: 4,
                            }}
                          />
                        ) : null}
                      </View>
                      <View
                        style={{
                          flex: 1,
                          gap: 2,
                          paddingTop: 3,
                          paddingBottom: 14,
                        }}
                      >
                        <T v="bodyStrong">{row.title}</T>
                        <T v="caption" c="muted">
                          {row.sub}
                        </T>
                      </View>
                    </View>
                  </Stitched>
                ));
              })()}
            </View>
          </>
        )}

        {step === "save" && (
          <>
            <View style={{ alignItems: "center", paddingTop: 8 }}>
              <View
                style={{
                  width: 120,
                  height: 120,
                  borderRadius: 60,
                  backgroundColor: alpha(cat.teal, 0.14),
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <View
                  style={{
                    position: "absolute",
                    top: 7,
                    left: 7,
                    right: 7,
                    bottom: 7,
                    borderRadius: 60,
                    borderWidth: 2,
                    borderStyle: "dashed",
                    borderColor: alpha(cat.teal, 0.5),
                  }}
                />
                <Icon name="cloud" size={52} color={cat.teal} />
              </View>
            </View>
            <View style={{ gap: 8 }}>
              <T v="display" center accessibilityRole="header">
                Keep your progress safe
              </T>
              <T c="muted" center>
                Back up your goals, journal and streak so they’re never lost,
                even if you switch phones.
              </T>
            </View>
            {googleNote ? (
              <View
                accessibilityLiveRegion="polite"
                style={{
                  flexDirection: "row",
                  gap: 10,
                  padding: 14,
                  borderRadius: 18,
                  backgroundColor: alpha(cat.sky, 0.12),
                  borderWidth: 1,
                  borderColor: alpha(cat.sky, 0.35),
                }}
              >
                <Icon name="info" size={18} color={cat.sky} />
                <T v="label" style={{ flex: 1 }}>
                  {googleNote}
                </T>
              </View>
            ) : null}
            <T v="caption" c="muted" center>
              We never post for you or share your data. Ages 13+.
            </T>
          </>
        )}
      </Animated.View>
    </Frame>
  );
}
