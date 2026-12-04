import { useState } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { fonts } from '../theme/tokens';
import { T } from './ui';

export function Field({ label, multiline, style, ...rest }: TextInputProps & { label?: string }) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 8 }}>
      {label ? (
        <T v="label" c="muted">
          {label}
        </T>
      ) : null}
      <TextInput
        placeholderTextColor={colors.muted}
        selectionColor={colors.primary}
        accessibilityLabel={label}
        multiline={multiline}
        {...rest}
        onFocus={(e) => {
          setFocused(true);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          rest.onBlur?.(e);
        }}
        style={[
          {
            fontFamily: multiline ? fonts.regular : fonts.bold,
            fontSize: 15,
            lineHeight: 22,
            color: colors.text,
            backgroundColor: colors.surface,
            borderWidth: 1.5,
            borderColor: focused ? colors.primary : colors.border,
            borderRadius: 16,
            paddingHorizontal: 16,
            paddingVertical: 14,
            minHeight: multiline ? 140 : undefined,
            textAlignVertical: multiline ? 'top' : 'center',
            outlineStyle: 'none',
          } as object,
          style,
        ]}
      />
    </View>
  );
}
