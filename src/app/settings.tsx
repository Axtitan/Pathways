import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Children, Fragment, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, LayoutAnimation, Platform, Pressable, ScrollView, Share, View } from 'react-native';
import { Field } from '../components/Field';
import { Icon, type IconName } from '../components/Icon';
import { Sheet } from '../components/Sheet';
import { ThemePicker } from '../components/ThemePicker';
import { Bubble, Button, Card, IconButton, Patch, Screen, T, Tappable, Toggle, tap } from '../components/ui';
import { focusMeta } from '../data/content';
import { timeLabel } from '../data/dates';
import { useStore } from '../data/store';
import type { AgeRange, FocusArea } from '../data/types';
import { firebaseEnabled, signOut } from '../lib/cloud';
import { goBack } from '../lib/nav';
import { syncDailyReminder } from '../lib/reminders';
import { useTheme } from '../theme/ThemeProvider';
import { alpha, fonts } from '../theme/tokens';

const native = Platform.OS !== 'web';
const VERSION = Constants.expoConfig?.version ?? '1.0.0';
const AGES: { key: AgeRange; label: string }[] = [
  { key: '13-15', label: '13–15' },
  { key: '16-18', label: '16–18' },
  { key: '19-24', label: '19–24' },
  { key: '25+', label: '25+' },
];
const REMINDER_TIMES: [number, number][] = [
  [7, 0],
  [8, 0],
  [12, 0],
  [16, 0],
  [19, 0],
  [21, 0],
];
/** A soft ease for rows that open or close (the reminder times). */
const EXPAND = { duration: 260, update: { type: 'easeInEaseOut' as const }, create: { type: 'easeInEaseOut' as const, property: 'opacity' as const }, delete: { type: 'easeInEaseOut' as const, property: 'opacity' as const } };

/** A tappable row. The highlight fades in on touch and out on release, like iOS. */
function Row({
  icon,
  color,
  label,
  sub,
  right,
  onPress,
  danger,
}: {
  icon: IconName;
  color: string;
  label: string;
  sub?: string;
  right?: ReactNode;
  onPress?: () => void;
  danger?: boolean;
}) {
  const { colors } = useTheme();
  const [lit] = useState(() => new Animated.Value(0));
  const fade = (to: number, ms: number) => Animated.timing(lit, { toValue: to, duration: ms, easing: Easing.out(Easing.quad), useNativeDriver: native }).start();
  return (
    <Pressable
      onPress={
        onPress
          ? () => {
              tap();
              onPress();
            }
          : undefined
      }
      onPressIn={onPress ? () => fade(1, 80) : undefined}
      onPressOut={onPress ? () => fade(0, 240) : undefined}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityHint={sub}
      style={{ borderRadius: 18 }}
    >
      <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 18, backgroundColor: colors.surface2, opacity: lit }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 12, paddingVertical: 11, minHeight: 60 }}>
        <Bubble icon={icon} color={color} size={36} />
        <View style={{ flex: 1, gap: 1 }}>
          <T v="bodyStrong" color={danger ? color : undefined}>
            {label}
          </T>
          {sub ? (
            <T v="caption" c="muted" numberOfLines={1}>
              {sub}
            </T>
          ) : null}
        </View>
        {right ?? (onPress ? <Icon name="chevronRight" size={18} color={colors.muted} /> : null)}
      </View>
    </Pressable>
  );
}

/** A titled group of rows on one card, with hairlines between rows. */
function Group({ title, children, pad }: { title?: string; children: ReactNode; pad?: boolean }) {
  const { colors } = useTheme();
  const rows = Children.toArray(children).filter(Boolean);
  return (
    <View style={{ gap: 10 }}>
      {title ? (
        <T v="overline" c="muted" style={{ paddingHorizontal: 6 }} accessibilityRole="header">
          {title}
        </T>
      ) : null}
      <Card style={{ padding: pad ? 16 : 6, gap: 0, borderRadius: 24 }}>
        {rows.map((r, i) => (
          <Fragment key={i}>
            {i > 0 ? <View style={{ height: 1, backgroundColor: colors.border, marginLeft: 62, marginRight: 12, opacity: 0.7 }} /> : null}
            {r}
          </Fragment>
        ))}
      </Card>
    </View>
  );
}

/** A selectable pill (age, focus, reminder time). */
function Choice({ label, icon, selected, onPress }: { label: string; icon?: string; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Tappable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        paddingVertical: 9,
        borderRadius: 99,
        borderWidth: 1.5,
        borderColor: selected ? colors.primary : colors.border,
        backgroundColor: selected ? colors.primary : 'transparent',
      }}
    >
      {icon ? <Icon name={icon} size={15} color={selected ? colors.onPrimary : colors.muted} /> : null}
      <T v="label" color={selected ? colors.onPrimary : colors.text} style={{ fontFamily: fonts.bold }}>
        {label}
      </T>
    </Tappable>
  );
}

