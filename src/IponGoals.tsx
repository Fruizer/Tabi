import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { IponProgressBar } from './IponCard';
import { displayedIponGoal, iponProgress, type SetAside } from './planning';
import { amount } from './presentation';
import { themedStyles } from './theme';

export function IponGoals({ goals, featuredId, disabled, onEdit, onAdd }: {
  goals: SetAside[];
  featuredId: number | null;
  disabled: boolean;
  onEdit: (id: number) => void;
  onAdd: (id: number) => void;
}) {
  const { colors, styles } = useStyles();
  const [showCompleted, setShowCompleted] = useState(false);
  const displayed = displayedIponGoal(goals, featuredId);
  if (!displayed) return null;

  const total = goals.reduce((sum, goal) => sum + goal.cents, 0);
  const others = goals.filter(({ id }) => id !== displayed.id);
  const active = others.filter((goal) => iponProgress(goal).remaining > 0);
  const completed = others.filter((goal) => iponProgress(goal).remaining === 0);

  function editButton(goal: SetAside) {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${goal.name}`} disabled={disabled}
        unstable_pressDelay={65} onPress={() => onEdit(goal.id)}
        style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
        <Ionicons name="pencil-outline" size={17} color={colors.accent} importantForAccessibility="no" />
      </Pressable>
    );
  }

  function renderGroup(items: SetAside[]) {
    return (
      <View style={styles.group}>
        {items.map((goal, index) => {
          const { target, remaining, progress } = iponProgress(goal);
          return (
            <View key={goal.id} style={[styles.row, index > 0 && styles.divider]}>
              <View style={styles.rowCopy}>
                <Text style={styles.rowName}>{goal.name}</Text>
                <Text style={styles.detail}>{amount(goal.cents)} of {amount(target)}</Text>
                {remaining > 0 && <IponProgressBar progress={progress} />}
              </View>
              {editButton(goal)}
              <Pressable accessibilityRole="button" accessibilityLabel={`Add to Ipon · ${goal.name}`}
                unstable_pressDelay={65} disabled={disabled} onPress={() => onAdd(goal.id)}
                style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
                <View style={styles.addIcon}>
                  <Ionicons name="add" size={18} color={colors.accent} importantForAccessibility="no" />
                </View>
              </Pressable>
            </View>
          );
        })}
      </View>
    );
  }

  const { target, remaining, progress } = iponProgress(displayed);
  return (
    <View style={styles.list}>
      <View style={styles.total}>
        <Text style={styles.totalLabel}>Total Ipon</Text>
        <Text style={styles.totalAmount}>{amount(total)}</Text>
      </View>
      <View style={styles.featured}>
        <View style={styles.featuredHeader}>
          <View style={styles.rowCopy}>
            <Text style={styles.onToday}>On Today</Text>
            <Text style={styles.name}>{displayed.name}</Text>
          </View>
          {editButton(displayed)}
        </View>
        <Text style={styles.amount}>{amount(displayed.cents)} of {amount(target)}</Text>
        <IponProgressBar progress={progress} />
        <View style={styles.featuredFooter}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Add to Ipon · ${displayed.name}`}
            unstable_pressDelay={65} disabled={disabled} onPress={() => onAdd(displayed.id)}
            style={({ pressed }) => [styles.add, pressed && styles.pressed]}>
            <Ionicons name="add" size={17} color={colors.onPrimary} importantForAccessibility="no" />
            <Text style={styles.addLabel}>Add to Ipon</Text>
          </Pressable>
          <Text style={styles.detail}>{remaining === 0 ? 'Goal reached' : `${amount(remaining)} to go`}</Text>
        </View>
      </View>
      {active.length > 0 && (
        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.heading}>Other goals</Text>
          {renderGroup(active)}
        </View>
      )}
      {completed.length > 0 && (
        <>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: showCompleted }}
            unstable_pressDelay={65} onPress={() => setShowCompleted(!showCompleted)} style={styles.completed}>
            <Text style={styles.heading}>Completed ({completed.length})</Text>
            <Ionicons name={showCompleted ? 'chevron-up' : 'chevron-down'} size={16} color={colors.muted}
              importantForAccessibility="no" />
          </Pressable>
          {showCompleted && renderGroup(completed)}
        </>
      )}
    </View>
  );
}

const useStyles = themedStyles((colors) => ({
  list: { gap: 14 },
  section: { gap: 8 },
  total: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline',
    gap: 6, paddingHorizontal: 2 },
  totalLabel: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  totalAmount: { color: colors.text, fontSize: 23, fontWeight: '800', fontVariant: ['tabular-nums'] },
  featured: { gap: 8, borderRadius: 17, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outline,
    backgroundColor: colors.tint, padding: 14 },
  featuredHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { color: colors.text, fontSize: 19, fontWeight: '700' },
  amount: { color: colors.accent, fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
  iconButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  addIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.tint,
    alignItems: 'center', justifyContent: 'center' },
  featuredFooter: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between',
    columnGap: 12, rowGap: 4 },
  group: { borderRadius: 14, backgroundColor: colors.background, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  row: { flexDirection: 'row', alignItems: 'center', paddingStart: 12, paddingEnd: 3, paddingVertical: 9 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  rowCopy: { flex: 1, gap: 4 },
  rowName: { color: colors.text, fontSize: 15, fontWeight: '700' },
  detail: { color: colors.muted, fontSize: 13, fontWeight: '500', flexShrink: 1 },
  onToday: { color: colors.accent, fontSize: 13, fontWeight: '700' },
  add: { flexDirection: 'row', minHeight: 48, gap: 5, alignItems: 'center', flexShrink: 1,
    borderRadius: 10, backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 6 },
  addLabel: { color: colors.onPrimary, fontSize: 14, fontWeight: '700', flexShrink: 1 },
  heading: { color: colors.text, fontSize: 15, fontWeight: '700' },
  completed: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  pressed: { opacity: 0.7 },
}));
