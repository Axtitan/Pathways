import { useState } from 'react';
import { View } from 'react-native';
import { Card, Chip, IconButton, Patch, Screen, Segmented, T } from '../components/ui';
import { badgeCatalog } from '../data/content';
import { useStore } from '../data/store';
import { goBack } from '../lib/nav';
import { useTheme } from '../theme/ThemeProvider';
import { alpha } from '../theme/tokens';

type Filter = 'all' | 'earned' | 'locked';

export default function Patches() {
  const { colors, cat } = useTheme();
  const { state } = useStore();
  const [filter, setFilter] = useState<Filter>('all');

  const earnedSet = new Set(state.badges);
  const earnedCount = badgeCatalog.filter((b) => earnedSet.has(b.id)).length;
  const pct = badgeCatalog.length > 0 ? Math.round((earnedCount / badgeCatalog.length) * 100) : 0;

  const items = badgeCatalog
    .filter((b) => {
      if (filter === 'earned') return earnedSet.has(b.id);
      if (filter === 'locked') return !earnedSet.has(b.id);
      return true;
    })
    .sort((a, b) => Number(earnedSet.has(b.id)) - Number(earnedSet.has(a.id)));

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton icon="chevronLeft" label="Back" onPress={() => goBack('/(tabs)/me')} />
        <T v="heading" accessibilityRole="header">
          Patches
        </T>
        <View style={{ width: 40 }} />
      </View>

      <Card style={{ gap: 12, padding: 18 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T v="title">
            {earnedCount} of {badgeCatalog.length} earned
          </T>
          <Chip label={`${pct}%`} color={cat.sunshine} icon="award" />
        </View>
        <View
          style={{ height: 8, borderRadius: 99, backgroundColor: alpha(colors.border, 0.7), overflow: 'hidden' }}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: badgeCatalog.length, now: earnedCount }}
        >
          <View style={{ width: `${pct}%`, height: '100%', borderRadius: 99, backgroundColor: colors.primary }} />
        </View>
        <T v="label" c="muted">
          Every spark, streak, journal entry, and pathway step earns a new patch.
        </T>
      </Card>

      <Segmented
        options={[
          { key: 'all', label: `All (${badgeCatalog.length})` },
          { key: 'earned', label: `Earned (${earnedCount})` },
          { key: 'locked', label: `Locked (${badgeCatalog.length - earnedCount})` },
        ]}
        value={filter}
        onChange={setFilter}
      />

      {items.length === 0 ? (
        <Card style={{ padding: 24, alignItems: 'center', gap: 6 }}>
          <T v="bodyStrong" center>
            {filter === 'earned' ? 'No patches earned yet' : 'You’ve earned every patch!'}
          </T>
          <T v="label" c="muted" center>
            {filter === 'earned'
              ? 'Open a Daily Spark, set a goal, or stitch a pathway step to earn your first one.'
              : 'Look at that collection — every single patch unlocked.'}
          </T>
        </Card>
      ) : (
        <View style={{ gap: 12 }}>
          {items.map((b) => {
            const earned = earnedSet.has(b.id);
            const c = cat[b.color];
            return (
              <Card
                key={b.id}
                borderColor={earned ? alpha(c, 0.45) : undefined}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16 }}
              >
                <Patch
                  status={earned ? 'earned' : 'todo'}
                  color={c}
                  rimColor={colors.text}
                  size={60}
                  icon={earned ? b.icon : 'lock'}
                />
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <T v="bodyStrong" c={earned ? 'text' : 'muted'} style={{ flex: 1 }}>
                      {b.title}
                    </T>
                    {earned ? <Chip label="Earned" color={c} icon="check" /> : null}
                  </View>
                  <T v="label" c="muted">
                    {b.hint}
                  </T>
                </View>
              </Card>
            );
          })}
        </View>
      )}
    </Screen>
  );
}
