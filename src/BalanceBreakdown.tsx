import { themedStyles } from './theme';
import { StyleSheet, Text, View } from 'react-native';
import { ToolDialog } from './PlannerTools';
import { amount } from './presentation';
import type { SetAside } from './planning';

type Props = {
  balance: number;
  freeToSpend: number;
  fare: number;
  fareToday: number;
  otherReserved: number;
  setAsides: SetAside[];
  gcash: number;
  onClose: () => void;
};

export function BalanceBreakdown({ balance, freeToSpend, fare, fareToday, otherReserved, setAsides, gcash, onClose }: Props) {
  const { styles } = useStyles();
  return (
    <ToolDialog title="Balance breakdown" onClose={onClose}>
      <View style={styles.section}>
        <AmountRow label="Allowance balance" cents={balance} />
        <View style={styles.deduction}>
          <AmountRow label="Pamasahe reserved" cents={fare ? -fare : 0} />
          {fare > 0 && (
            <View style={styles.details}>
              <AmountRow label="Today" cents={fareToday} detail />
              <AmountRow label="Later this week" cents={fare - fareToday} detail />
            </View>
          )}
        </View>
        {otherReserved > 0 && (
          <View style={styles.deduction}>
            <AmountRow label="Reserves and Ipon" cents={-otherReserved} />
            <View style={styles.details}>
              {setAsides.filter(({ cents }) => cents > 0).map(({ id, name, kind, cents }) => (
                <AmountRow key={id} label={`${name} · ${kind === 'goal' ? 'Ipon' : 'Reserve'}`} cents={cents} detail />
              ))}
            </View>
          </View>
        )}
      </View>

      <View style={styles.total}>
        <Text style={styles.totalLabel}>Free to spend</Text>
        <Text style={styles.totalAmount}>{amount(Math.max(0, freeToSpend))}</Text>
        {freeToSpend < 0 && (
          <Text style={styles.shortfall}>
            {amount(-freeToSpend)} {fare + otherReserved > 0 ? 'short after set-asides' : 'over your allowance'}
          </Text>
        )}
      </View>

      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.label}>Where your balance sits</Text>
        <Text style={styles.note}>Cash and GCash add up to your allowance balance before set-asides.</Text>
        <AmountRow label="Cash" cents={balance - gcash} />
        <AmountRow label="GCash" cents={gcash} />
      </View>
    </ToolDialog>
  );
}

function AmountRow({ label, cents, detail = false }: { label: string; cents: number; detail?: boolean }) {
  const { styles } = useStyles();
  return (
    <View style={styles.row}>
      <Text style={[styles.label, detail && styles.note]}>{label}</Text>
      <Text style={[styles.value, detail && styles.note]}>{amount(cents)}</Text>
    </View>
  );
}

const useStyles = themedStyles((colors) => ({
  section: { paddingVertical: 5, gap: 9 },
  deduction: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line, paddingTop: 9, gap: 6 },
  details: { gap: 4, paddingLeft: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 },
  label: { flexShrink: 1, color: colors.text, fontSize: 15, fontWeight: '700' },
  value: { flexShrink: 0, color: colors.text, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  note: { color: colors.muted, fontSize: 13, fontWeight: '500' },
  total: { padding: 14, borderRadius: 15, backgroundColor: colors.tint, gap: 2 },
  totalLabel: { color: colors.accent, fontSize: 14, fontWeight: '700' },
  totalAmount: { color: colors.accent, fontSize: 30, fontWeight: '800', fontVariant: ['tabular-nums'] },
  shortfall: { color: colors.danger, fontSize: 13, fontWeight: '600' },
}));
