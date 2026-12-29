import { themedStyles } from './theme';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { PressFeedback, feedback } from './motion';
import { shiftDate } from './planning';
import { localDateKey, schoolDayIndex, schoolDays } from './schoolWeek';

const monthLabel = new Intl.DateTimeFormat('en-PH', { month: 'long', year: 'numeric' });
const shortMonth = new Intl.DateTimeFormat('en-PH', { month: 'short' });
const fullDate = new Intl.DateTimeFormat('en-PH', {
  weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
});

function monthAt(date: Date, offset = 0) {
  const month = new Date(date);
  month.setHours(12, 0, 0, 0);
  month.setDate(1);
  month.setMonth(month.getMonth() + offset);
  return month;
}

type Props = {
  title: string;
  value: Date;
  minimum?: Date;
  maximum?: Date;
  onCancel: () => void;
  onConfirm: (date: Date) => void;
};

export function TabiCalendar({ title, value, minimum, maximum, onCancel, onConfirm }: Props) {
  const { colors, styles } = useStyles();
  const minKey = minimum && localDateKey(minimum);
  const maxKey = maximum && localDateKey(maximum);
  const initialKey = localDateKey(value);
  const initial = minimum && minKey && initialKey < minKey ? minimum
    : maximum && maxKey && initialKey > maxKey ? maximum : value;
  const [selected, setSelected] = useState(initial);
  const [month, setMonth] = useState(() => monthAt(initial));
  const [choosingMonth, setChoosingMonth] = useState(false);
  const selectedKey = localDateKey(selected);
  const now = new Date();
  const todayKey = localDateKey(now);
  const weekdayOffset = schoolDayIndex(month);
  const monthLength = shiftDate(monthAt(month, 1), -1).getDate();
  const january = monthAt(month, -month.getMonth());

  function available(date: Date) {
    const key = localDateKey(date);
    return (!minKey || key >= minKey) && (!maxKey || key <= maxKey);
  }

  function overlapsRange(start: Date, span = 1) {
    const end = shiftDate(monthAt(start, span), -1);
    return (!minKey || localDateKey(end) >= minKey) && (!maxKey || localDateKey(start) <= maxKey);
  }

  function move(direction: number) {
    feedback('select');
    const next = monthAt(month, direction * (choosingMonth ? 12 : 1));
    if (minimum && localDateKey(next) < localDateKey(monthAt(minimum))) {
      setMonth(monthAt(minimum));
    } else if (maximum && localDateKey(next) > localDateKey(monthAt(maximum))) {
      setMonth(monthAt(maximum));
    } else {
      setMonth(next);
    }
  }

  function pick(date: Date) {
    feedback('select');
    setSelected(date);
  }

  return (
    <View style={styles.panel}>
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      <View style={styles.selection}>
        <View style={styles.selectionIcon}>
          <Ionicons name="calendar-outline" size={20} color={colors.accent} importantForAccessibility="no" />
        </View>
        <Text style={styles.selectionLabel} accessibilityLiveRegion="polite">{fullDate.format(selected)}</Text>
      </View>
      <View style={styles.navigator}>
        <PressFeedback
          accessibilityRole="button"
          accessibilityLabel={choosingMonth ? 'Previous year' : 'Previous month'}
          disabled={choosingMonth ? !overlapsRange(monthAt(january, -12), 12) : !overlapsRange(monthAt(month, -1))}
          onPress={() => move(-1)}
          surface={styles.arrow}
        >
          <Ionicons name="chevron-back" size={20} color={colors.accent} importantForAccessibility="no" />
        </PressFeedback>
        <PressFeedback
          accessibilityRole="button"
          accessibilityLabel={choosingMonth ? `Choose a day in ${monthLabel.format(month)}`
            : `Choose month and year, ${monthLabel.format(month)}`}
          accessibilityState={{ expanded: choosingMonth }}
          onPress={() => setChoosingMonth((open) => !open)}
          surface={styles.monthButton}
        >
          <Text style={styles.monthLabel}>{choosingMonth ? month.getFullYear() : monthLabel.format(month)}</Text>
          <Ionicons name={choosingMonth ? 'chevron-up' : 'chevron-down'} size={15} color={colors.accent}
            importantForAccessibility="no" />
        </PressFeedback>
        <PressFeedback
          accessibilityRole="button"
          accessibilityLabel={choosingMonth ? 'Next year' : 'Next month'}
          disabled={choosingMonth ? !overlapsRange(monthAt(january, 12), 12) : !overlapsRange(monthAt(month, 1))}
          onPress={() => move(1)}
          surface={styles.arrow}
        >
          <Ionicons name="chevron-forward" size={20} color={colors.accent} importantForAccessibility="no" />
        </PressFeedback>
      </View>

      {choosingMonth ? (
        <View style={styles.months}>
          {Array.from({ length: 12 }, (_, index) => {
            const candidate = monthAt(january, index);
            const current = index === month.getMonth();
            const disabled = !overlapsRange(candidate);
            return (
              <PressFeedback
                key={index}
                style={styles.monthSlot}
                accessibilityRole="button"
                accessibilityLabel={monthLabel.format(candidate)}
                accessibilityState={{ selected: current, disabled }}
                disabled={disabled}
                onPress={() => {
                  feedback('select');
                  setMonth(candidate);
                  setChoosingMonth(false);
                }}
                surface={[styles.monthChoice, current && styles.monthChoiceActive]}
              >
                <Text style={[styles.dayText, current && styles.activeText]}>{shortMonth.format(candidate)}</Text>
              </PressFeedback>
            );
          })}
        </View>
      ) : (
        <View>
          <View style={styles.week}>
            {schoolDays.map((day) => (
              <Text key={day} accessibilityLabel={day} style={styles.weekday}>{day.slice(0, 2)}</Text>
            ))}
          </View>
          {Array.from({ length: 6 }, (_, week) => (
            <View key={week} style={styles.week}>
              {Array.from({ length: 7 }, (_, weekday) => {
                const index = week * 7 + weekday - weekdayOffset;
                if (index < 0 || index >= monthLength) return <View key={weekday} style={styles.daySlot} />;
                const day = shiftDate(month, index);
                const key = localDateKey(day);
                const checked = key === selectedKey;
                const disabled = !available(day);
                return (
                  <PressFeedback
                    key={weekday}
                    style={styles.daySlot}
                    accessibilityRole="button"
                    accessibilityLabel={fullDate.format(day)}
                    accessibilityState={{ selected: checked, disabled }}
                    disabled={disabled}
                    onPress={() => pick(day)}
                    surface={[styles.day, key === todayKey && styles.today, checked && styles.selected]}
                  >
                    <Text style={[styles.dayText, checked && styles.activeText]}>{day.getDate()}</Text>
                  </PressFeedback>
                );
              })}
            </View>
          ))}
        </View>
      )}

      <View style={styles.actions}>
        {available(now) && (
          <PressFeedback accessibilityRole="button" accessibilityLabel="Select today"
            onPress={() => {
              pick(now);
              setMonth(monthAt(now));
              setChoosingMonth(false);
            }} surface={styles.button}>
            <Text style={styles.buttonText}>Today</Text>
          </PressFeedback>
        )}
        <View style={styles.endActions}>
          <PressFeedback accessibilityRole="button" accessibilityLabel="Cancel date change"
            onPress={onCancel} surface={styles.button}>
            <Text style={styles.buttonText}>Cancel</Text>
          </PressFeedback>
          <PressFeedback accessibilityRole="button" disabled={!available(selected)} onPress={() => onConfirm(selected)}
            surface={[styles.button, styles.primary]}>
            <Text style={[styles.buttonText, styles.primaryText]}>Use date</Text>
          </PressFeedback>
        </View>
      </View>
    </View>
  );
}

