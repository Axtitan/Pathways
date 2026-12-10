import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addDays, dayKey } from '../data/dates';
import { useTheme } from '../theme/ThemeProvider';
import { fonts } from '../theme/tokens';
import { Icon, type IconName } from './Icon';
import { Button, MAX_WIDTH, Patch, T, tap } from './ui';

const LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

type DayState = 'stitched' | 'missed' | 'today' | 'future' | 'before';
type Day = { key: string; date: Date; state: DayState; hot: boolean };

/**
 * Stitched = showed up. Hot = showed up and kept the streak from the day before.
 * Days before the first ever stitched day are 'before' (not missed): you hadn't started.
 */
function describe(date: Date, set: Set<string>, todayKey: string, firstKey: string): Day {
  const key = dayKey(date);
  const active = set.has(key);
  const hot = active && set.has(dayKey(addDays(date, -1)));
  if (key === todayKey) return { key, date, state: active ? 'stitched' : 'today', hot };
  if (key > todayKey) return { key, date, state: 'future', hot: false };
  if (!active && (!firstKey || key < firstKey)) return { key, date, state: 'before', hot: false };
  return { key, date, state: active ? 'stitched' : 'missed', hot };
}

/** Small corner badge on a patch: a flame for a kept streak, an x for a missed day. */
function Badge({ kind, size = 18 }: { kind: 'hot' | 'missed'; size?: number }) {
  const { colors } = useTheme();
  const hot = kind === 'hot';
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: -5,
        right: -6,
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: hot ? '#FF5A36' : colors.text,
        borderWidth: 2,
        borderColor: hot ? '#FFFFFF' : colors.bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name={(hot ? 'flame' : 'x') as IconName} size={size * 0.58} color={hot ? '#FFFFFF' : colors.bg} fill={hot ? '#FFFFFF' : 'none'} />
    </View>
  );
}

function DayPatch({ day, size, onBand, label }: { day: Day; size: number; onBand: boolean; label: string }) {
  const { colors, cat } = useTheme();
  const threads = [cat.coral, cat.sunshine, cat.lavender, cat.sky, cat.pink, cat.sunshine, cat.coral];
  const line = onBand ? colors.onPrimary : colors.muted;
  if (day.state === 'stitched') {
    return (
      <View>
        <Patch
          status="earned"
          color={threads[day.date.getDay()]}
          rimColor={onBand ? '#FFFFFF' : undefined}
          iconColor={onBand ? colors.onPrimary : undefined}
          size={size}
          label={label}
        />
        {day.hot ? <Badge kind="hot" size={size * 0.5} /> : null}
      </View>
    );
  }
  const ring = {
    today: { width: 2.5, color: onBand ? colors.onPrimary : colors.primary, text: onBand ? colors.onPrimary : colors.primary, opacity: 1 },
    missed: { width: 1.5, color: line, text: line, opacity: 0.85 },
    future: { width: 1.5, color: line, text: line, opacity: 0.4 },
    before: { width: 1.5, color: line, text: line, opacity: 0.4 },
  }[day.state];
  return (
    <View style={{ opacity: ring.opacity }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: ring.width,
          borderStyle: 'dashed',
          borderColor: ring.color,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <T v="label" color={ring.text} style={{ fontFamily: fonts.extrabold }}>
          {label}
        </T>
      </View>
      {day.state === 'missed' ? <Badge kind="missed" size={size * 0.5} /> : null}
    </View>
  );
}

function Pill({ text, icon, strong }: { text: string; icon?: IconName; strong?: boolean }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 9,
        paddingVertical: 3,
        borderRadius: 99,
        backgroundColor: strong ? colors.text : colors.surface,
      }}
    >
      {icon ? <Icon name={icon} size={12} color={strong ? colors.bg : '#FF5A36'} fill={strong ? 'none' : '#FF5A36'} /> : null}
      <T v="caption" color={strong ? colors.bg : colors.text} style={{ fontFamily: fonts.bold }}>
        {text}
      </T>
    </View>
  );
}

const dayWord = (n: number) => `${n} day${n === 1 ? '' : 's'}`;

/**
 * The tilted merit sash on Today. It opens on this week (today, then the days ahead).
 * Swipe right to see the past 7 days, with a flame on every day that kept the streak
 * and an x on missed days. Tap it for the month view.
 */
