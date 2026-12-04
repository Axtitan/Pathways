// Design tokens — mirror the "Pathways Theme" variables in Figma
// (page "Pathways v2 — Redesign"). Variable `forest/dark/primary` ⇄ themes.forest.dark.primary.

export type ThemeName = 'forest' | 'ocean' | 'sunset' | 'lavender';
export type Mode = 'dark' | 'light';
export type ModePreference = Mode | 'auto';

export type Palette = {
  bg: string;
  surface: string;
  surface2: string;
  border: string;
  primary: string;
  onPrimary: string;
  text: string;
  muted: string;
};

export type CategoryColor = 'coral' | 'sunshine' | 'lavender' | 'teal' | 'sky' | 'pink' | 'green';

export const themes: Record<ThemeName, Record<Mode, Palette>> = {
  forest: {
    dark: { bg: '#0A1A10', surface: '#11261A', surface2: '#183223', border: '#234531', primary: '#22E06B', onPrimary: '#052611', text: '#EFFAF2', muted: '#93AF9C' },
    light: { bg: '#F2FAF4', surface: '#FFFFFF', surface2: '#E6F4EA', border: '#D3E8DA', primary: '#0B8A40', onPrimary: '#FFFFFF', text: '#0E1F14', muted: '#5B7363' },
  },
  ocean: {
    dark: { bg: '#08161C', surface: '#0E2229', surface2: '#142E37', border: '#1F3F4A', primary: '#2DD4BF', onPrimary: '#042B27', text: '#ECF8F9', muted: '#8EAEB4' },
    light: { bg: '#F0FAFA', surface: '#FFFFFF', surface2: '#E0F2F1', border: '#CBE5E3', primary: '#0F7F74', onPrimary: '#FFFFFF', text: '#0B1E22', muted: '#557277' },
  },
  sunset: {
    dark: { bg: '#1A0F0E', surface: '#261715', surface2: '#321F1C', border: '#45302B', primary: '#FF7A59', onPrimary: '#2B0D05', text: '#FFF3EF', muted: '#C09E96' },
    light: { bg: '#FFF6F2', surface: '#FFFFFF', surface2: '#FFE8DF', border: '#F6D5C8', primary: '#D4492B', onPrimary: '#FFFFFF', text: '#2A1410', muted: '#86625A' },
  },
  lavender: {
    dark: { bg: '#120F1F', surface: '#1B1730', surface2: '#241F3E', border: '#342D55', primary: '#A78BFA', onPrimary: '#1A0F3D', text: '#F4F1FF', muted: '#A49CC4' },
    light: { bg: '#F6F4FF', surface: '#FFFFFF', surface2: '#ECE7FF', border: '#DCD4FA', primary: '#6D4FD8', onPrimary: '#FFFFFF', text: '#1A1433', muted: '#6D6890' },
  },
};

export const categories: Record<Mode, Record<CategoryColor, string>> = {
  dark: { coral: '#FF8A6B', sunshine: '#FFD25E', lavender: '#B9A3FF', teal: '#4FE0CC', sky: '#7CB8FF', pink: '#FF8CC6', green: '#4BE38A' },
  light: { coral: '#C8442A', sunshine: '#A86E00', lavender: '#6A4ED0', teal: '#0E7A70', sky: '#1D63C9', pink: '#C02A79', green: '#12813F' },
};

export const themeLabels: Record<ThemeName, string> = {
  forest: 'Forest',
  ocean: 'Ocean',
  sunset: 'Sunset',
  lavender: 'Lavender',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 10, md: 16, lg: 24, pill: 999 } as const;

export const fonts = {
  regular: 'Nunito_400Regular',
  semibold: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
  extrabold: 'Nunito_800ExtraBold',
} as const;

// Text styles — same names as the "Pathways/*" text styles in Figma.
export const type = {
  display: { fontFamily: fonts.extrabold, fontSize: 32, lineHeight: 38, letterSpacing: -1 },
  title: { fontFamily: fonts.extrabold, fontSize: 24, lineHeight: 30, letterSpacing: -0.5 },
  heading: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 24 },
  quote: { fontFamily: fonts.extrabold, fontSize: 22, lineHeight: 30, letterSpacing: -0.3 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 16 },
  overline: { fontFamily: fonts.extrabold, fontSize: 11, lineHeight: 14, letterSpacing: 0.9, textTransform: 'uppercase' as const },
} as const;

export type TypeVariant = keyof typeof type;

/** Hex colour with alpha, e.g. alpha('#22E06B', 0.16). */
export function alpha(hex: string, a: number) {
  const h = hex.replace('#', '');
  const v = Math.round(Math.max(0, Math.min(1, a)) * 255)
    .toString(16)
    .padStart(2, '0');
  return `#${h}${v}`;
}
