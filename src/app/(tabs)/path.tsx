import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { FlatList, Pressable, useWindowDimensions, View } from "react-native";
import { Icon } from "../../components/Icon";
import {
  Bubble,
  Button,
  Card,
  Chip,
  MAX_WIDTH,
  Patch,
  ProgressBar,
  Screen,
  SectionHeader,
  T,
} from "../../components/ui";
import {
  comingSoonPathways,
  confidenceBuilder,
  levelFor,
  type PathwayStep,
} from "../../data/content";
import { useStore } from "../../data/store";
import { useSingleFlight } from "../../lib/useSingleFlight";
import { useTheme } from "../../theme/ThemeProvider";
import { alpha, fonts } from "../../theme/tokens";

export default function Path() {
  const { colors, cat, mode } = useTheme();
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
    const t = setTimeout(
      () =>
        listRef.current?.scrollToIndex({ index: currentIdx, animated: false }),
      50,
    );
    return () => clearTimeout(t);
  }, [currentIdx]);

  const onViewable = useRef(
    ({ viewableItems }: { viewableItems: { index?: number | null }[] }) => {
      if (viewableItems[0]?.index != null) setVisible(viewableItems[0].index);
    },
  ).current;

  const statusOf = (i: number) =>
    done.includes(steps[i].id) ? "done" : i === done.length ? "now" : "locked";
  const focused = steps[visible] ?? steps[currentIdx];
  const focusedStatus = statusOf(steps.indexOf(focused));

  const complete = () => {
    const step = steps[done.length];
    if (!step) return;
    const { xp, newBadges } = completeStep(step.id);
    router.push({
      pathname: "/celebrate",
      params: {
        kind: "step",
        stepId: step.id,
        xp: String(xp),
        badges: newBadges.join(","),
      },
    });
  };
  // A double-tap would otherwise open two celebration screens and log the step twice.
  const [completeOnce, completing] = useSingleFlight(complete, 1000);

  return (
    <Screen
      padBottom={160}
      footer={(bottomInset) => (
        <View
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: colors.surface,
            borderTopWidth: 1,
            borderTopColor: colors.border,
          }}
        >
          <View
            style={{
              width: "100%",
              maxWidth: MAX_WIDTH,
              alignSelf: "center",
              paddingHorizontal: 24,
              paddingTop: 14,
              paddingBottom: 14 + bottomInset,
              gap: 12,
            }}
          >
            {allDone ? (
              <Button
                label="Pathway complete! Reflect"
                icon="pencil"
                onPress={() => router.navigate("/(tabs)/journal")}
              />
            ) : (
              <Button
                label={`Stitch step ${done.length + 1}`}
                icon="check"
                disabled={completing}
                onPress={completeOnce}
              />
            )}
          </View>
        </View>
      )}
    >
      <View style={{ gap: 4 }}>
        <T v="display" accessibilityRole="header">
          {confidenceBuilder.title}
        </T>
        <T c="muted">{confidenceBuilder.tagline}</T>
      </View>

      {/* Level gold patch + XP bar beside it */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Patch
          status="done"
          color={cat.sunshine}
          size={36}
          label={String(level.level)}
        />
        <View style={{ flex: 1, gap: 6 }}>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <T v="label" style={{ fontFamily: fonts.bold }}>
              Level {level.level} · {level.name}
            </T>
            <T v="caption" c="muted">
              {state.xp} / {level.next} XP
            </T>
          </View>
          <ProgressBar value={level.progress} color={cat.sunshine} height={7} />
        </View>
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
          initialNumToRender={3}
          maxToRenderPerBatch={3}
          windowSize={3}
          contentContainerStyle={{ paddingHorizontal: 24, gap: 12 }}
          getItemLayout={(_, index) => ({
            length: cardW + 12,
            offset: (cardW + 12) * index,
            index,
          })}
          onViewableItemsChanged={onViewable}
          viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
          renderItem={({ item, index }) => {
            const st = statusOf(index);
            const c = cat[item.color];
            const locked = st === "locked";
            const patchStatus =
              st === "done" ? "done" : st === "now" ? "next" : "todo";
            return (
              <Card
                borderColor={st === "now" ? alpha(c, 0.55) : undefined}
                style={{
                  width: cardW,
                  minHeight: 270,
                  padding: 22,
                  gap: 14,
                  borderRadius: 26,
                  opacity: locked ? 0.6 : 1,
                  borderWidth: st === "now" ? 1.5 : 1,
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <Patch
                    status={patchStatus}
                    color={c}
                    size={50}
                    icon={locked ? "lock" : item.icon}
                    stitchColor={
                      locked
                        ? colors.muted
                        : st === "done"
                          ? mode === "dark"
                            ? colors.bg
                            : colors.text
                          : c
                    }
                  />
                  <T
                    style={{
                      fontFamily: fonts.black,
                      fontSize: 30,
                      lineHeight: 34,
                    }}
                    color={locked ? colors.muted : colors.border}
                  >
                    {String(index + 1).padStart(2, "0")}
                  </T>
                </View>
                <T v="title" c={locked ? "muted" : "text"}>
                  {item.title}
                </T>
                <T c="muted">
                  {locked
                    ? `Unlocks after step ${index}. ${item.summary}`
                    : item.challenge}
                </T>
                <View style={{ flex: 1 }} />
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <Chip
                    label={`${item.minutes} min`}
                    color={cat.sky}
                    icon="clock"
                    v="caption"
                  />
                  <Chip
                    label={`+${item.xp} XP`}
                    color={cat.sunshine}
                    icon="star"
                    v="caption"
                  />
                </View>
              </Card>
            );
          }}
        />
      </View>

      {focusedStatus !== "locked" ? (
        <View
          style={{
            flexDirection: "row",
            gap: 10,
            alignItems: "flex-start",
            padding: 14,
            borderRadius: 16,
            borderWidth: 1.5,
            borderStyle: "dashed",
            borderColor: colors.border,
          }}
        >
          <Icon name="book" size={18} color={cat.lavender} />
          <T v="label" style={{ flex: 1 }}>
            <T
              v="label"
              style={{ fontFamily: fonts.extrabold }}
              color={cat.lavender}
            >
              Then reflect:{" "}
            </T>
            {focused.reflection}
          </T>
        </View>
      ) : null}

      <SectionHeader
        title="All steps"
        action={`${done.length} of ${steps.length} stitched`}
      />
      <Card style={{ padding: 8, gap: 0, borderRadius: 24 }}>
        {steps.map((s, i) => {
          const st = statusOf(i);
          const c = cat[s.color];
          return (
            <Pressable
              key={s.id}
              disabled={st === "locked"}
              onPress={() =>
                listRef.current?.scrollToIndex({ index: i, animated: true })
              }
              accessibilityRole="button"
              accessibilityState={{ disabled: st === "locked" }}
              accessibilityLabel={`Step ${i + 1}, ${s.title}, ${st === "done" ? "stitched" : st === "now" ? "next" : "locked"}`}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 14,
                padding: 12,
                borderRadius: 16,
                backgroundColor: st === "now" ? alpha(c, 0.08) : "transparent",
              }}
            >
              <Patch
                status={st === "done" ? "done" : st === "now" ? "next" : "todo"}
                color={cat.sunshine}
                size={36}
                icon={
                  st === "done" ? "check" : st === "locked" ? "lock" : undefined
                }
                label={st === "now" ? String(i + 1) : undefined}
              />
              <View style={{ flex: 1, gap: 2 }}>
                <T v="bodyStrong" c={st === "locked" ? "muted" : "text"}>
                  {s.title}
                </T>
                <T v="caption" color={st === "now" ? c : colors.muted}>
                  {st === "done"
                    ? "Stitched"
                    : st === "now"
                      ? `Next · +${s.xp} XP`
                      : `Unlocks after step ${i}`}
                </T>
              </View>
              {st !== "locked" ? (
                <Icon name="chevronRight" size={18} color={colors.muted} />
              ) : null}
            </Pressable>
          );
        })}
      </Card>

      <SectionHeader title="More pathways" />
      <View style={{ flexDirection: "row", gap: 12 }}>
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
