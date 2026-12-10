import { ActivityIndicator, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';
import { Icon } from './Icon';
import { T, Tappable } from './ui';

/** Google's four-colour "G", drawn as Google publishes it. */
export function GoogleG({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
  );
}

/**
 * "Continue with Google", following Google's button guidance: neutral fill
 * (white in light mode, near-black in dark), a thin outline, the G on the left.
 */
export function GoogleButton({ onPress, busy, label = 'Continue with Google' }: { onPress: () => void; busy?: boolean; label?: string }) {
  const { mode } = useTheme();
  const dark = mode === 'dark';
  return (
    <Tappable
      onPress={busy ? undefined : onPress}
      accessibilityLabel={label}
      accessibilityState={{ busy: !!busy }}
      style={{
        height: 56,
        borderRadius: 60,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        paddingHorizontal: 24,
        backgroundColor: dark ? '#131314' : '#FFFFFF',
        borderWidth: 1,
        borderColor: dark ? '#8E918F' : '#747775',
      }}
    >
      {busy ? <ActivityIndicator color={dark ? '#E3E3E3' : '#1F1F1F'} /> : <GoogleG />}
      <T v="bodyStrong" color={dark ? '#E3E3E3' : '#1F1F1F'} style={{ fontSize: 16 }}>
        {label}
      </T>
    </Tappable>
  );
}

/** Email sign-up/in, matched in shape to the Google button. */
export function EmailButton({ onPress, label = 'Continue with email' }: { onPress: () => void; label?: string }) {
  const { colors } = useTheme();
  return (
    <Tappable
      onPress={onPress}
      accessibilityLabel={label}
      style={{
        height: 56,
        borderRadius: 60,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        paddingHorizontal: 24,
        backgroundColor: colors.surface,
        borderWidth: 1.5,
        borderColor: colors.border,
      }}
    >
      <Icon name="mail" size={20} color={colors.text} />
      <T v="bodyStrong" style={{ fontSize: 16 }}>
        {label}
      </T>
    </Tappable>
  );
}

/** A quiet "or" between sign-in options. */
export function OrDivider() {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
      <T v="caption" c="muted">
        or
      </T>
      <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
    </View>
  );
}
