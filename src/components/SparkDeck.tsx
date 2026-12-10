import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  PanResponder,
  Platform,
  Pressable,
  Share,
  View,
} from "react-native";
import type { SparkCard } from "../data/content";
import { useTheme } from "../theme/ThemeProvider";
import { alpha } from "../theme/tokens";
import { Icon } from "./Icon";
import { T, tap } from "./ui";

const kindLabel = {
  quote: "Quote",
  affirmation: "Affirmation",
  advice: "Mini advice",
} as const;

const DECK_H = 266;
const CARD_H = 248;
/** How dim the card behind looks (it reads as the old flat stack layer). */
const UNDER_OPACITY = 0.52;

/**
 * Each slot is one physical card in the deck. `x` follows the finger and the throw
 * (JS driver, because the drag feeds it). `depth` is 0 at the front and 1 tucked
 * behind, and drives scale, drop and dimming on an inner view (native driver).
 * The two never share a node, so they never mix drivers.
 */
type Slot = { x: Animated.Value; depth: Animated.Value };

export function SparkDeck({
  cards,
  liked,
  saved,
  onReact,
  onSwipe,
}: {
  cards: SparkCard[];
  liked: string[];
  saved: string[];
  onReact: (kind: "liked" | "saved", id: string) => void;
  onSwipe?: (index: number) => void;
}) {
  const { colors } = useTheme();
  const native = Platform.OS !== "web";
  const [slots] = useState<[Slot, Slot]>(() => [
    { x: new Animated.Value(0), depth: new Animated.Value(0) },
    { x: new Animated.Value(0), depth: new Animated.Value(1) },
  ]);

  const [index, setIndex] = useState(0);
  const [top, setTop] = useState<0 | 1>(0);
  /** True while the thrown card is sliding back in behind the new front card. */
  const [tucked, setTucked] = useState(false);
  const [width, setWidth] = useState(350);
  /** Which neighbour waits behind the front card: swiping left reveals the next card, right the previous one. */
  const [peek, setPeek] = useState<"next" | "prev">("next");

  // The responder is created once, so it reads live values through refs.
  const live = useRef({
    index,
    top,
    width,
    peek,
    busy: false,
    reduceMotion: false,
    /** Jumps a running swipe to its end, so a quick second swipe is never ignored. */
    settle: undefined as undefined | (() => void),
    count: cards.length,
    onSwipe,
  });
  useLayoutEffect(() => {
    Object.assign(live.current, {
      index,
      top,
      width,
      count: cards.length,
      onSwipe,
    });
  });

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(
      (v) => (live.current.reduceMotion = v),
    );
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (v) => (live.current.reduceMotion = v),
    );
    return () => sub.remove();
  }, []);

  /**
   * Throw the front card to one side, then tuck it in behind the new front card.
   * dir -1 (left) moves to the next card, dir 1 (right) back to the previous one.
   */
  const advance = (dir: 1 | -1, velocity = 0) => {
    const s = live.current;
    if (s.count < 2) return;
    s.settle?.();
    s.busy = true;
    tap();
    const want = dir === 1 ? "prev" : "next";
    if (s.peek !== want) {
      s.peek = want;
      setPeek(want);
    }
    const n = (s.index + (dir === 1 ? -1 : 1) + s.count) % s.count;
    const newTop: 0 | 1 = s.top === 0 ? 1 : 0;
    const out = slots[s.top];
    const inc = slots[newTop];

    const done = () => {
      setTop(newTop);
      setTucked(false);
      setIndex(n);
      setPeek("next");
      Object.assign(s, {
        top: newTop,
        index: n,
        peek: "next",
        busy: false,
        settle: undefined,
      });
      s.onSwipe?.(n);
    };
    s.settle = () => {
      for (const v of [out.x, out.depth, inc.depth]) v.stopAnimation();
      out.x.setValue(0);
      out.depth.setValue(1);
      inc.depth.setValue(0);
      done();
    };

    if (s.reduceMotion) {
      s.settle();
      return;
    }

    // 1. Throw: carry the finger's speed out past the deck edge. The other card rises at the same time.
    Animated.timing(inc.depth, {
      toValue: 0,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: native,
    }).start();
    Animated.spring(out.x, {
      toValue: dir * s.width * 1.12,
      velocity: velocity * 1000,
      stiffness: 260,
      damping: 24,
      mass: 1,
      overshootClamping: true,
      // It is off the deck by now, so stop as soon as it is close rather than creeping in.
      restDisplacementThreshold: 6,
      restSpeedThreshold: 40,
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (!finished) return; // settled early by a new swipe
      // 2. Now clear of the deck, move it behind the new front card and slide it home.
      setTucked(true);
      Animated.parallel([
        Animated.timing(out.x, {
          toValue: 0,
          duration: 460,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: false,
        }),
        Animated.timing(out.depth, {
          toValue: 1,
          duration: 460,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: native,
        }),
      ]).start(({ finished: ok }) => {
        if (ok) done();
      });
    });
  };
  const advanceRef = useRef(advance);
  useLayoutEffect(() => {
    advanceRef.current = advance;
  });

  // Claim clearly sideways drags before the page's vertical scroll can, and keep them.
  const sideways = (g: { dx: number; dy: number }) =>
    Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy) * 1.2;
  const springBack = () =>
    Animated.spring(slots[live.current.top].x, {
      toValue: 0,
      useNativeDriver: false,
      bounciness: 8,
    }).start();

  // The handlers read refs only while a gesture runs, never during render.
  // eslint-disable-next-line react-hooks/refs
  const [responder] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => sideways(g),
      onMoveShouldSetPanResponder: (_, g) => sideways(g),
      onPanResponderTerminationRequest: () => false,
      // A new swipe during the previous card's tuck finishes that tuck at once.
      onPanResponderGrant: () => live.current.settle?.(),
      onPanResponderMove: (_, g) => {
        const want = g.dx > 0 ? "prev" : "next";
        if (live.current.peek !== want) {
          live.current.peek = want;
          setPeek(want);
        }
        slots[live.current.top].x.setValue(g.dx);
      },
      onPanResponderRelease: (_, g) => {
        // A short flick counts as much as a long drag.
        if (
          Math.abs(g.dx) > 60 ||
          (Math.abs(g.vx) > 0.3 && Math.abs(g.dx) > 12)
        )
          advanceRef.current(g.dx > 0 ? 1 : -1, g.vx);
        else springBack();
      },
      onPanResponderTerminate: springBack,
    }),
  );

  // The card behind sits 11px in from each side, its bottom 10px below the front card (the old stack layer).
  const underScale = Math.max(0.8, (width - 22) / width);
  const underDrop = DECK_H - 8 - CARD_H / 2 - (CARD_H / 2) * underScale;

  const renderSlot = (s: 0 | 1) => {
    const isTop = s === top;
    const pos = isTop
      ? index
      : (index + (peek === "prev" ? -1 : 1) + cards.length) % cards.length;
    const card = cards[pos];
    const { x, depth } = slots[s];
    const rotate = x.interpolate({
      inputRange: [-400, 0, 400],
      outputRange: ["-9deg", "0deg", "9deg"],
    });
    const interactive = isTop && !tucked;
    return (
      <Animated.View
        key={s}
        pointerEvents={interactive ? "auto" : "none"}
        importantForAccessibility={interactive ? "auto" : "no-hide-descendants"}
        accessibilityElementsHidden={!interactive}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          height: CARD_H,
          transform: [{ translateX: x }, { rotate }],
        }}
      >
        <Animated.View
          style={{
            flex: 1,
            opacity: depth.interpolate({
              inputRange: [0, 1],
              outputRange: [1, UNDER_OPACITY],
            }),
            transform: [
              {
                translateY: depth.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, underDrop],
                }),
              },
              {
                scale: depth.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, underScale],
                }),
              },
            ],
          }}
        >
          <Face
            card={card}
            position={pos}
            count={cards.length}
            liked={liked.includes(card.id)}
            saved={saved.includes(card.id)}
            onReact={onReact}
            onNext={() => advance(-1)}
          />
        </Animated.View>
      </Animated.View>
    );
  };

  // Painter's order: the far stack layer, then whichever card is behind, then the front card.
  // While tucking, the thrown card (still `top`) is drawn behind the incoming one.
  const back: 0 | 1 = top === 0 ? 1 : 0;
  const order: (0 | 1)[] = tucked ? [top, back] : [back, top];

  return (
    <View
      {...responder.panHandlers}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ height: DECK_H }}
    >
      <View
        style={{
          position: "absolute",
          left: 22,
          right: 22,
          bottom: 0,
          height: 36,
          borderRadius: 24,
          backgroundColor: alpha(colors.inkBg, 0.25),
        }}
      />
      {cards.length > 1 ? order.map(renderSlot) : renderSlot(top)}
    </View>
  );
}