export default function Settings() {
  const { colors, cat } = useTheme();
  const { state, level, setSettings, cloudUser } = useStore();
  const { settings, user } = state;
  const [sheet, setSheet] = useState<null | 'profile' | 'logout'>(null);

  const setReminders = async (on: boolean) => {
    const ok = await syncDailyReminder(on, settings.reminderHour, settings.reminderMinute);
    LayoutAnimation.configureNext(EXPAND);
    setSettings({ reminders: on && ok });
  };

  const tellAFriend = () =>
    Share.share({ message: 'I’m building small daily habits with Pathways: a spark a day, goals, and a streak to keep. Come grow with me!' }).catch(() => {});

  const name = [user?.firstName, user?.lastName].filter(Boolean).join(' ');

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton icon="chevronLeft" label="Back" onPress={() => goBack('/(tabs)/me')} />
        <T v="heading" accessibilityRole="header">
          Settings
        </T>
        <View style={{ width: 40 }} />
      </View>

      {/* Profile */}
      <Tappable onPress={() => setSheet('profile')} accessibilityLabel={`${name}. Edit profile`}>
        <Card style={{ padding: 16, borderRadius: 24, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Patch status="done" color={cat.sunshine} size={56} label={user?.firstName.slice(0, 1).toUpperCase()} />
          <View style={{ flex: 1, gap: 2 }}>
            <T v="heading" numberOfLines={1}>
              {name}
            </T>
            <T v="caption" c="muted" numberOfLines={1}>
              Level {level.level} · {level.name}
              {user ? ` · ${focusMeta[user.focus].label}` : ''}
            </T>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 99, backgroundColor: colors.surface2 }}>
            <Icon name="pencil" size={13} color={colors.text} />
            <T v="caption" style={{ fontFamily: fonts.bold }}>
              Edit
            </T>
          </View>
        </Card>
      </Tappable>

      <Group title="Account">
        <Row
          icon="cloud"
          color={cat.teal}
          label="Backup & sync"
          sub={cloudUser ? `On · ${cloudUser.email ?? 'signed in'}` : firebaseEnabled ? 'Off · only saved on this phone' : 'Saved on this phone'}
          onPress={() => router.push('/signin')}
          right={
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: cloudUser ? colors.primary : cat.sunshine }} />
              <Icon name="chevronRight" size={18} color={colors.muted} />
            </View>
          }
        />
        <Row icon="shield" color={cat.lavender} label="Privacy & my data" sub="What’s stored, export, delete" onPress={() => router.push('/privacy')} />
      </Group>

      <Group title="Reminders">
        <View>
          <Row
            icon="bell"
            color={cat.sky}
            label="Daily reminder"
            sub={settings.reminders ? `Every day at ${timeLabel(settings.reminderHour, settings.reminderMinute)}` : 'Off'}
            right={<Toggle label="Daily reminder" value={settings.reminders} onChange={setReminders} />}
          />
          {settings.reminders ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ flexDirection: 'row', gap: 8, paddingLeft: 62, paddingRight: 12, paddingBottom: 12 }}
              accessibilityRole="radiogroup"
              accessibilityLabel="Reminder time"
            >
              {REMINDER_TIMES.map(([h, m]) => (
                <Choice
                  key={`${h}:${m}`}
                  label={timeLabel(h, m)}
                  selected={settings.reminderHour === h && settings.reminderMinute === m}
                  onPress={() => setSettings({ reminderHour: h, reminderMinute: m })}
                />
              ))}
            </ScrollView>
          ) : null}
        </View>
      </Group>

      <Group title="Appearance" pad>
        <ThemePicker />
      </Group>

      {native ? (
        <Group title="Feel">
          <Row
            icon="vibrate"
            color={cat.coral}
            label="Haptics"
            sub="Little taps when you press and win"
            right={
              <Toggle
                label="Haptics"
                value={settings.haptics}
                onChange={(v) => {
                  setSettings({ haptics: v });
                }}
              />
            }
          />
        </Group>
      ) : null}

      <Group title="Support">
        <Row icon="message" color={cat.pink} label="Send feedback" sub="Ideas, bugs, or love" onPress={() => router.push('/feedback')} />
        <Row icon="share" color={cat.sunshine} label="Tell a friend" sub="Grow together" onPress={tellAFriend} />
      </Group>

      <Group>
        <Row icon="logout" color={cat.coral} label="Log out" danger onPress={() => setSheet('logout')} right={null} />
      </Group>

      <T v="caption" c="muted" center>
        Pathways v{VERSION} · Made for growing minds
      </T>

      {sheet === 'profile' ? <ProfileSheet onClose={() => setSheet(null)} /> : null}
      {sheet === 'logout' ? <LogoutSheet onClose={() => setSheet(null)} /> : null}
    </Screen>
  );
}

