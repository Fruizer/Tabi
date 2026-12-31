import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { IponProgressBar } from './IponCard';
import { displayedIponGoal, iponProgress, type SetAside } from './planning';
import { amount } from './presentation';
import { themedStyles } from './theme';

export function IponGoals({ goals, featuredId, disabled, onEdit, onFeature }: {
  goals: SetAside[];
  featuredId: number | null;
  disabled: boolean;
  onEdit: (id: number) => void;
  onFeature: (id: number | null) => void;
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
    const action = pinned ? 'Use automatic selection' : shown ? 'Pin to Today' : 'Show on Today';

    return (
      <View key={goal.id} style={[styles.goal, shown && styles.shown]}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${goal.name}`} disabled={disabled}
          onPress={() => onEdit(goal.id)} style={({ pressed }) => [styles.goalInfo, pressed && styles.pressed]}>
          <View style={styles.goalHeading}>
            <Text style={styles.name}>{goal.name}</Text>
            <Ionicons name="chevron-forward" size={15} color={colors.muted} importantForAccessibility="no" />
          </View>
          <Text style={styles.amount}>{amount(goal.cents)} of {amount(target)}</Text>
        </Pressable>
        <IponProgressBar progress={progress} />
        <View style={styles.goalFooter}>
          <Text style={styles.detail}>{shown ? `On Today · ${status}` : status}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={pinned ? `Show ${goal.name} using automatic selection` : `${action} · ${goal.name}`}
            disabled={disabled} onPress={() => onFeature(pinned ? null : goal.id)}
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
            onPress={() => setShowCompleted(!showCompleted)} style={styles.completed}>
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
  list: { gap: 9 },
  total: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline',
    gap: 6, paddingHorizontal: 13, paddingVertical: 10, borderRadius: 14, backgroundColor: colors.hero },
  totalLabel: { color: colors.heroMuted, fontSize: 14, fontWeight: '600' },
  totalAmount: { color: colors.onHero, fontSize: 26, fontWeight: '800', fontVariant: ['tabular-nums'] },
  goal: { gap: 5, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line,
    backgroundColor: colors.background, paddingHorizontal: 12, paddingTop: 5, paddingBottom: 2 },
  shown: { backgroundColor: colors.tint, borderColor: colors.outline },
  goalInfo: { justifyContent: 'center', minHeight: 48, paddingVertical: 4, gap: 2 },
  goalHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { color: colors.text, fontSize: 16, fontWeight: '700', flexShrink: 1 },
  amount: { color: colors.accent, fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
  goalFooter: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 8 },
  detail: { color: colors.muted, fontSize: 13, fontWeight: '500', flexShrink: 1 },
  feature: { minHeight: 44, justifyContent: 'center' },
  featureLabel: { color: colors.accent, fontSize: 13, fontWeight: '700' },
  heading: { color: colors.text, fontSize: 15, fontWeight: '700' },
  completed: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  pressed: { opacity: 0.7 },
}));