export function StreakSash({ activityDays, streak }: { activityDays: string[]; streak: number }) {
  const { colors } = useTheme();
  const [pageW, setPageW] = useState(0);
  const [open, setOpen] = useState(false);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);

  const now = new Date();
  const todayKey = dayKey(now);
  const set = new Set(activityDays);
  const firstKey = activityDays.reduce((m, d) => (!m || d < m ? d : m), '');
  const past = Array.from({ length: 7 }, (_, i) => describe(addDays(now, i - 7), set, todayKey, firstKey));
  const week = Array.from({ length: 7 }, (_, i) => describe(addDays(now, i), set, todayKey, firstKey));
  const missed = past.filter((d) => d.state === 'missed').length;
  const stitched = past.filter((d) => d.state === 'stitched').length;

  const onLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w === pageW) return;
    setPageW(w);
    // Start on this week (the second page); the past week sits to the left.
    requestAnimationFrame(() => scroller.current?.scrollTo({ x: w, animated: false }));
  };

  const page = (days: Day[], caption: ReactNode, a11y: string, key: string) => (
    <Pressable
      key={key}
      onPress={() => {
        tap();
        setOpen(true);
      }}
      accessibilityRole="button"
      accessibilityLabel={`${a11y} Opens your streak for the month.`}
      style={{ width: pageW || undefined, paddingHorizontal: 24, paddingTop: 10, paddingBottom: 12, gap: 8 }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>{caption}</View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {days.map((d) => (
          <View key={d.key} style={{ alignItems: 'center', gap: 3 }}>
            <DayPatch day={d} size={36} onBand label={LETTERS[d.date.getDay()]} />
            <T v="caption" color={colors.onPrimary} style={{ fontSize: 11, lineHeight: 13, opacity: d.state === 'future' ? 0.55 : 0.9 }}>
              {d.date.getDate()}
            </T>
          </View>
        ))}
      </View>
    </Pressable>
  );

  return (
    <>
      <View onLayout={onLayout} style={{ marginHorizontal: -24, transform: [{ rotate: '-2deg' }] }}>
        {/* Tilting a screen-wide band pulls two corners in from the edges, so the
            colour runs well past both sides and the screen trims it instead. */}
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: -48, right: -48, backgroundColor: colors.primary }} />
        <ScrollView
          ref={scroller}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          contentOffset={{ x: pageW, y: 0 }}
        >
          {page(
            past,
            <>
              {missed > 0 ? (
                <Pill text={`${missed} missed`} icon="x" strong />
              ) : stitched === 7 ? (
                <Pill text="On fire · all 7 days" icon="flame" />
              ) : (
                <Pill text={`${dayWord(stitched)} stitched`} icon={stitched > 1 ? 'flame' : undefined} />
              )}
              <Pill text="Past 7 days" />
            </>,
            stitched === 7 ? 'Past 7 days: you showed up every day.' : `Past 7 days: ${dayWord(stitched)} stitched${missed ? `, ${missed} missed` : ''}.`,
            'past',
          )}
          {page(
            week,
            <>
              <Pill text="‹ Past 7 days" />
              {streak > 1 ? <Pill text={`${dayWord(streak)} hot`} icon="flame" /> : <Pill text="Tap for the month" />}
            </>,
            `This week. ${streak > 0 ? `${dayWord(streak)} in a row.` : 'No streak yet.'} Swipe right for the past 7 days.`,
            'week',
          )}
        </ScrollView>
      </View>
      <StreakSheet visible={open} onClose={() => setOpen(false)} activityDays={activityDays} streak={streak} />
    </>
  );
}

