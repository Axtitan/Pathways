import { goBack } from "../lib/nav";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef } from "react";
import { Animated, Easing, Platform, View } from "react-native";
import { Confetti } from "../components/Confetti";
import { Icon } from "../components/Icon";
import { Button, Chip, MAX_WIDTH, Patch, T, tap } from "../components/ui";
import { badgeCatalog, confidenceBuilder } from "../data/content";
import { pathwayById, useStore } from "../data/store";
import { useTheme } from "../theme/ThemeProvider";
import { alpha } from "../theme/tokens";

const headlines: Record<string, string> = {
  strengths: "You know your strengths!",
  wins: "Wins celebrated!",
  "speak-up": "You spoke up!",
  "role-models": "Inspired and learning!",
  challenge: "You stretched yourself!",
  "own-story": "Your story, your way!",
};

export default function Celebrate() {
  const { colors, cat } = useTheme();
  const { state, streak, dropBadgeCelebrations } = useStore();
  const p = useLocalSearchParams<{
    kind?: string;
    pathwayId?: string;
    stepId?: string;
    xp?: string;
    badges?: string;
    title?: string;
  }>();
  const isGoal = p.kind === "goal";
  const pathway =
    (p.pathwayId && pathwayById(state, p.pathwayId)) || confidenceBuilder;
  const step = pathway.steps.find((s) => s.id === p.stepId);
  const color = isGoal ? cat.teal : step ? cat[step.color] : colors.primary;
  const newBadges = badgeCatalog.filter((b) =>
    (p.badges ?? "").split(",").includes(b.id),
  );
  const idx = step ? pathway.steps.indexOf(step) + 1 : 0;
  // Patches shown here don't need their own congratulations screen afterwards.
  const shownBadges = p.badges ?? "";
  useEffect(() => {
    if (shownBadges) dropBadgeCelebrations(shownBadges.split(","));
  }, [shownBadges, dropBadgeCelebrations]);
  const custom = pathway.id !== confidenceBuilder.id;

  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    tap("success");
    Animated.timing(pop, {
      toValue: 1,
      duration: 700,
      easing: Easing.out(Easing.back(1.8)),
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [pop]);

  const spin = pop.interpolate({
    inputRange: [0, 1],
    outputRange: ["-14deg", "0deg"],
  });

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Confetti />
      <View
        style={{
          flex: 1,
          width: "100%",
          maxWidth: MAX_WIDTH,
          alignSelf: "center",
          paddingHorizontal: 28,
          justifyContent: "center",
          alignItems: "center",
          gap: 18,
        }}
      >
        <Animated.View
          style={{ transform: [{ scale: pop }, { rotate: spin }] }}
        >
          <View
            style={{
              width: 118,
              height: 118,
              borderRadius: 59,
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
                top: 6,
                left: 6,
                right: 6,
                bottom: 6,
                borderRadius: 50,
                borderWidth: 1.5,
                borderStyle: "dashed",
                borderColor: colors.text,
              }}
            />
            <Icon
              name={isGoal ? "trophy" : (step?.icon ?? "star")}
              size={50}
              color={colors.bg}
            />
          </View>
        </Animated.View>
        <View style={{ alignSelf: "center" }}>
          <Chip
            label={isGoal ? "+50 XP" : `+${p.xp ?? 20} XP`}
            color={cat.sunshine}
            icon="star"
            solid
            textColor={colors.bg}
            v="bodyStrong"
          />
        </View>
        <T v="display" center accessibilityRole="header">
          {isGoal
            ? "Goal crushed!"
            : step && !custom && headlines[step.id]
              ? headlines[step.id]
              : "Step stitched!"}
        </T>
        <T c="muted" center>
          {isGoal
            ? `You completed "${p.title}". Take a second to feel proud. You earned it.`
            : `Step ${idx} of ${pathway.title} is stitched. That took real ${custom ? "effort" : "courage"}. Want to capture how it felt?`}
        </T>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            paddingHorizontal: 16,
            paddingVertical: 10,
            borderRadius: 99,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <Icon name="flame" size={18} color={cat.coral} fill={cat.coral} />
          <T v="label">{streak}-day streak</T>
          <T v="label" color={cat.coral}>
            · keep it going!
          </T>
        </View>
        {newBadges.length ? (
          <View style={{ gap: 10, alignItems: "center" }}>
            <T v="overline" c="muted">
              New patch{newBadges.length > 1 ? "es" : ""} earned
            </T>
            <View
              style={{
                flexDirection: "row",
                gap: 14,
                flexWrap: "wrap",
                justifyContent: "center",
              }}
            >
              {newBadges.map((b) => (
                <View key={b.id} style={{ alignItems: "center", gap: 6 }}>
                  <Patch
                    status="earned"
                    color={cat[b.color]}
                    rimColor={cat.sunshine}
                    size={48}
                    icon={b.icon}
                  />
                  <T v="caption">{b.title}</T>
                </View>
              ))}
            </View>
          </View>
        ) : null}
        <View style={{ height: 24 }} />
        <View style={{ alignSelf: "stretch", gap: 10 }}>
          {step ? (
            <Button
              label="Reflect in journal"
              icon="pencil"
              onPress={() => {
                goBack("/");
                router.navigate({
                  pathname: "/(tabs)/journal",
                  params: { prompt: step.reflection },
                });
              }}
            />
          ) : null}
          <Button
            label={isGoal ? "Back to my goals" : "Back to my pathway"}
            variant={step ? "ghost" : "primary"}
            icon={null}
            onPress={() => goBack("/")}
          />
        </View>
      </View>
    </View>
  );
}
