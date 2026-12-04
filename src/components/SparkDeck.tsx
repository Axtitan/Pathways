import { useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, Pressable, Share, View } from 'react-native';
import type { SparkCard } from '../data/content';
import { useTheme } from '../theme/ThemeProvider';
import { alpha } from '../theme/tokens';
import { Icon } from './Icon';
import { Chip, T, tap } from './ui';

const kindLabel = { quote: "TODAY'S SPARK", affirmation: 'AFFIRMATION', advice: 'MINI ADVICE' } as const;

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
  onReact: (kind: 'liked' | 'saved', id: string) => void;
  onSwipe?: (index: number) => void;
}) {
  const { colors, cat } = useTheme();
  const [index, setIndex] = useState(0);
  const pos = useRef(new Animated.ValueXY()).current;
  const native = Platform.OS !== 'web';
  const accent = [colors.primary, cat.lavender, cat.sky];

  const advance = (dir: 1 | -1) => {
    Animated.timing(pos, { toValue: { x: dir * 420, y: 0 }, duration: 220, useNativeDriver: native }).start(() => {
      pos.setValue({ x: 0, y: 0 });
      setIndex((i) => {
        const n = (i + 1) % cards.length;
        onSwipe?.(n);
        return n;
      });
    });
    tap();
  };

  const responder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderMove: Animated.event([null, { dx: pos.x }], { useNativeDriver: false }),
        onPanResponderRelease: (_, g) => {
          if (Math.abs(g.dx) > 90 || Math.abs(g.vx) > 0.6) advance(g.dx > 0 ? 1 : -1);
          else Animated.spring(pos, { toValue: { x: 0, y: 0 }, useNativeDriver: native, bounciness: 10 }).start();
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cards.length],
  );

  const card = cards[index];
  const color = accent[index % accent.length];
  const rotate = pos.x.interpolate({ inputRange: [-300, 0, 300], outputRange: ['-8deg', '0deg', '8deg'] });
  const isLiked = liked.includes(card.id);
  const isSaved = saved.includes(card.id);

  return (
    <View style={{ height: 290 }}>
      {/* stacked cards behind for the swipe affordance */}
      <View style={{ position: 'absolute', left: 24, right: 24, bottom: 0, height: 40, borderRadius: 24, backgroundColor: colors.surface2 }} />
      <View style={{ position: 'absolute', left: 12, right: 12, bottom: 10, height: 40, borderRadius: 26, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }} />
      <Animated.View
        {...responder.panHandlers}
        accessibilityLabel={`${kindLabel[card.kind]}: ${card.text}${card.author ? ` by ${card.author}` : ''}. Swipe for the next card.`}
        style={{
          height: 270,
          borderRadius: 28,
          padding: 22,
          gap: 14,
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: alpha(color, 0.4),
          overflow: 'hidden',
          transform: [{ translateX: pos.x }, { rotate }],
        }}
      >
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: alpha(color, 0.08) }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Chip label={kindLabel[card.kind]} color={color} icon="sparkle" />
          <T v="label" c="muted">
            {index + 1} / {cards.length}
          </T>
        </View>
        <View style={{ flex: 1, justifyContent: 'center', gap: 8 }}>
          <T v="quote" style={{ fontSize: card.text.length > 90 ? 19 : 22, lineHeight: card.text.length > 90 ? 26 : 30 }}>
            {card.kind === 'quote' ? `“${card.text}”` : card.text} {card.emoji}
          </T>
          {card.author ? (
            <T v="label" c="muted">
              {card.author}
            </T>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={isLiked ? 'Unlike' : 'Like'} hitSlop={8} onPress={() => { tap(); onReact('liked', card.id); }}>
            <Icon name="heart" size={22} color={isLiked ? cat.pink : colors.muted} fill={isLiked ? cat.pink : 'none'} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={isSaved ? 'Remove from saved' : 'Save'} hitSlop={8} onPress={() => { tap(); onReact('saved', card.id); }}>
            <Icon name="bookmark" size={22} color={isSaved ? colors.primary : colors.muted} fill={isSaved ? colors.primary : 'none'} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Share"
            hitSlop={8}
            onPress={() => Share.share({ message: `${card.text}${card.author ? ` — ${card.author}` : ''} (via Pathways)` }).catch(() => {})}
          >
            <Icon name="share" size={22} color={colors.muted} />
          </Pressable>
          <View style={{ flex: 1 }} />
          <Pressable accessibilityRole="button" accessibilityLabel="Next card" onPress={() => advance(-1)} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }} hitSlop={8}>
            {cards.map((c, i) => (
              <View key={c.id} style={{ width: i === index ? 18 : 6, height: 6, borderRadius: 3, backgroundColor: i === index ? color : colors.border }} />
            ))}
            <T v="caption" c="muted" style={{ marginLeft: 4 }}>
              Swipe
            </T>
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}