function Face({
  card,
  position,
  count,
  liked,
  saved,
  onReact,
  onNext,
}: {
  card: SparkCard;
  position: number;
  count: number;
  liked: boolean;
  saved: boolean;
  onReact: (kind: "liked" | "saved", id: string) => void;
  onNext: () => void;
}) {
  const { colors, cat } = useTheme();
  return (
    <View
      accessibilityLabel={`${kindLabel[card.kind]}: ${card.text}${card.author ? ` by ${card.author}` : ""}. Swipe for the next card.`}
      style={{
        flex: 1,
        borderRadius: 26,
        padding: 22,
        gap: 14,
        backgroundColor: colors.inkBg,
        overflow: "hidden",
      }}
    >
      <View style={{ flex: 1, justifyContent: "center", gap: 10 }}>
        <T
          v="quote"
          color={colors.inkText}
          style={{
            fontSize: card.text.length > 90 ? 19 : 22,
            lineHeight: card.text.length > 90 ? 25 : 28,
          }}
        >
          {card.kind === "quote" ? `“${card.text}”` : card.text}
        </T>
        {card.author ? (
          <T v="label" color={colors.inkMuted}>
            {card.author}
          </T>
        ) : null}
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 18 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={liked ? "Unlike" : "Like"}
          hitSlop={8}
          onPress={() => {
            tap();
            onReact("liked", card.id);
          }}
        >
          <Icon
            name="heart"
            size={20}
            color={liked ? cat.pink : colors.inkMuted}
            fill={liked ? cat.pink : "none"}
          />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={saved ? "Remove from saved" : "Save"}
          hitSlop={8}
          onPress={() => {
            tap();
            onReact("saved", card.id);
          }}
        >
          <Icon
            name="bookmark"
            size={20}
            color={saved ? colors.primary : colors.inkMuted}
            fill={saved ? colors.primary : "none"}
          />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Share"
          hitSlop={8}
          onPress={() =>
            Share.share({
              message: `${card.text}${card.author ? ` — ${card.author}` : ""} (via Pathways)`,
            }).catch(() => {})
          }
        >
          <Icon name="share" size={20} color={colors.inkMuted} />
        </Pressable>
        <View style={{ flex: 1 }} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next card"
          onPress={onNext}
          style={{ alignItems: "flex-end", gap: 4 }}
          hitSlop={8}
        >
          <T v="caption" color={colors.inkMuted}>
            {kindLabel[card.kind]} · {position + 1} of {count}
          </T>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            {Array.from({ length: count }, (_, i) => (
              <View
                key={i}
                style={{
                  width: i === position ? 16 : 6,
                  height: 5,
                  borderRadius: 3,
                  backgroundColor:
                    i === position ? colors.inkText : colors.inkMuted,
                  opacity: i === position ? 1 : 0.35,
                }}
              />
            ))}
          </View>
        </Pressable>
      </View>
    </View>
  );
}
