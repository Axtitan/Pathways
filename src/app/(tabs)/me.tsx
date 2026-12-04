import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Icon, type IconName } from '../../components/Icon';
import { Bubble, Card, Chip, Screen, Segmented, SectionHeader, T, Toggle, tap } from '../../components/ui';
import { badgeCatalog, confidenceBuilder } from '../../data/content';
import { timeLabel } from '../../data/dates';
import { useStore } from '../../data/store';
import { syncDailyReminder } from '../../lib/reminders';
import { firebaseEnabled } from '../../lib/cloud';
import { useTheme } from '../../theme/ThemeProvider';
import { alpha, themeLabels, themes, type ModePreference, type ThemeName } from '../../theme/tokens';

const reminderTimes = [
  [7, 0],
  [8, 0],
  [16, 0],
  [19, 0],
  [21, 0],
] as const;

function Row({ icon, color, label, sub, right, onPress }: { icon: IconName; color: string; label: string; sub?: string; right?: React.ReactNode; onPress?: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12 }}>
      <Bubble icon={icon} color={color} size={38} />
      <View style={{ flex: 1, gap: 1 }}>
        <T v="bodyStrong">{label}</T>
        {sub ? (
          <T v="caption" c="muted">
            {sub}
          </T>
        ) : null}
      </View>
      {right ?? (onPress ? <Icon name="chevronRight" size={18} color={colors.muted} /> : null)}
    </Pressable>
  );
}

export default function Me() {
  const { colors, cat, mode } = useTheme();
  const { state, streak, level, setSettings, cloudUser } = useStore();
  const { settings, user } = state;
  const pw = state.pathways.find((p) => p.id === confidenceBuilder.id);
  const goalsDone = state.goals.filter((g) => g.completedAt).length;

  const cycleReminder = () => {
    const i = reminderTimes.findIndex(([h, m]) => h === settings.reminderHour && m === settings.reminderMinute);
    const [h, m] = reminderTimes[(i + 1) % reminderTimes.length];
    setSettings({ reminderHour: h, reminderMinute: m });
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: alpha(colors.primary, 0.18), borderWidth: 2.5, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
          <T v="title" c="primary">
            {user?.firstName.slice(0, 1).toUpperCase()}
          </T>
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <T v="title" accessibilityRole="header">
            {user?.firstName}
          </T>
          <Chip label={`Lv ${level.level} · ${level.name}`} color={cat.sunshine} icon="award" />
          <T v="caption" c="muted">
            Age {user?.ageRange.replace('-', '–')} · {state.xp} XP
          </T>
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[
          { icon: 'flame' as const, c: cat.coral, n: String(streak), l: 'Day streak' },
          { icon: 'trophy' as const, c: cat.teal, n: String(goalsDone), l: 'Goals done' },
          { icon: 'route' as const, c: cat.lavender, n: `${pw?.completedSteps.length ?? 0}/${confidenceBuilder.steps.length}`, l: 'Path steps' },
        ].map((s) => (
          <Card key={s.l} style={{ flex: 1, padding: 14, gap: 8, borderRadius: 20 }}>
            <Icon name={s.icon} size={20} color={s.c} />
            <T v="title">{s.n}</T>
            <T v="caption" c="muted">
              {s.l}
            </T>
          </Card>
        ))}
      </View>

      <SectionHeader title="Badges" action={`${state.badges.length} of ${badgeCatalog.length}`} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 16 }}>
        {badgeCatalog.map((b) => {
          const earned = state.badges.includes(b.id);
          const c = cat[b.color];
          return (
            <View key={b.id} style={{ width: '25%', alignItems: 'center', gap: 8 }} accessibilityLabel={`${b.title}: ${earned ? 'earned' : b.hint}`}>
              <View style={{ padding: 4, borderRadius: 99, borderWidth: 2, borderColor: earned ? alpha(c, 0.6) : colors.border, borderStyle: earned ? 'solid' : 'dashed' }}>
                <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: earned ? alpha(c, 0.2) : alpha(colors.muted, 0.08), alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={earned ? b.icon : 'lock'} size={26} color={earned ? c : colors.muted} />
                </View>
              </View>
              <T v="caption" c={earned ? 'text' : 'muted'} center numberOfLines={2}>
                {b.title}
              </T>
            </View>
          );
        })}
      </View>

      <Card style={{ padding: 18, gap: 16, borderRadius: 24 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icon name="palette" size={20} color={colors.primary} />
          <T v="bodyStrong">Make it yours</T>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }} accessibilityRole="radiogroup">
          {(Object.keys(themes) as ThemeName[]).map((t) => {
            const p = themes[t][mode];
            const sel = settings.theme === t;
            return (
              <Pressable
                key={t}
                accessibilityRole="radio"
                accessibilityLabel={`${themeLabels[t]} theme`}
                accessibilityState={{ selected: sel }}
                onPress={() => {
                  tap();
                  setSettings({ theme: t });
                }}
                style={{ flex: 1, alignItems: 'center', gap: 6 }}
              >
                <View style={{ alignSelf: 'stretch', height: 56, borderRadius: 16, backgroundColor: p.bg, borderWidth: sel ? 2.5 : 1, borderColor: sel ? colors.primary : p.border, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 6 }}>
                  <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: p.primary }} />
                  <View style={{ flex: 1, gap: 5 }}>
                    <View style={{ height: 7, borderRadius: 4, backgroundColor: p.surface2 }} />
                    <View style={{ height: 6, width: '60%', borderRadius: 3, backgroundColor: p.border }} />
                  </View>
                </View>
                <T v="caption" color={sel ? colors.primary : colors.muted}>
                  {themeLabels[t]}
                </T>
              </Pressable>
            );
          })}
        </View>
        <Segmented<ModePreference>
          quiet
          options={[
            { key: 'dark', label: 'Dark', icon: 'moon' },
            { key: 'light', label: 'Light', icon: 'sun' },
            { key: 'auto', label: 'Auto', icon: 'refresh' },
          ]}
          value={settings.mode}
          onChange={(m) => setSettings({ mode: m })}
        />
      </Card>

      <Card style={{ padding: 6, gap: 0, borderRadius: 24 }}>
        <Row
          icon="bell"
          color={cat.sky}
          label="Daily reminder"
          sub={settings.reminders ? `Every day at ${timeLabel(settings.reminderHour, settings.reminderMinute)} · tap to change` : 'Off'}
          onPress={settings.reminders ? cycleReminder : undefined}
          right={
            <Toggle
              label="Daily reminder"
              value={settings.reminders}
              onChange={async (v) => {
                const ok = await syncDailyReminder(v, settings.reminderHour, settings.reminderMinute);
                setSettings({ reminders: v && ok });
              }}
            />
          }
        />
        <Row icon="message" color={cat.pink} label="Send feedback" sub="Ideas, bugs, or love" onPress={() => router.push('/feedback')} />
        <Row
          icon="cloud"
          color={cat.teal}
          label={cloudUser ? 'Synced account' : 'Back up my progress'}
          sub={cloudUser ? cloudUser.email ?? 'Signed in' : firebaseEnabled ? 'Create a free account' : 'Saved on this device'}
          onPress={() => router.push('/signin')}
        />
        <Row icon="lock" color={cat.lavender} label="Privacy & my data" onPress={() => router.push('/privacy')} />
      </Card>
      <T v="caption" c="muted" center>
        Pathways v1.0 · Made for growing minds
      </T>
    </Screen>
  );
}
