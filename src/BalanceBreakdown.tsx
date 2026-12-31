import { useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { ToolDialog } from './PlannerTools';
import type { SetAside } from './planning';
import { amount } from './presentation';
import { themedStyles } from './theme';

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
      <View style={styles.total}>
        <Text style={styles.totalLabel}>Free to spend</Text>
        <Text adjustsFontSizeToFit numberOfLines={1} style={styles.totalAmount}>{amount(Math.max(0, freeToSpend))}</Text>
        {freeToSpend < 0 && (
          <Text style={styles.shortfall}>
            {amount(-freeToSpend)} {fare + otherReserved > 0 ? 'short of your set-asides' : 'over your allowance'}
          </Text>
        )}
      </View>

      <View style={styles.section}>
        <BreakdownRow icon="wallet-outline" label="Allowance balance" cents={balance}>
          <AmountDetail label="Cash" cents={balance - gcash} />
          <AmountDetail label="GCash" cents={gcash} />
        </BreakdownRow>
        <BreakdownRow icon="bus-outline" label="Pamasahe reserved" cents={fare ? -fare : 0} divided>
          {fare > 0 && (
            <>
              <AmountDetail label="Today" cents={fareToday} />
              <AmountDetail label="Later this week" cents={fare - fareToday} />
            </>
          )}
        </BreakdownRow>
        <BreakdownRow icon="bookmark-outline" label="Reserves and Ipon" cents={otherReserved ? -otherReserved : 0} divided>
          {otherReserved > 0 && setAsides.filter(({ cents }) => cents > 0).map(({ id, name, kind, cents }) => (
            <AmountDetail key={id} label={`${name} · ${kind === 'goal' ? 'Ipon' : 'Reserve'}`} cents={cents} />
          ))}
        </BreakdownRow>
      </View>
    </ToolDialog>
  );
}

function BreakdownRow({ icon, label, cents, divided, children }: {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  cents: number;
  divided?: boolean;
  children?: ReactNode;
}) {
  const { colors, styles } = useStyles();
  const [expanded, setExpanded] = useState(false);
  const row = (
    <>
      <View style={styles.icon}>
        <Ionicons name={icon} size={17} color={colors.accent} importantForAccessibility="no" />
      </View>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{amount(cents)}</Text>
      {children ? <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={14}
        color={colors.muted} importantForAccessibility="no" /> : <View style={styles.chevronSpace} />}
    </>
  );
  return (
    <View style={divided && styles.divided}>
      {children ? (
        <Pressable accessibilityRole="button" accessibilityState={{ expanded }}
          accessibilityLabel={`${label}, ${amount(cents)}`} onPress={() => setExpanded(!expanded)}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
          {row}
        </Pressable>
      ) : <View style={styles.row}>{row}</View>}
      {expanded && children ? <View style={styles.details}>{children}</View> : null}
    </View>
  );
}

function AmountDetail({ label, cents }: { label: string; cents: number }) {
  const { styles } = useStyles();
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{amount(cents)}</Text>
    </View>
  );
}

const useStyles = themedStyles((colors) => ({
  total: { padding: 15, borderRadius: 16, backgroundColor: colors.tint, gap: 3 },
  totalLabel: { color: colors.accent, fontSize: 14, fontWeight: '700' },
  totalAmount: { color: colors.text, fontSize: 36, fontWeight: '800', fontVariant: ['tabular-nums'] },
  shortfall: { color: colors.danger, fontSize: 14, fontWeight: '600' },
  section: { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line, borderRadius: 14 },
  divided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingHorizontal: 9, paddingVertical: 8, gap: 7 },
  icon: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.tint },
  label: { flex: 1, color: colors.text, fontSize: 14, fontWeight: '600' },
  value: { flexShrink: 1, color: colors.text, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  chevronSpace: { width: 14 },
  details: { gap: 8, paddingLeft: 46, paddingRight: 30, paddingBottom: 13 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  detailLabel: { color: colors.muted, fontSize: 13, flexShrink: 1 },
  detailValue: { color: colors.muted, fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
  pressed: { opacity: 0.7 },
}));
