import { themedStyles } from './theme';
import type { ComponentProps } from 'react';
import { I18nManager, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import type { Activity, Expense } from './ledger';
import { activityAmount, activityDate, activityLabel, amount } from './presentation';
import { pocketLabels, type Pocket } from './planning';

export type Tab = 'today' | 'plan' | 'history' | 'settings';
type Icon = ComponentProps<typeof Ionicons>['name'];

export function PageHeading({ title, subtitle }: { title: string; subtitle?: string }) {
  const { styles } = useStyles();
  return (
    <View style={styles.heading}>
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      {subtitle && <Text style={styles.secondary}>{subtitle}</Text>}
    </View>
  );
}

const tabs: { id: Tab; label: string; icon: Icon; selectedIcon: Icon }[] = [
  { id: 'today', label: 'Today', icon: 'home-outline', selectedIcon: 'home' },
  { id: 'plan', label: 'Plan', icon: 'calendar-outline', selectedIcon: 'calendar' },
  { id: 'history', label: 'History', icon: 'time-outline', selectedIcon: 'time' },
  { id: 'settings', label: 'Settings', icon: 'settings-outline', selectedIcon: 'settings' },
];

export const tabOrder = tabs.map(({ id }) => id);

const indicatorWidth = 48;

export function TabBar({ selected, position, onSelect }: {
  selected: Tab;
  position: SharedValue<number>;
  onSelect: (tab: Tab) => void;
}) {
  const { colors, styles } = useStyles();
  const rowWidth = useSharedValue(0);
  const axis = I18nManager.isRTL ? -1 : 1;
  const indicator = useAnimatedStyle(() => {
    const width = rowWidth.get();
    const center = (position.get() + 0.5) * width / tabOrder.length;
    return { opacity: width > 0 ? 1 : 0, transform: [{ translateX: axis * (center - indicatorWidth / 2) }] };
  });

  return (
    <View style={styles.tabSurface}>
      <View accessibilityRole="tabbar" style={styles.tabs}
        onLayout={({ nativeEvent }) => rowWidth.set(nativeEvent.layout.width)}>
        <Animated.View pointerEvents="none" importantForAccessibility="no"
          style={[styles.tabIndicator, indicator]} />
        {tabs.map(({ id, label, icon, selectedIcon }) => {
          const active = id === selected;
          return (
            <Pressable
              key={id}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => onSelect(id)}
              style={({ pressed }) => [styles.tab, pressed && styles.pressed]}
            >
              <View style={styles.tabIcon}>
                <Ionicons name={active ? selectedIcon : icon} color={active ? colors.accent : colors.muted}
                  size={21} importantForAccessibility="no" />
              </View>
              <Text style={[styles.tabLabel, active && styles.activeLabel]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function PocketPicker({ pocket, onChange, disabled }: {
  pocket: Pocket; onChange: (pocket: Pocket) => void; disabled?: boolean;
}) {
  const { styles } = useStyles();
  return (
    <View accessibilityRole="radiogroup" style={styles.pocketRow}>
      {(['cash', 'gcash'] as const).map((value) => (
        <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: pocket === value, disabled }}
          disabled={disabled} onPress={() => onChange(value)}
          style={[styles.pocketChoice, pocket === value && styles.tabSelected]}>
          <Text style={pocket === value ? styles.activeLabel : styles.rowLabel}>{pocketLabels[value]}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const activityIcons: Partial<Record<Activity['kind'], Icon>> = {
  lunch: 'restaurant-outline',
  pamasahe: 'bus-outline',
  snacks: 'cafe-outline',
  printing: 'print-outline',
  load: 'phone-portrait-outline',
  ambagan: 'people-outline',
  other: 'cart-outline',
  baon: 'add-outline',
  correction: 'options-outline',
  transfer: 'swap-horizontal-outline',
};

export function ActivityRow({ entry, onEdit, divided = false, context }: {
  entry: Activity;
  onEdit?: (expense: Expense) => void;
  divided?: boolean;
  context?: string;
}) {
  const { colors, styles } = useStyles();
  const editable = entry.kind !== 'baon' && entry.kind !== 'correction' && entry.kind !== 'transfer' && onEdit;
  const label = activityLabel(entry);
  const rowStyle = [styles.row, divided && styles.divided];
  const content = (
    <>
      <View style={styles.rowIcon}>
        <Ionicons name={activityIcons[entry.kind] ?? 'pricetag-outline'} size={18} color={colors.accent} importantForAccessibility="no" />
      </View>
      <View style={styles.rowCopy}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowMeta}>
          {activityDate.format(entry.loggedAt)}{'pocket' in entry && entry.kind !== 'transfer' ? ` · ${pocketLabels[entry.pocket]}` : ''}
        </Text>
        {context && <Text style={styles.rowMeta}>{context}</Text>}
      </View>
      <Text style={[styles.rowAmount, entry.kind === 'baon' && styles.activeLabel]}>{activityAmount(entry)}</Text>
      {editable && <Ionicons name="chevron-forward" color={colors.muted} size={15} importantForAccessibility="no" />}
    </>
  );
  if (entry.kind === 'baon' || entry.kind === 'correction' || entry.kind === 'transfer' || !onEdit) {
    return <View style={rowStyle}>{content}</View>;
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Edit ${label}, ${amount(entry.cents)}, ${activityDate.format(entry.loggedAt)}${context ? `, ${context}` : ''}`}
      onPress={() => onEdit(entry)}
      style={({ pressed }) => [...rowStyle, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

const useStyles = themedStyles((colors) => ({
  heading: { gap: 4 },
  title: { color: colors.text, fontSize: 37, letterSpacing: -1.4, fontWeight: '700' },
  secondary: { color: colors.muted, fontSize: 15 },
  tabSurface: { backgroundColor: colors.surface, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  tabs: { flexDirection: 'row', alignSelf: 'center', width: '100%', maxWidth: 540 },
  tab: { flex: 1, alignItems: 'center', gap: 3, minHeight: 63, paddingTop: 8, paddingBottom: 7 },
  tabIcon: { height: 29, alignItems: 'center', justifyContent: 'center' },
  tabIndicator: { position: 'absolute', start: 0, top: 8, width: indicatorWidth, height: 29,
    borderRadius: 15, backgroundColor: colors.tint },
  tabSelected: { backgroundColor: colors.tint, borderColor: colors.accent },
  tabLabel: { color: colors.muted, fontSize: 12, fontWeight: '500' },
  activeLabel: { color: colors.accent, fontWeight: '700' },
  pressed: { opacity: 0.7 },
  pocketRow: { flexDirection: 'row', gap: 8 },
  pocketChoice: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center',
    borderRadius: 11, borderWidth: 1, borderColor: colors.outline },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 14,
    gap: 10, minHeight: 60 },
  divided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  rowIcon: { width: 35, height: 35, borderRadius: 11, backgroundColor: colors.tint,
    alignItems: 'center', justifyContent: 'center' },
  rowCopy: { flex: 1, gap: 3 },
  rowLabel: { color: colors.text, fontSize: 15, fontWeight: '600' },
  rowMeta: { color: colors.muted, fontSize: 12 },
  rowAmount: { color: colors.text, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
}));
