import { Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { PressFeedback } from './motion';
import { displayedIponGoal, iponProgress, type SetAside } from './planning';
import { amount } from './presentation';
import { themedStyles } from './theme';

export function IponCard({ setAsides, featuredIponId = null, disabled, onPress, hero = false }: {
  setAsides: SetAside[];
  featuredIponId?: number | null;
  disabled: boolean;
  onPress: () => void;
  hero?: boolean;
}) {
  const { colors, styles } = useStyles();
  const goals = setAsides.filter(({ kind }) => kind === 'goal');
  const saved = goals.reduce((total, goal) => total + goal.cents, 0);
  const goal = displayedIponGoal(goals, featuredIponId);
  const { target, remaining, progress } = goal ? iponProgress(goal) : { target: 0, remaining: 0, progress: 0 };
  const goalAmount = goal && target > 0 ? `${amount(goal.cents)} of ${amount(target)}` : '';
  const goalStatus = target > 0 ? remaining === 0 ? 'Goal reached' : `${amount(remaining)} to go` : '';
  const subtitle = goal
    ? target > 0 ? `${goal.name} · ${remaining === 0 ? 'Goal reached' : `${Math.floor(progress * 100)}%`}` : goal.name
    : 'Set an Ipon goal';
  const track = target > 0 && <IponProgressBar progress={progress} />;
  const accessibilityLabel = ['Ipon', `${amount(saved)} saved`, goal?.name, goalAmount, goalStatus].filter(Boolean).join('. ');
  const accessibilityHint = goal ? 'Opens Ipon goals' : 'Opens a form for your first goal';

  if (hero) {
    return (
      <PressFeedback accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityHint={accessibilityHint}
        disabled={disabled} onPress={onPress} style={styles.heroSlot} surface={styles.hero}>
        <View style={styles.heroHeader}>
          <Ionicons name="leaf-outline" size={18} color={colors.accent} importantForAccessibility="no" />
          <Text style={styles.heroLabel}>Ipon</Text>
          <View style={styles.heroLink}>
            <Text style={styles.heroLinkLabel}>{goal ? 'Goals' : 'Set a goal'}</Text>
            <Ionicons name="chevron-forward" size={14} color={colors.accent} importantForAccessibility="no" />
          </View>
        </View>
        <View style={styles.heroTotal}>
          <Text numberOfLines={1} adjustsFontSizeToFit style={styles.heroAmount}>{amount(saved)}</Text>
          <Text style={styles.heroSaved}>saved</Text>
        </View>
        {goal && (
          <View style={styles.heroGoal}>
            <View style={styles.heroGoalRow}>
              <Text style={styles.heroGoalName} numberOfLines={1}>{goal.name}</Text>
              {goalAmount !== '' && <Text style={styles.heroGoalAmount}>{goalAmount}</Text>}
            </View>
            {track}
            {goalStatus !== '' && <Text style={styles.subtitle}>{goalStatus}</Text>}
          </View>
        )}
      </PressFeedback>
    );
  }

  return (
    <PressFeedback accessibilityRole="button" disabled={disabled} onPress={onPress}
      accessibilityLabel={accessibilityLabel} accessibilityHint={accessibilityHint} surface={styles.card}>
      <View style={styles.row}>
        <View style={styles.icon}>
          <Ionicons name="leaf-outline" size={18} color={colors.accent} importantForAccessibility="no" />
        </View>
        <View style={styles.copy}>
          <Text style={styles.label}>Ipon</Text>
          <Text numberOfLines={1} style={styles.subtitle}>{subtitle}</Text>
        </View>
        <View style={styles.total}>
          <Text adjustsFontSizeToFit numberOfLines={1} style={styles.amount}>{amount(saved)}</Text>
          <Text style={styles.saved}>saved</Text>
        </View>
        <Ionicons name="chevron-forward" size={15} color={colors.muted} importantForAccessibility="no" />
      </View>
      {track}
    </PressFeedback>
  );
}

export function IponProgressBar({ progress }: { progress: number }) {
  const { styles } = useStyles();
  return (
    <View importantForAccessibility="no-hide-descendants" style={styles.track}>
      <View style={[styles.fill, { width: `${progress * 100}%` }]} />
    </View>
  );
}

const useStyles = themedStyles((colors) => ({
  heroSlot: { flexGrow: 1 },
  hero: { flexGrow: 1, padding: 21, gap: 6, borderRadius: 24, backgroundColor: colors.tint,
    justifyContent: 'space-between' },
  heroHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  heroLabel: { flex: 1, color: colors.accent, fontSize: 15, fontWeight: '700' },
  heroLink: { flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 1 },
  heroLinkLabel: { color: colors.accent, fontSize: 13, fontWeight: '700', flexShrink: 1 },
  heroTotal: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 },
  heroAmount: { color: colors.text, fontSize: 48, letterSpacing: -1.8, fontWeight: '800',
    fontVariant: ['tabular-nums'], flexShrink: 1 },
  heroSaved: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  heroGoal: { gap: 4 },
  heroGoalRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  heroGoalName: { color: colors.accent, fontWeight: '700', fontSize: 13, flexShrink: 1 },
  heroGoalAmount: { color: colors.accent, fontWeight: '600', fontSize: 13, flexShrink: 1, fontVariant: ['tabular-nums'] },
  card: { paddingHorizontal: 12, paddingVertical: 10, gap: 7, minHeight: 60, borderRadius: 15,
    backgroundColor: colors.tint, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  icon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 10,
    backgroundColor: colors.surface },
  copy: { flex: 1, gap: 2 },
  label: { fontSize: 15, fontWeight: '700', color: colors.accent },
  subtitle: { color: colors.muted, fontSize: 12 },
  total: { flexShrink: 1, maxWidth: '44%', alignItems: 'flex-end' },
  amount: { fontSize: 21, fontWeight: '800', letterSpacing: -0.4,
    fontVariant: ['tabular-nums'], color: colors.text },
  saved: { fontSize: 11, color: colors.muted },
  track: { height: 5, borderRadius: 3, backgroundColor: colors.surface, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3, backgroundColor: colors.accent },
}));
