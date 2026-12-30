export type ThemeColors = {
  background: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  tint: string;
  line: string;
  outline: string;
  primary: string;
  onPrimary: string;
  selected: string;
  onSelected: string;
  hero: string;
  onHero: string;
  heroMuted: string;
  heroAccent: string;
  heroDecoration: string;
  heroDivider: string;
  danger: string;
  dangerTint: string;
  onDanger: string;
  scrim: string;
};

const light = {
  onHero: '#FFFEF8',
  heroDecoration: '#FFFFFF0D',
  heroDivider: '#FFFFFF40',
  onSelected: '#FFFEF8',
  danger: '#9B372B',
  dangerTint: '#F6E7E2',
  onDanger: '#FFFFFF',
  scrim: '#131812BC',
};

const dark = {
  onHero: '#FFFFFF',
  heroDecoration: '#FFFFFF14',
  heroDivider: '#FFFFFF48',
  danger: '#FFB7AD',
  dangerTint: '#402726',
  onDanger: '#3F1410',
  scrim: '#000000C7',
};

export const themePresets = {
  tabi: {
    label: 'Tabi',
    light: {
      ...light,
      background: '#F7F5ED', surface: '#FFFEF8', text: '#21342B', muted: '#546359',
      accent: '#254638', tint: '#E7EEE3', line: '#DCE4D9', outline: '#728677',
      primary: '#E7EFAD', onPrimary: '#21342B', selected: '#254638',
      hero: '#254638', heroMuted: '#DCE9DE', heroAccent: '#E7EFAD',
    },
    dark: {
      ...dark,
      background: '#121B16', surface: '#1D2821', text: '#F5FAF4', muted: '#B6C9BA',
      accent: '#B6E0BF', tint: '#2B4134', line: '#35483C', outline: '#7D9786',
      primary: '#DFECA6', onPrimary: '#26321A', selected: '#B6DCC0', onSelected: '#182B21',
      hero: '#253E32', heroMuted: '#D6E8DD', heroAccent: '#E3EFAF',
    },
  },
  ube: {
    label: 'Ube',
    light: {
      ...light,
      background: '#F6F2FA', surface: '#FFFBFF', text: '#342444', muted: '#63566E',
      accent: '#644384', tint: '#EEE3F7', line: '#E4D9ED', outline: '#897398',
      primary: '#E9D7FF', onPrimary: '#3B2554', selected: '#5A3B79',
      hero: '#4A3366', heroMuted: '#EBDFF4', heroAccent: '#EDD3FF',
    },
    dark: {
      ...dark,
      background: '#171222', surface: '#231B30', text: '#FBF2FF', muted: '#CBBBD7',
      accent: '#DFC5F9', tint: '#392D49', line: '#473855', outline: '#9B86AE',
      primary: '#DDBEF8', onPrimary: '#2C183D', selected: '#DDBEF8', onSelected: '#2C183D',
      hero: '#38294D', heroMuted: '#E9DBF4', heroAccent: '#F0D6FF',
    },
  },
  sand: {
    label: 'Sand',
    light: {
      ...light,
      background: '#FAF4EB', surface: '#FFFDF7', text: '#36291E', muted: '#665649',
      accent: '#77492B', tint: '#F4E6D4', line: '#EBDFD1', outline: '#947D6A',
      primary: '#F8DEB3', onPrimary: '#3C291A', selected: '#754626',
      hero: '#593621', heroMuted: '#F0E2D1', heroAccent: '#FFDDA9',
    },
    dark: {
      ...dark,
      background: '#1D1611', surface: '#2A211B', text: '#FFF4E6', muted: '#D2BEAE',
      accent: '#F3C59A', tint: '#433125', line: '#514035', outline: '#A48C7B',
      primary: '#F0D3A7', onPrimary: '#302014', selected: '#E9BD96', onSelected: '#302014',
      hero: '#473022', heroMuted: '#F2DECD', heroAccent: '#FFDDA9',
    },
  },
  ocean: {
    label: 'Ocean',
    light: {
      ...light,
      background: '#EFF6FC', surface: '#FAFDFF', text: '#183149', muted: '#4A6074',
      accent: '#245A8D', tint: '#DBEBF9', line: '#CCDFEE', outline: '#597A95',
      primary: '#C6E3FF', onPrimary: '#143857', selected: '#22527F',
      hero: '#163D62', heroMuted: '#DFECFA', heroAccent: '#B8DAFA',
    },
    dark: {
      ...dark,
      background: '#101B26', surface: '#192837', text: '#EFF7FF', muted: '#B7CADD',
      accent: '#ABD4FE', tint: '#263F55', line: '#385268', outline: '#7899B5',
      primary: '#B4D8FC', onPrimary: '#102B44', selected: '#A8CFF6', onSelected: '#112C45',
      hero: '#213F59', heroMuted: '#DCEBFA', heroAccent: '#BDE0FF',
    },
  },
  rose: {
    label: 'Rose',
    light: {
      ...light,
      background: '#FBF0F2', surface: '#FFF9FA', text: '#402630', muted: '#75535E',
      accent: '#863C58', tint: '#F4DFE7', line: '#EBD5DB', outline: '#9B6D7C',
      primary: '#F7CEDB', onPrimary: '#4B2231', selected: '#803550',
      hero: '#65344B', heroMuted: '#F6E0E8', heroAccent: '#FFD2E1',
    },
    dark: {
      ...dark,
      background: '#24161D', surface: '#302129', text: '#FFF4F8', muted: '#DFC5CF',
      accent: '#F4B8CB', tint: '#472C39', line: '#5C3D4B', outline: '#A68092',
      primary: '#F6BDCF', onPrimary: '#411E2D', selected: '#EAB0C4', onSelected: '#3F1F2D',
      hero: '#492F3D', heroMuted: '#F1DDE6', heroAccent: '#FFD0E0',
    },
  },
  slate: {
    label: 'Slate',
    light: {
      ...light,
      background: '#F1F3F5', surface: '#FCFDFE', text: '#252D37', muted: '#505E6C',
      accent: '#3F5063', tint: '#E0E6ED', line: '#D5DDE5', outline: '#647484',
      primary: '#D4E1EE', onPrimary: '#25394E', selected: '#3A4B5D',
      hero: '#303D4D', heroMuted: '#DFE7EF', heroAccent: '#D0DFEE',
    },
    dark: {
      ...dark,
      background: '#171A20', surface: '#222730', text: '#F5F7FA', muted: '#BEC9D6',
      accent: '#C1D3EA', tint: '#323E4E', line: '#404C5B', outline: '#8394AB',
      primary: '#C5D7ED', onPrimary: '#223043', selected: '#B8CDE6', onSelected: '#1C293A',
      hero: '#2C3848', heroMuted: '#DFE7F3', heroAccent: '#D0E2F7',
    },
  },
} as const satisfies Record<string, { label: string; light: ThemeColors; dark: ThemeColors }>;

export type Palette = keyof typeof themePresets;
export type ColorMode = 'light' | 'dark';
export type AppearanceMode = ColorMode | 'system';
export type ThemePreference = { palette: Palette; appearance: AppearanceMode };

export const defaultTheme: ThemePreference = { palette: 'tabi', appearance: 'light' };
export const palettes = Object.keys(themePresets) as Palette[];

export function parseThemePreference(value: string | null): ThemePreference {
  try {
    const stored = value === null ? null : JSON.parse(value);
    if (stored && palettes.includes(stored.palette)
      && (stored.appearance === 'light' || stored.appearance === 'dark' || stored.appearance === 'system')) {
      return { palette: stored.palette, appearance: stored.appearance };
    }
  } catch {
    // Use the default if an older install has an unreadable value.
  }
  return defaultTheme;
}
