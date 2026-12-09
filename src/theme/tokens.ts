// Design tokens — Merit Patches theme variables.

export type ThemeName = "forest" | "ocean" | "sunset" | "lavender";
export type Mode = "dark" | "light";
export type ModePreference = Mode | "auto";

export type Palette = {
  bg: string;
  surface: string;
  surface2: string;
  border: string;
  primary: string;
  onPrimary: string;
  text: string;
  muted: string;
  inkBg: string;
  inkText: string;
  inkMuted: string;
};

export type CategoryColor =
  | "coral"
  | "sunshine"
  | "lavender"
  | "teal"
  | "sky"
  | "pink"
  | "green";

export const themes: Record<ThemeName, Record<Mode, Palette>> = {
  forest: {
    dark: {
      bg: "#081020",
      surface: "#131E33",
      surface2: "#1C2A45",
      border: "#2A3B5C",
      primary: "#26D97F",
      onPrimary: "#071410",
      text: "#F4F7FC",
      muted: "#8B9BB8",
      inkBg: "#F6F8FC",
      inkText: "#0D1829",
      inkMuted: "#5C6B85",
    },
    light: {
      bg: "#F3F6FA",
      surface: "#FFFFFF",
      surface2: "#E6ECF4",
      border: "#CFD9E6",
      primary: "#0E9F57",
      onPrimary: "#FFFFFF",
      text: "#0B1528",
      muted: "#5B6B82",
      inkBg: "#0E1A2F",
      inkText: "#F6F8FC",
      inkMuted: "#9FB0CC",
    },
  },
  ocean: {
    dark: {
      bg: "#0B1628",
      surface: "#14233C",
      surface2: "#1D3152",
      border: "#2C446E",
      primary: "#4BA3FF",
      onPrimary: "#061529",
      text: "#F2F6FC",
      muted: "#8CA3C7",
      inkBg: "#F6F8FC",
      inkText: "#0D1829",
      inkMuted: "#5C6B85",
    },
    light: {
      bg: "#F1F5FB",
      surface: "#FFFFFF",
      surface2: "#E3ECF7",
      border: "#CBD8EC",
      primary: "#1E6FD9",
      onPrimary: "#FFFFFF",
      text: "#0E1B30",
      muted: "#566C8F",
      inkBg: "#0E1B30",
      inkText: "#F6F8FC",
      inkMuted: "#9FB0CC",
    },
  },
  sunset: {
    dark: {
      bg: "#161311",
      surface: "#221D19",
      surface2: "#2F2822",
      border: "#463C34",
      primary: "#FF7A59",
      onPrimary: "#240C05",
      text: "#FAF6F2",
      muted: "#B0A095",
      inkBg: "#FAF7F2",
      inkText: "#1C1612",
      inkMuted: "#6E6056",
    },
    light: {
      bg: "#FAF6F0",
      surface: "#FFFFFF",
      surface2: "#F1EAE0",
      border: "#DFD4C5",
      primary: "#D4492B",
      onPrimary: "#FFFFFF",
      text: "#241B15",
      muted: "#7A6B60",
      inkBg: "#241B15",
      inkText: "#FAF6F0",
      inkMuted: "#B8A99E",
    },
  },
  lavender: {
    dark: {
      bg: "#120F21",
      surface: "#1C1733",
      surface2: "#262044",
      border: "#383061",
      primary: "#B197FC",
      onPrimary: "#170E36",
      text: "#F5F2FF",
      muted: "#A39AC4",
      inkBg: "#F7F5FF",
      inkText: "#16112B",
      inkMuted: "#635B85",
    },
    light: {
      bg: "#F6F4FF",
      surface: "#FFFFFF",
      surface2: "#ECE7FF",
      border: "#D8CFF8",
      primary: "#6D4FD8",
      onPrimary: "#FFFFFF",
      text: "#1A1433",
      muted: "#6A638E",
      inkBg: "#1A1433",
      inkText: "#F6F4FF",
      inkMuted: "#A8A0CC",
    },
  },
};

export const categories: Record<Mode, Record<CategoryColor, string>> = {
  dark: {
    coral: "#FF5A36",
    sunshine: "#FFC83D",
    lavender: "#A58BFF",
    teal: "#26D97F",
    sky: "#69ACFF",
    pink: "#FF7EB6",
    green: "#26D97F",
  },
  light: {
    coral: "#FF5A36",
    sunshine: "#FFC83D",
    lavender: "#A58BFF",
    teal: "#26D97F",
    sky: "#69ACFF",
    pink: "#FF7EB6",
    green: "#26D97F",
  },
};

export const themeLabels: Record<ThemeName, string> = {
  forest: "Scout",
  ocean: "Denim",
  sunset: "Canvas",
  lavender: "Lilac",
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 10, md: 16, lg: 24, pill: 999 } as const;

export const fonts = {
  regular: "Nunito_400Regular",
  semibold: "Nunito_600SemiBold",
  bold: "Nunito_700Bold",
  extrabold: "Nunito_800ExtraBold",
  black: "Nunito_900Black",
} as const;

// Text styles — chunky display face for headlines, crisp Nunito for body.
export const type = {
  display: {
    fontFamily: fonts.black,
    fontSize: 32,
    lineHeight: 37,
    letterSpacing: -1.1,
  },
  title: {
    fontFamily: fonts.black,
    fontSize: 25,
    lineHeight: 30,
    letterSpacing: -0.7,
  },
  heading: {
    fontFamily: fonts.black,
    fontSize: 21,
    lineHeight: 24,
    letterSpacing: -0.3,
  },
  quote: {
    fontFamily: fonts.black,
    fontSize: 21,
    lineHeight: 28,
    letterSpacing: -0.5,
  },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 16 },
  overline: {
    fontFamily: fonts.extrabold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.9,
    textTransform: "uppercase" as const,
  },
} as const;

export type TypeVariant = keyof typeof type;

/** Hex colour with alpha, e.g. alpha('#22E06B', 0.16). */
export function alpha(hex: string, a: number) {
  const h = hex.replace("#", "");
  const v = Math.round(Math.max(0, Math.min(1, a)) * 255)
    .toString(16)
    .padStart(2, "0");
  return `#${h}${v}`;
}
