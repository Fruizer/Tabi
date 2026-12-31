import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { IponProgressBar } from './IponCard';
import { displayedIponGoal, iponProgress, type SetAside } from './planning';
import { amount } from './presentation';
import { themedStyles } from './theme';

export function IponGoals({ goals, featuredId, disabled, onEdit, onFeature, onAdd }: {
  goals: SetAside[];
  featuredId: number | null;
  disabled: boolean;
  onEdit: (id: number) => void;
  onFeature: (id: number | null) => void;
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

  function renderGoal(goal: SetAside) {
    const { target, remaining, progress } = iponProgress(goal);
    const shown = goal.id === displayed.id;
    const pinned = goal.id === featuredId;
    const status = remaining === 0 ? 'Goal reached' : `${amount(remaining)} to go`;
    const action = pinned ? 'Unpin from Today' : shown ? 'Pin to Today' : 'Show on Today';

    return (
      <View key={goal.id} style={[styles.goal, shown && styles.shown]}>
        <View style={styles.goalHeading}>
          <View style={styles.goalInfo}>
            <Text style={styles.name}>{goal.name}</Text>
            <Text style={styles.amount}>{amount(goal.cents)} of {amount(target)}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${goal.name}`} disabled={disabled}
            unstable_pressDelay={65} onPress={() => onEdit(goal.id)}
            style={({ pressed }) => [styles.edit, pressed && styles.pressed]}>
            <Ionicons name="pencil-outline" size={18} color={colors.accent} importantForAccessibility="no" />
          </Pressable>
        </View>
        <IponProgressBar progress={progress} />
        <View style={styles.goalMeta}>
          <Text style={styles.detail}>{status}</Text>
          {shown && <Text style={styles.onToday}>On Today</Text>}
        </View>
        <View style={styles.goalFooter}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Add to Ipon · ${goal.name}`}
            unstable_pressDelay={65} disabled={disabled} onPress={() => onAdd(goal.id)}
            style={({ pressed }) => [styles.add, pressed && styles.pressed]}>
            <Ionicons name="add" size={17} color={colors.onPrimary} importantForAccessibility="no" />
            <Text style={styles.addLabel}>Add to Ipon</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`${action} · ${goal.name}`}
            unstable_pressDelay={65} disabled={disabled} onPress={() => onFeature(pinned ? null : goal.id)}
            style={({ pressed }) => [styles.feature, pressed && styles.pressed]}>
            <Text style={styles.featureLabel}>{action}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.list}>
      <View style={styles.total}>
        <Text style={styles.totalLabel}>Total Ipon</Text>
        <Text style={styles.totalAmount}>{amount(total)}</Text>
      </View>
      {renderGoal(displayed)}
      {active.length > 0 && (
        <View style={styles.list}>
          <Text accessibilityRole="header" style={styles.heading}>Other goals</Text>
          {active.map(renderGoal)}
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
          {showCompleted && completed.map(renderGoal)}
        </>
      )}
    </View>
  );
}

const useStyles = themedStyles((colors) => ({
  list: { gap: 14 },
  total: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline',
    gap: 8, paddingHorizontal: 16, paddingVertical: 14, borderRadius: 16, backgroundColor: colors.hero },
  totalLabel: { color: colors.heroMuted, fontSize: 14, fontWeight: '600' },
  totalAmount: { color: colors.onHero, fontSize: 26, fontWeight: '800', fontVariant: ['tabular-nums'] },
  goal: { gap: 10, borderRadius: 17, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line,
    backgroundColor: colors.background, padding: 14 },
  shown: { backgroundColor: colors.tint, borderColor: colors.outline },
  goalInfo: { flex: 1, justifyContent: 'center', gap: 4 },
  goalHeading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { color: colors.text, fontSize: 18, fontWeight: '700' },
  amount: { color: colors.accent, fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
  edit: { width: 48, height: 48, borderRadius: 12, backgroundColor: colors.surface,
    alignItems: 'center', justifyContent: 'center' },
  goalMeta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  goalFooter: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between',
    columnGap: 12, rowGap: 4 },
  detail: { color: colors.muted, fontSize: 13, fontWeight: '500', flexShrink: 1 },
  onToday: { color: colors.accent, fontSize: 13, fontWeight: '700' },
  add: { flexDirection: 'row', minHeight: 48, gap: 5, alignItems: 'center', flexShrink: 1,
    borderRadius: 10, backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 6 },
  addLabel: { color: colors.onPrimary, fontSize: 14, fontWeight: '700', flexShrink: 1 },
  feature: { minHeight: 48, justifyContent: 'center', flexShrink: 1, paddingVertical: 6 },
  featureLabel: { color: colors.accent, fontSize: 13, fontWeight: '700' },
  heading: { color: colors.text, fontSize: 15, fontWeight: '700' },
  completed: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  pressed: { opacity: 0.7 },
}));
