import { router } from 'expo-router';
import { useState } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import { Icon } from '../../components/Icon';
import { ThemePicker } from '../../components/ThemePicker';
import { Card, Patch, Screen, SectionHeader, T, Tappable } from '../../components/ui';
import { badgeCatalog } from '../../data/content';
import { useStore } from '../../data/store';
import { useTheme } from '../../theme/ThemeProvider';

/** Gear in the top-right corner. It turns a quarter as Settings slides in. */
function SettingsButton() {
  const { colors } = useTheme();
  const [spin] = useState(() => new Animated.Value(0));
  return (
    <Tappable
      onPress={() => {
        spin.setValue(0);
        Animated.timing(spin, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }).start();
        router.push('/settings');
      }}
      accessibilityLabel="Settings"
      hitSlop={8}
      style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}
    >
      <Animated.View style={{ transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '90deg'] }) }] }}>
        <Icon name="settings" size={22} color={colors.text} />
      </Animated.View>
    </Tappable>
  );
}

export default function Me() {
  const { colors, cat } = useTheme();
  const { state, streak, level } = useStore();
  const { user } = state;

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <Patch status="done" color={cat.sunshine} size={64} label={user?.firstName.slice(0, 1).toUpperCase()} />
        <View style={{ flex: 1, gap: 4 }}>
          <T v="display" accessibilityRole="header">
            {user?.firstName}
          </T>
          <T v="caption" c="muted">
            Level {level.level} · {level.name}
            {'\n'}
            {state.xp} XP · {streak}-day streak
          </T>
        </View>
        <SettingsButton />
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
      <Card style={{ padding: 16, borderRadius: 24 }}>
        <ThemePicker />
      </Card>
    </Screen>
  );
}
