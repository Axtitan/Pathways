import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Icon, type IconName } from '../../components/Icon';
import { Bubble, Card, Patch, Screen, Segmented, SectionHeader, T, Toggle, tap } from '../../components/ui';
import { badgeCatalog } from '../../data/content';
import { timeLabel } from '../../data/dates';
import { useStore } from '../../data/store';
import { syncDailyReminder } from '../../lib/reminders';
import { firebaseEnabled } from '../../lib/cloud';
import { useTheme } from '../../theme/ThemeProvider';
import { themeLabels, themes, type ModePreference, type ThemeName } from '../../theme/tokens';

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

  const cycleReminder = () => {
    const i = reminderTimes.findIndex(([h, m]) => h === settings.reminderHour && m === settings.reminderMinute);
    const [h, m] = reminderTimes[(i + 1) % reminderTimes.length];
    setSettings({ reminderHour: h, reminderMinute: m });
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <Patch status="done" color={cat.sunshine} size={64} label={user?.firstName.slice(0, 1).toUpperCase()} />
        <View style={{ flex: 1, gap: 4 }}>
          <T v="display" accessibilityRole="header">
            {user?.firstName}
          </T>
          <T v="caption" c="muted">
            Level {level.level} · {level.name} · {state.xp} XP · {streak}-day streak
          </T>
        </View>
      </View>

      <SectionHeader title="Patches" action={`${state.badges.length} of ${badgeCatalog.length} earned`} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 18 }}>
        {badgeCatalog.map((b) => {
          const earned = state.badges.includes(b.id);
          const c = cat[b.color];
          return (
            <View key={b.id} style={{ width: '25%', alignItems: 'center', gap: 6, paddingHorizontal: 4 }} accessibilityLabel={`${b.title}: ${earned ? 'earned' : b.hint}`}>
              <Patch
                status={earned ? 'earned' : 'todo'}
                color={c}
                rimColor={colors.text}
                size={56}
                icon={earned ? b.icon : 'lock'}
              />
              <T v="caption" c={earned ? 'text' : 'muted'} center numberOfLines={2}>
                {b.title}
              </T>
              {!earned ? (
                <T v="caption" c="muted" center numberOfLines={2} style={{ fontSize: 10, lineHeight: 13 }}>
                  {b.hint}
                </T>
              ) : null}
            </View>
          );
        })}
      </View>

      <SectionHeader title="Make it yours" />
      <Card style={{ padding: 16, gap: 14, borderRadius: 24 }}>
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
                <View
                  style={{
                    alignSelf: 'stretch',
                    height: 62,
                    borderRadius: 16,
                    backgroundColor: p.bg,
                    borderWidth: sel ? 2 : 1,
                    borderColor: sel ? colors.text : p.border,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <View
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 15,
                      backgroundColor: p.primary,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderWidth: sel ? 2 : 0,
                      borderColor: p.text,
                    }}
                  >
                    {sel ? <Icon name="check" size={14} color={p.onPrimary} strokeWidth={3} /> : null}
                  </View>
                </View>
                <T v="caption" color={sel ? colors.text : colors.muted}>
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

      <SectionHeader title="Settings" />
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