function ProfileSheet({ onClose }: { onClose: () => void }) {
  const { state, updateUser } = useStore();
  const user = state.user;
  const [first, setFirst] = useState(user?.firstName ?? '');
  const [last, setLast] = useState(user?.lastName ?? '');
  const [age, setAge] = useState<AgeRange>(user?.ageRange ?? '16-18');
  const [focus, setFocus] = useState<FocusArea>(user?.focus ?? 'confidence');
  const canSave = first.trim().length > 0;

  return (
    <Sheet visible onClose={onClose} label="Close profile">
      {(close) => (
        <>
          <T v="title" accessibilityRole="header">
            Edit profile
          </T>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Field label="First name" value={first} onChangeText={setFirst} autoCapitalize="words" autoComplete="given-name" maxLength={30} returnKeyType="next" />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Last name" placeholder="Optional" value={last} onChangeText={setLast} autoCapitalize="words" autoComplete="family-name" maxLength={30} />
            </View>
          </View>
          <View style={{ gap: 8 }}>
            <T v="label" c="muted">
              Age
            </T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup">
              {AGES.map((a) => (
                <Choice key={a.key} label={a.label} selected={age === a.key} onPress={() => setAge(a.key)} />
              ))}
            </View>
          </View>
          <View style={{ gap: 8 }}>
            <T v="label" c="muted">
              Focus
            </T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup">
              {(Object.keys(focusMeta) as FocusArea[]).map((k) => (
                <Choice key={k} label={focusMeta[k].label} icon={focusMeta[k].icon} selected={focus === k} onPress={() => setFocus(k)} />
              ))}
            </View>
          </View>
          <Button
            label="Save"
            icon="check"
            disabled={!canSave}
            onPress={() => {
              updateUser({ firstName: first.trim(), lastName: last.trim() || undefined, ageRange: age, focus });
              tap('success');
              close();
            }}
          />
        </>
      )}
    </Sheet>
  );
}

function LogoutSheet({ onClose }: { onClose: () => void }) {
  const { colors, cat } = useTheme();
  const { resetAll, cloudUser } = useStore();
  const busy = useRef(false);

  const logOut = async () => {
    if (busy.current) return;
    busy.current = true;
    await signOut().catch(() => {});
    await resetAll();
    if (router.canDismiss()) router.dismissAll();
    router.replace('/welcome');
  };

  return (
    <Sheet visible onClose={onClose} label="Cancel log out">
      {(close) => (
        <>
          <View style={{ alignItems: 'center', gap: 12, paddingTop: 4 }}>
            <Bubble icon="logout" color={cat.coral} size={56} round />
            <T v="title" center accessibilityRole="header">
              Log out?
            </T>
            <T c="muted" center>
              {cloudUser
                ? `Your progress is backed up to ${cloudUser.email ?? 'your account'}. Log back in any time to pick up right where you left off.`
                : 'Your goals, journal and streak are only saved on this phone. Logging out without a backup erases them for good.'}
            </T>
          </View>
          <View style={{ gap: 10 }}>
            {cloudUser ? null : <Button label="Back up first" icon="cloud" onPress={() => close(() => router.push('/signin'))} />}
            <Tappable
              onPress={() => close(logOut)}
              accessibilityLabel={cloudUser ? 'Log out' : 'Log out and erase'}
              style={{
                height: 54,
                borderRadius: 99,
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: 'row',
                gap: 8,
                backgroundColor: cloudUser ? cat.coral : alpha(cat.coral, 0.14),
              }}
            >
              <Icon name="logout" size={18} color={cloudUser ? '#FFFFFF' : cat.coral} />
              <T v="bodyStrong" color={cloudUser ? '#FFFFFF' : cat.coral}>
                {cloudUser ? 'Log out' : 'Log out and erase'}
              </T>
            </Tappable>
            <Pressable onPress={() => close()} accessibilityRole="button" style={{ height: 46, alignItems: 'center', justifyContent: 'center' }}>
              <T v="bodyStrong" color={colors.muted}>
                Cancel
              </T>
            </Pressable>
          </View>
        </>
      )}
    </Sheet>
  );
}
