import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { PressFeedback } from './motion';
import { plannerTitles } from './PlannerTools';
import { colors } from './presentation';
import { line, PageHeading, tint } from './TabiUI';

const settings = [
  { tool: 'categories', icon: 'pricetag-outline', detail: 'Add custom labels for expenses.' },
  { tool: 'backup', icon: 'folder-outline', detail: 'Save a copy of your records or load a backup file.' },
] as const;

export function SettingsView({ onTool, disabled }: {
  onTool: (tool: typeof settings[number]['tool']) => void;
  disabled: boolean;
}) {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.page}>
      <PageHeading title="Settings" />
      <View style={styles.group}>
        {settings.map(({ tool, icon, detail }, index) => (
          <PressFeedback key={tool} accessibilityRole="button" accessibilityLabel={plannerTitles[tool]}
            accessibilityHint={detail} disabled={disabled} onPress={() => onTool(tool)}
            surface={[styles.row, index > 0 && styles.divided]}>
            <View style={styles.icon}>
              <Ionicons name={icon} color={colors.green} size={19} importantForAccessibility="no" />
            </View>
            <View style={styles.copy}>
              <Text style={styles.label}>{plannerTitles[tool]}</Text>
              <Text style={styles.detail}>{detail}</Text>
            </View>
            <Ionicons name="chevron-forward" color={colors.muted} size={16} importantForAccessibility="no" />
          </PressFeedback>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  page: { width: '100%', maxWidth: 540, alignSelf: 'center', paddingHorizontal: 22, paddingTop: 21,
    paddingBottom: 26, gap: 16 },
  group: { backgroundColor: colors.white, borderWidth: StyleSheet.hairlineWidth, borderColor: line, borderRadius: 17 },
  row: { minHeight: 64, paddingVertical: 12, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 11 },
  divided: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: line },
  icon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: tint },
  copy: { flex: 1, gap: 3 },
  label: { color: colors.green, fontSize: 15, fontWeight: '700' },
  detail: { color: colors.muted, fontSize: 13, lineHeight: 18 },
});