const useStyles = themedStyles((colors) => ({
  panel: { gap: 10 },
  title: { color: colors.text, fontSize: 22, fontWeight: '700' },
  selection: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 10, borderRadius: 15, backgroundColor: colors.tint },
  selectionIcon: { width: 35, height: 35, borderRadius: 11, backgroundColor: colors.surface,
    alignItems: 'center', justifyContent: 'center' },
  selectionLabel: { color: colors.text, fontSize: 16, fontWeight: '700', flexShrink: 1 },
  navigator: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 5 },
  arrow: { width: 45, minHeight: 45, borderRadius: 13, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' },
  monthButton: { flexDirection: 'row', minHeight: 45, alignItems: 'center', gap: 5, paddingHorizontal: 4 },
  monthLabel: { color: colors.accent, fontSize: 15, fontWeight: '700', flexShrink: 1, textAlign: 'center' },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, color: colors.muted, textAlign: 'center', fontSize: 12, fontWeight: '600', paddingBottom: 4 },
  daySlot: { flex: 1, minHeight: 43, padding: 1 },
  day: { minHeight: 41, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  today: { borderWidth: 1, borderColor: colors.accent },
  selected: { backgroundColor: colors.selected },
  dayText: { color: colors.text, fontWeight: '600', fontSize: 14 },
  activeText: { color: colors.onSelected },
  months: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 7 },
  monthSlot: { width: '31.5%' },
  monthChoice: { minHeight: 48, backgroundColor: colors.background, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  monthChoiceActive: { backgroundColor: colors.selected },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end',
    gap: 5, paddingTop: 7, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  endActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 5, flexGrow: 1 },
  button: { minHeight: 48, minWidth: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  primary: { backgroundColor: colors.primary, borderRadius: 14, paddingHorizontal: 14 },
  buttonText: { color: colors.accent, fontSize: 14, fontWeight: '700' },
  primaryText: { color: colors.onPrimary },
}));
