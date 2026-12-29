import { StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { PressFeedback } from './motion';
import { colors } from './presentation';

type Props = {
  title: string;
  description: string;
  details?: string;
  icon: 'trash-outline' | 'cloud-download-outline';
  cancelLabel: string;
  confirmLabel: string;
  busyLabel: string;
  busy: boolean;
  error?: string;
  onCancel: () => void;
  onConfirm: () => void;
};

export function ConfirmPanel({
  title, description, details, icon, cancelLabel, confirmLabel, busyLabel, busy, error, onCancel, onConfirm,
}: Props) {
  return (
    <View style={styles.panel}>
      <View style={styles.icon}>
        <Ionicons name={icon} size={23} color="#9B372B" importantForAccessibility="no" />
      </View>
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      {details && <Text style={styles.details}>{details}</Text>}
      <Text style={styles.description}>{description}</Text>
      {!!error && <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>}
      <View style={styles.actions}>
        <PressFeedback accessibilityRole="button" disabled={busy} onPress={onCancel}
          surface={[styles.button, styles.cancel]}>
          <Text style={styles.cancelLabel}>{cancelLabel}</Text>
        </PressFeedback>
        <PressFeedback accessibilityRole="button" disabled={busy} onPress={onConfirm}
          surface={[styles.button, styles.confirm]}>
          <Text style={styles.confirmLabel}>{busy ? busyLabel : confirmLabel}</Text>
        </PressFeedback>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 9 },
  icon: { width: 47, height: 47, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#F6E7E2', marginBottom: 3 },
  title: { color: colors.ink, fontSize: 23, fontWeight: '700' },
  details: { color: colors.ink, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  description: { color: colors.muted, fontSize: 15, lineHeight: 21 },
  error: { color: '#9B372B', fontSize: 14, fontWeight: '600' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8, marginTop: 9 },
  button: { borderRadius: 14, minHeight: 48, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 14,
    paddingVertical: 9 },
  cancel: { backgroundColor: '#E7EEE3' },
  confirm: { backgroundColor: '#9B372B' },
  cancelLabel: { color: colors.green, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  confirmLabel: { color: colors.white, fontSize: 15, fontWeight: '700', textAlign: 'center' },
});
