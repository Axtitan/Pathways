import { useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, Pressable, Share, View } from 'react-native';
import type { SparkCard } from '../data/content';
import { useTheme } from '../theme/ThemeProvider';
import { alpha } from '../theme/tokens';
import { Icon } from './Icon';
import { T, tap } from './ui';

const kindLabel = { quote: 'Quote', affirmation: 'Affirmation', advice: 'Mini advice' } as const;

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
  const rotate = pos.x.interpolate({ inputRange: [-300, 0, 300], outputRange: ['-8deg', '0deg', '8deg'] });
  const isLiked = liked.includes(card.id);
  const isSaved = saved.includes(card.id);

  return (
    <View style={{ height: 266 }}>
      {/* stacked cards behind for the swipe affordance */}
      <View style={{ position: 'absolute', left: 22, right: 22, bottom: 0, height: 36, borderRadius: 24, backgroundColor: alpha(colors.inkBg, 0.25) }} />
      <View style={{ position: 'absolute', left: 11, right: 11, bottom: 8, height: 36, borderRadius: 26, backgroundColor: alpha(colors.inkBg, 0.52) }} />
      <Animated.View
        {...responder.panHandlers}
        accessibilityLabel={`${kindLabel[card.kind]}: ${card.text}${card.author ? ` by ${card.author}` : ''}. Swipe for the next card.`}
        style={{
          height: 248,
          borderRadius: 26,
          padding: 22,
          gap: 14,
          backgroundColor: colors.inkBg,
          overflow: 'hidden',
          transform: [{ translateX: pos.x }, { rotate }],
        }}
      >
        <View style={{ flex: 1, justifyContent: 'center', gap: 10 }}>
          <T v="quote" color={colors.inkText} style={{ fontSize: card.text.length > 90 ? 19 : 22, lineHeight: card.text.length > 90 ? 25 : 28 }}>
            {card.kind === 'quote' ? `“${card.text}”` : card.text}
          </T>
          {card.author ? (
            <T v="label" color={colors.inkMuted}>
              {card.author}
            </T>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={isLiked ? 'Unlike' : 'Like'} hitSlop={8} onPress={() => { tap(); onReact('liked', card.id); }}>
            <Icon name="heart" size={20} color={isLiked ? cat.pink : colors.inkMuted} fill={isLiked ? cat.pink : 'none'} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={isSaved ? 'Remove from saved' : 'Save'} hitSlop={8} onPress={() => { tap(); onReact('saved', card.id); }}>
            <Icon name="bookmark" size={20} color={isSaved ? colors.primary : colors.inkMuted} fill={isSaved ? colors.primary : 'none'} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Share"
            hitSlop={8}
            onPress={() => Share.share({ message: `${card.text}${card.author ? ` — ${card.author}` : ''} (via Pathways)` }).catch(() => {})}
          >
            <Icon name="share" size={20} color={colors.inkMuted} />
          </Pressable>
          <View style={{ flex: 1 }} />
          <Pressable accessibilityRole="button" accessibilityLabel="Next card" onPress={() => advance(-1)} style={{ alignItems: 'flex-end', gap: 4 }} hitSlop={8}>
            <T v="caption" color={colors.inkMuted}>
              {kindLabel[card.kind]} · {index + 1} of {cards.length}
            </T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              {cards.map((c, i) => (
                <View key={c.id} style={{ width: i === index ? 16 : 6, height: 5, borderRadius: 3, backgroundColor: i === index ? colors.inkText : colors.inkMuted, opacity: i === index ? 1 : 0.35 }} />
              ))}
            </View>
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}