/** Month view: the last five weeks as a calendar of patches, opened from the sash. */
function StreakSheet({
  visible,
  onClose,
  activityDays,
  streak,
}: {
  visible: boolean;
  onClose: () => void;
  activityDays: string[];
  streak: number;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const native = Platform.OS !== 'web';
  const [shown] = useState(() => new Animated.Value(0));
  const [drag] = useState(() => new Animated.Value(0));
  const [sheetH, setSheetH] = useState(640);
  const closing = useRef(false);

  useEffect(() => {
    if (!visible) return;
    closing.current = false;
    drag.setValue(0);
    shown.setValue(0);
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce) shown.setValue(1);
      else Animated.timing(shown, { toValue: 1, duration: 360, easing: Easing.bezier(0.2, 0.9, 0.25, 1), useNativeDriver: native }).start();
    });
  }, [visible, shown, drag, native]);

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(shown, { toValue: 0, duration: 260, easing: Easing.bezier(0.4, 0, 0.9, 0.6), useNativeDriver: native }).start(() => onClose());
  };
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });

  // Pull down by the handle to close. The handlers read refs only during a gesture.
  // eslint-disable-next-line react-hooks/refs
  const [pull] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (g.dy > 110 || g.vy > 0.9) closeRef.current();
        else Animated.spring(drag, { toValue: 0, useNativeDriver: false, bounciness: 6 }).start();
      },
      onPanResponderTerminate: () => Animated.spring(drag, { toValue: 0, useNativeDriver: false }).start(),
    }),
  );

  // Five whole weeks, Monday to Sunday, ending with this week.
  const now = new Date();
  const todayKey = dayKey(now);
  const set = new Set(activityDays);
  const firstKey = activityDays.reduce((m, d) => (!m || d < m ? d : m), '');
  const end = addDays(now, 6 - ((now.getDay() + 6) % 7));
  const start = addDays(end, -34);
  const days = Array.from({ length: 35 }, (_, i) => describe(addDays(start, i), set, todayKey, firstKey));
  const counted = days.filter((d) => d.state === 'stitched' || d.state === 'missed');
  const stitched = counted.filter((d) => d.state === 'stitched').length;
  let best = 0;
  let run = 0;
  for (const d of counted) {
    run = d.state === 'stitched' ? run + 1 : 0;
    best = Math.max(best, run);
  }
  const range = `${MONTHS[start.getMonth()]} ${start.getDate()} – ${MONTHS[end.getMonth()]} ${end.getDate()}`;

  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent onRequestClose={close}>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Animated.View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.55)', opacity: shown }}>
          <Pressable accessibilityLabel="Close streak" onPress={close} style={{ flex: 1 }} />
        </Animated.View>
        <Animated.View
          onLayout={(e) => setSheetH(e.nativeEvent.layout.height + 40)}
          style={{ transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [sheetH, 0] }) }] }}
        >
          <Animated.View
            style={{
              width: '100%',
              maxWidth: MAX_WIDTH,
              alignSelf: 'center',
              backgroundColor: colors.surface,
              borderTopLeftRadius: 32,
              borderTopRightRadius: 32,
              paddingHorizontal: 24,
              paddingTop: 12,
              paddingBottom: insets.bottom + 24,
              gap: 18,
              transform: [{ translateY: drag }],
            }}
          >
            <View {...pull.panHandlers} accessibilityLabel="Drag down to close" style={{ alignItems: 'center', paddingVertical: 10, marginVertical: -10 }}>
              <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border }} />
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <T v="title" accessibilityRole="header">
                  Your streak
                </T>
                <T c="muted">{range}</T>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <T style={{ fontFamily: fonts.black, fontSize: 32, lineHeight: 34 }} color="#FF5A36">
                  {streak}
                </T>
                <T v="caption" c="muted">
                  day streak
                </T>
              </View>
            </View>

            <T c="muted">
              {stitched === 0
                ? 'Nothing stitched yet. Read today’s spark to start your streak.'
                : `${dayWord(stitched)} stitched. Your longest run here was ${dayWord(best)}.`}
            </T>

            <View style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((l, i) => (
                  <T key={i} v="caption" c="muted" center style={{ width: 38 }}>
                    {l}
                  </T>
                ))}
              </View>
              {[0, 1, 2, 3, 4].map((w) => (
                <View key={w} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  {days.slice(w * 7, w * 7 + 7).map((d) => (
                    <View
                      key={d.key}
                      accessibilityLabel={`${MONTHS[d.date.getMonth()]} ${d.date.getDate()}: ${
                        d.state === 'stitched' ? (d.hot ? 'stitched, streak kept' : 'stitched') : d.state === 'missed' ? 'missed' : d.state === 'today' ? 'today, not yet' : d.state === 'before' ? 'before you started' : 'coming up'
                      }`}
                    >
                      <DayPatch day={d} size={38} onBand={false} label={String(d.date.getDate())} />
                    </View>
                  ))}
                </View>
              ))}
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
              <Legend icon="flame" hot text="Streak kept" />
              <Legend icon="x" text="Missed" />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={{ width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.primary }} />
                <T v="caption" c="muted">
                  Today
                </T>
              </View>
            </View>

            <Button label="Done" icon={null} onPress={close} />
          </Animated.View>
        </Animated.View>
      </View>
    </Modal>
  );
}

function Legend({ icon, text, hot }: { icon: IconName; text: string; hot?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View
        style={{
          width: 16,
          height: 16,
          borderRadius: 8,
          backgroundColor: hot ? '#FF5A36' : colors.text,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name={icon} size={10} color={hot ? '#FFFFFF' : colors.bg} fill={hot ? '#FFFFFF' : 'none'} />
      </View>
      <T v="caption" c="muted">
        {text}
      </T>
    </View>
  );
}
