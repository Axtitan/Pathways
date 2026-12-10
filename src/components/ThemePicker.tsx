import { Pressable, View } from 'react-native';
import { useStore } from '../data/store';
import { useTheme } from '../theme/ThemeProvider';
import { themeLabels, themes, type ModePreference, type ThemeName } from '../theme/tokens';
import { Icon } from './Icon';
import { Segmented, T, tap } from './ui';

/** Theme swatches plus the Dark / Light / Auto switch. Used on Me and in Settings. */
export function ThemePicker() {
  const { colors, mode } = useTheme();
  const { state, setSettings } = useStore();
  const { settings } = state;
  return (
    <View style={{ gap: 14 }}>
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
    </View>
  );
}
