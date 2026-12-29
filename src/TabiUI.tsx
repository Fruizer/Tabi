import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { Activity, Expense } from './ledger';
import { activityAmount, activityDate, activityLabels, amount, colors } from './presentation';

const { green, ink, muted, white } = colors;
export const line = '#E5E7DD';
export const tint = '#E7EEE3';
export type Tab = 'today' | 'plan' | 'history';
type Icon = ComponentProps<typeof Ionicons>['name'];

export function PageHeading({ title, subtitle }: { title: string; subtitle?: string }) {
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
];

export function TabBar({ selected, onSelect }: { selected: Tab; onSelect: (tab: Tab) => void }) {
  return (
    <View style={styles.tabSurface}>
      <View accessibilityRole="tabbar" style={styles.tabs}>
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
              <View style={[styles.tabIcon, active && styles.tabSelected]}>
                <Ionicons name={active ? selectedIcon : icon} color={active ? green : muted}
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

const activityIcons: Record<Activity['kind'], Icon> = {
  lunch: 'restaurant-outline',
  pamasahe: 'bus-outline',
  snacks: 'cafe-outline',
  printing: 'print-outline',
  load: 'phone-portrait-outline',
  ambagan: 'people-outline',
  other: 'cart-outline',
  baon: 'add-outline',
  correction: 'options-outline',
};

export function ActivityRow({ entry, onEdit, divided = false }: {
  entry: Activity;
  onEdit?: (expense: Expense) => void;
  divided?: boolean;
}) {
  const editable = entry.kind !== 'baon' && entry.kind !== 'correction' && onEdit;
  const rowStyle = [styles.row, divided && styles.divided];
  const content = (
    <>
      <View style={styles.rowIcon}>
        <Ionicons name={activityIcons[entry.kind]} size={18} color={green} importantForAccessibility="no" />
      </View>
      <View style={styles.rowCopy}>
        <Text style={styles.rowLabel}>{activityLabels[entry.kind]}</Text>
        <Text style={styles.rowMeta}>{activityDate.format(entry.loggedAt)}</Text>
      </View>
      <Text style={[styles.rowAmount, entry.kind === 'baon' && styles.activeLabel]}>{activityAmount(entry)}</Text>
      {editable && <Ionicons name="chevron-forward" color={muted} size={15} importantForAccessibility="no" />}
    </>
  );
  if (entry.kind === 'baon' || entry.kind === 'correction' || !onEdit) return <View style={rowStyle}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Edit ${entry.kind}, ${amount(entry.cents)}, ${activityDate.format(entry.loggedAt)}`}
      onPress={() => onEdit(entry)}
      style={({ pressed }) => [...rowStyle, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 4 },
  title: { color: ink, fontSize: 37, letterSpacing: -1.4, fontWeight: '700' },
  secondary: { color: muted, fontSize: 15 },
  tabSurface: { backgroundColor: white, borderTopWidth: StyleSheet.hairlineWidth, borderColor: line },
  tabs: { flexDirection: 'row', alignSelf: 'center', width: '100%', maxWidth: 540, paddingHorizontal: 16 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 62, paddingVertical: 5 },
  tabIcon: { minWidth: 50, height: 29, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  tabSelected: { backgroundColor: tint },
  tabLabel: { color: muted, fontSize: 12, fontWeight: '500' },
  activeLabel: { color: green, fontWeight: '700' },
  pressed: { opacity: 0.7 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 14,
    gap: 10, minHeight: 60 },
  divided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: line },
  rowIcon: { width: 35, height: 35, borderRadius: 11, backgroundColor: tint,
    alignItems: 'center', justifyContent: 'center' },
  rowCopy: { flex: 1, gap: 3 },
  rowLabel: { color: ink, fontSize: 15, fontWeight: '600' },
  rowMeta: { color: muted, fontSize: 12 },
  rowAmount: { color: ink, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
