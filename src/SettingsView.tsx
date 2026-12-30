import { themedStyles } from './theme';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { PressFeedback } from './motion';
import { plannerTitles } from './PlannerTools';
import { PageHeading } from './TabiUI';
import { palettes, themePresets, type AppearanceMode } from './themeColors';

const appearances = [
  { mode: 'system', label: 'System', icon: 'phone-portrait-outline' },
  { mode: 'light', label: 'Light', icon: 'sunny-outline' },
  { mode: 'dark', label: 'Dark', icon: 'moon-outline' },
] as const satisfies readonly { mode: AppearanceMode; label: string; icon: string }[];

const settings = [
  { tool: 'categories', icon: 'pricetag-outline', detail: 'Add custom labels for expenses.' },
  { tool: 'backup', icon: 'folder-outline', detail: 'Save a copy of your records or load a backup file.' },
  { tool: 'tour', icon: 'compass-outline', detail: 'See how Today, Plan, and History work.' },
] as const;

export function SettingsView({ onTool, onTour, disabled }: {
  onTool: (tool: Exclude<typeof settings[number]['tool'], 'tour'>) => void;
  onTour: () => void;
  disabled: boolean;
}) {
  const { colors, styles, appearance, mode, palette, setAppearance, setPalette } = useStyles();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.page}>
      <PageHeading title="Settings" />
      <View style={styles.appearance}>
        <Text accessibilityRole="header" style={styles.heading}>Appearance</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel="Appearance mode" style={styles.choices}>
          {appearances.map(({ mode: choice, label, icon }) => {
            const active = appearance === choice;
            return (
              <PressFeedback key={choice} accessibilityRole="radio" accessibilityState={{ checked: active }}
                onPress={() => setAppearance(choice)} style={styles.choiceSlot}
                surface={[styles.modeChoice, active && styles.selected]}>
                <Ionicons name={icon} size={18} color={active ? colors.accent : colors.muted}
                  importantForAccessibility="no" />
                <Text style={styles.optionLabel}>{label}</Text>
              </PressFeedback>
            );
          })}
        </View>
        <Text style={styles.paletteHeading}>Palette</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel="Color palette" style={styles.choices}>
          {palettes.map((choice) => {
            const preset = themePresets[choice];
            const preview = preset[mode];
            const active = palette === choice;
            return (
              <PressFeedback key={choice} accessibilityRole="radio" accessibilityLabel={preset.label}
                accessibilityState={{ checked: active }} onPress={() => setPalette(choice)} style={styles.paletteSlot}
                surface={[styles.paletteChoice, active && styles.selected]}>
                <View style={[styles.preview, { backgroundColor: preview.background, borderColor: preview.outline }]}
                  importantForAccessibility="no-hide-descendants">
                  <View style={[styles.previewCard, { backgroundColor: preview.hero }]}>
                    <View style={[styles.previewLine, { backgroundColor: preview.onHero }]} />
                    <View style={[styles.previewButton, { backgroundColor: preview.heroAccent }]} />
                  </View>
                </View>
                <View style={styles.optionRow}>
                  <Text style={styles.optionLabel}>{preset.label}</Text>
                  {active && <Ionicons name="checkmark" color={colors.accent} size={16} importantForAccessibility="no" />}
                </View>
              </PressFeedback>
            );
          })}
        </View>
      </View>
      <View style={styles.group}>
        {settings.map(({ tool, icon, detail }, index) => {
          const label = tool === 'tour' ? 'Take a tour again' : plannerTitles[tool];
          return (
            <PressFeedback key={tool} accessibilityRole="button" accessibilityLabel={label}
              accessibilityHint={detail} disabled={tool !== 'tour' && disabled}
              onPress={tool === 'tour' ? onTour : () => onTool(tool)}
              surface={[styles.row, index > 0 && styles.divided]}>
              <View style={styles.icon}>
                <Ionicons name={icon} color={colors.accent} size={19} importantForAccessibility="no" />
              </View>
              <View style={styles.copy}>
                <Text style={styles.label}>{label}</Text>
                <Text style={styles.detail}>{detail}</Text>
              </View>
              <Ionicons name="chevron-forward" color={colors.muted} size={16} importantForAccessibility="no" />
            </PressFeedback>
          );
        })}
      </View>
    </ScrollView>
  );
}

const useStyles = themedStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  page: { width: '100%', maxWidth: 540, alignSelf: 'center', paddingHorizontal: 22, paddingTop: 21,
    paddingBottom: 26, gap: 16 },
  appearance: { gap: 9 },
  heading: { color: colors.text, fontSize: 20, fontWeight: '700' },
  paletteHeading: { color: colors.muted, fontSize: 14, fontWeight: '700', marginTop: 4 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  choiceSlot: { flexBasis: 72, flexGrow: 1, flexShrink: 1 },
  paletteSlot: { flexBasis: '30%', flexGrow: 1 },
  modeChoice: { minHeight: 48, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center',
    justifyContent: 'center', gap: 5, padding: 6, borderRadius: 13, borderWidth: 1,
    borderColor: colors.line, backgroundColor: colors.surface },
  paletteChoice: { backgroundColor: colors.surface, padding: 7, gap: 6, borderWidth: 1,
    borderColor: colors.line, borderRadius: 14 },
  selected: { backgroundColor: colors.tint, borderColor: colors.accent },
  preview: { height: 39, borderWidth: StyleSheet.hairlineWidth, borderRadius: 8, padding: 5 },
  previewCard: { flex: 1, borderRadius: 4, justifyContent: 'center', paddingHorizontal: 5, gap: 3 },
  previewLine: { height: 3, width: '60%', borderRadius: 3 },
  previewButton: { height: 5, width: '36%', borderRadius: 3 },
  optionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 3, minHeight: 21 },
  optionLabel: { color: colors.text, fontSize: 14, fontWeight: '700', flexShrink: 1 },
  group: { backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line, borderRadius: 17 },
  row: { minHeight: 64, paddingVertical: 12, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 11 },
  divided: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  icon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.tint },
  copy: { flex: 1, gap: 3 },
  label: { color: colors.accent, fontSize: 15, fontWeight: '700' },
  detail: { color: colors.muted, fontSize: 13, lineHeight: 18 },
}));
