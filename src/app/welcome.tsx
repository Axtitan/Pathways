import { router, useFocusEffect } from "expo-router";
import { memo, useCallback, useEffect, useState } from "react";
import { Animated, Easing, Platform, View } from "react-native";
import { Logo } from "../components/Logo";
import { Button, Patch, Screen, T } from "../components/ui";
import { type IconName } from "../components/Icon";
import { useStore } from "../data/store";
import { useTheme } from "../theme/ThemeProvider";
import { alpha } from "../theme/tokens";

const ORBIT_RADIUS = 124;
const CONTAINER_SIZE = 280;

const FloatingPatch = memo(function FloatingPatch({
  icon,
  color,
  size = 44,
  angleDeg,
  delay,
  radialDuration,
  tangentDuration,
  radialRange,
  tangentRange,
  wobbleDeg,
  wobbleDuration,
  counterSpin,
  active,
}: {
  icon: IconName;
  color: string;
  size?: number;
  angleDeg: number;
  delay: number;
  radialDuration: number;
  tangentDuration: number;
  radialRange: number;
  tangentRange: number;
  wobbleDeg: number;
  wobbleDuration: number;
  counterSpin: Animated.AnimatedInterpolation<string>;
  active: boolean;
}) {
  const [radial] = useState(() => new Animated.Value(0));
  const [tangent] = useState(() => new Animated.Value(0));
  const [wobble] = useState(() => new Animated.Value(0));
  const native = Platform.OS !== "web";

  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const baseLeft = CONTAINER_SIZE / 2 + ORBIT_RADIUS * cos - size / 2;
  const baseTop = CONTAINER_SIZE / 2 + ORBIT_RADIUS * sin - size / 2;

  useEffect(() => {
    if (!active) return;
    const breathLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(radial, {
          toValue: 1,
          duration: radialDuration,
          delay,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: native,
        }),
        Animated.timing(radial, {
          toValue: -1,
          duration: Math.round(radialDuration * 1.18),
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: native,
        }),
        Animated.timing(radial, {
          toValue: 0,
          duration: Math.round(radialDuration * 0.9),
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: native,
        }),
      ]),
    );
    const tangentLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(tangent, {
          toValue: 1,
          duration: tangentDuration,
          delay: Math.round(delay * 0.5),
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: native,
        }),
        Animated.timing(tangent, {
          toValue: -1,
          duration: Math.round(tangentDuration * 1.15),
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: native,
        }),
        Animated.timing(tangent, {
          toValue: 0,
          duration: Math.round(tangentDuration * 0.9),
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: native,
        }),
      ]),
    );
    const wobbleLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(wobble, {
          toValue: 1,
          duration: wobbleDuration,
          delay: Math.round(delay * 0.6),
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: native,
        }),
        Animated.timing(wobble, {
          toValue: -1,
          duration: Math.round(wobbleDuration * 1.2),
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: native,
        }),
        Animated.timing(wobble, {
          toValue: 0,
          duration: Math.round(wobbleDuration * 0.9),
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: native,
        }),
      ]),
    );
    breathLoop.start();
    tangentLoop.start();
    wobbleLoop.start();
    return () => {
      breathLoop.stop();
      tangentLoop.stop();
      wobbleLoop.stop();
    };
  }, [
    active,
    radial,
    tangent,
    wobble,
    delay,
    radialDuration,
    tangentDuration,
    wobbleDuration,
    native,
  ]);

  const tx = Animated.add(
    radial.interpolate({
      inputRange: [-1, 1],
      outputRange: [-radialRange * cos, radialRange * cos],
    }),
    tangent.interpolate({
      inputRange: [-1, 1],
      outputRange: [tangentRange * sin, -tangentRange * sin],
    }),
  );
  const ty = Animated.add(
    radial.interpolate({
      inputRange: [-1, 1],
      outputRange: [-radialRange * sin, radialRange * sin],
    }),
    tangent.interpolate({
      inputRange: [-1, 1],
      outputRange: [-tangentRange * cos, tangentRange * cos],
    }),
  );
  const tilt = wobble.interpolate({
    inputRange: [-1, 1],
    outputRange: [`-${wobbleDeg}deg`, `${wobbleDeg}deg`],
  });

  return (
    <Animated.View
      style={{
        position: "absolute",
        left: baseLeft,
        top: baseTop,
        transform: [
          { translateX: tx },
          { translateY: ty },
          { rotate: counterSpin },
        ],
      }}
    >
      <Animated.View style={{ transform: [{ rotate: tilt }] }}>
        <Patch
          status="done"
          icon={icon}
          color={color}
          size={size}
          welcome={true}
        />
      </Animated.View>
    </Animated.View>
  );
});

