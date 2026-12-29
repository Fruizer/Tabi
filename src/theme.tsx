import { createContext, useContext, useEffect, useMemo, useRef, useState, type ComponentPropsWithRef, type ReactNode } from 'react';
import { Appearance, StyleSheet, TextInput, useColorScheme } from 'react-native';
import Storage from 'expo-sqlite/kv-store';
import {
  defaultTheme, parseThemePreference, themePresets, type AppearanceMode, type ColorMode, type Palette,
  type ThemeColors, type ThemePreference,
} from './themeColors';

const storageKey = 'tabi.theme.v1';

type Theme = ThemePreference & {
  mode: ColorMode;
  colors: ThemeColors;
  setPalette: (palette: Palette) => void;
  setAppearance: (appearance: AppearanceMode) => void;
};

const ThemeContext = createContext<Theme | null>(null);

function loadPreference() {
  try {
    return parseThemePreference(Storage.getItemSync(storageKey));
  } catch (error) {
    console.warn('Tabi could not read the saved theme.', error);
    return defaultTheme;
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreference] = useState(loadPreference);
  const system = useColorScheme();
  const pendingWrite = useRef(Promise.resolve());
  const mode = preference.appearance === 'system' ? system ?? 'light' : preference.appearance;
  const colors = themePresets[preference.palette][mode];

  useEffect(() => {
    Appearance.setColorScheme(preference.appearance === 'system' ? 'auto' : preference.appearance);
  }, [preference.appearance]);

  useEffect(() => {
    const value = JSON.stringify(preference);
    pendingWrite.current = pendingWrite.current.then(() => Storage.setItem(storageKey, value)).catch((error) => {
      console.warn('Tabi could not save the theme.', error);
    });
  }, [preference]);

  const theme = useMemo<Theme>(() => ({
    ...preference,
    colors,
    mode,
    setPalette: (palette) => setPreference((current) => current.palette === palette ? current : { ...current, palette }),
    setAppearance: (appearance) => setPreference((current) =>
      current.appearance === appearance ? current : { ...current, appearance }),
  }), [colors, mode, preference]);

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('Tabi screens need a ThemeProvider.');
  return theme;
}

export function themedStyles<const T extends Parameters<typeof StyleSheet.create>[0]>(create: (colors: ThemeColors) => T) {
  const cache = new WeakMap<ThemeColors, Readonly<T>>();
  return function useStyles() {
    const theme = useTheme();
    let styles = cache.get(theme.colors);
    if (!styles) {
      styles = StyleSheet.create(create(theme.colors));
      cache.set(theme.colors, styles);
    }
    return { ...theme, styles };
  };
}

export function ThemedTextInput(props: ComponentPropsWithRef<typeof TextInput>) {
  const { colors, mode } = useTheme();
  return <TextInput placeholderTextColor={colors.muted} keyboardAppearance={mode}
    selectionColor={`${colors.accent}45`} cursorColor={colors.accent} selectionHandleColor={colors.accent} {...props} />;
}