export default function Welcome() {
  const { colors, cat, mode } = useTheme();
  const { state } = useStore();
  const [isFocused, setIsFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, []),
  );
  useEffect(() => {
    if (isFocused && state.user) {
      router.replace("/(tabs)");
    }
  }, [isFocused, state.user]);
  const [fade] = useState(() => new Animated.Value(0));
  const [orbit] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(fade, {
      toValue: 1,
      duration: 600,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [fade]);

  useEffect(() => {
    if (!isFocused) return;
    orbit.setValue(0);
    const spin = Animated.loop(
      Animated.timing(orbit, {
        toValue: 1,
        duration: 60000,
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== "web",
      }),
    );
    spin.start();
    return () => spin.stop();
  }, [isFocused, orbit]);

  const orbitSpin = orbit.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });
  const counterSpin = orbit.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "-360deg"],
  });

  return (
    <Screen padBottom={40}>
      <View
        style={{ height: 320, alignItems: "center", justifyContent: "center" }}
      >
        {/* Subtle orbit guide ring (solid, not stitched) */}
        <View
          style={{
            position: "absolute",
            width: ORBIT_RADIUS * 2,
            height: ORBIT_RADIUS * 2,
            borderRadius: ORBIT_RADIUS,
            borderWidth: 1,
            borderColor: alpha(colors.border, 0.55),
          }}
        />
        {/* Centre logo sewn on as a patch */}
        <View
          style={{
            width: 152,
            height: 152,
            borderRadius: 76,
            backgroundColor: colors.surface,
            borderWidth: 5,
            borderColor: mode === "dark" ? "#FFFFFF" : "#000000",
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
              borderRadius: 70,
              borderWidth: 1.5,
              borderStyle: "dashed",
              borderColor: colors.muted,
            }}
          />
          <Logo size={116} background={colors.surface} />
        </View>
        {/* Slowly orbiting ring of first-week merit patches with radial + tangential breathing */}
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            width: CONTAINER_SIZE,
            height: CONTAINER_SIZE,
            transform: [{ rotate: orbitSpin }],
          }}
        >
          <FloatingPatch
            icon="flame"
            color={cat.coral}
            size={48}
            angleDeg={-130}
            delay={0}
            radialDuration={7200}
            tangentDuration={6400}
            radialRange={16}
            tangentRange={22}
            wobbleDeg={7}
            wobbleDuration={8500}
            counterSpin={counterSpin}
            active={isFocused}
          />
          <FloatingPatch
            icon="star"
            color={cat.sunshine}
            size={46}
            angleDeg={-50}
            delay={900}
            radialDuration={8600}
            tangentDuration={7800}
            radialRange={18}
            tangentRange={24}
            wobbleDeg={9}
            wobbleDuration={9800}
            counterSpin={counterSpin}
            active={isFocused}
          />
          <FloatingPatch
            icon="target"
            color={cat.sky}
            size={44}
            angleDeg={22}
            delay={400}
            radialDuration={6800}
            tangentDuration={8400}
            radialRange={15}
            tangentRange={20}
            wobbleDeg={8}
            wobbleDuration={7600}
            counterSpin={counterSpin}
            active={isFocused}
          />
          <FloatingPatch
            icon="book"
            color={cat.pink}
            size={38}
            angleDeg={94}
            delay={1700}
            radialDuration={9200}
            tangentDuration={7000}
            radialRange={17}
            tangentRange={24}
            wobbleDeg={10}
            wobbleDuration={10500}
            counterSpin={counterSpin}
            active={isFocused}
          />
          <FloatingPatch
            icon="megaphone"
            color={cat.lavender}
            size={44}
            angleDeg={162}
            delay={1200}
            radialDuration={7800}
            tangentDuration={9000}
            radialRange={16}
            tangentRange={21}
            wobbleDeg={6}
            wobbleDuration={9100}
            counterSpin={counterSpin}
            active={isFocused}
          />
        </Animated.View>
      </View>
      <Animated.View style={{ gap: 16, opacity: fade }}>
        <T v="display" accessibilityRole="header">
          Let&apos;s build your future, one step at a time.
        </T>
        <T c="muted">
          Daily sparks, goals you can actually see, and guided pathways that
          grow your confidence.
        </T>
        <View style={{ height: 8 }} />
        <Button
          label="Get started"
          onPress={() => router.push("/onboarding")}
        />
        <Button
          label="I already have an account"
          variant="secondary"
          icon={null}
          onPress={() => router.push("/signin")}
        />
        <T v="caption" c="muted" center>
          For ages 13+. We only ask for your first name. No ads, ever.
        </T>
      </Animated.View>
    </Screen>
  );
}
