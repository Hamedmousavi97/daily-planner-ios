import React, { useState, useMemo } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  format, startOfMonth, endOfMonth, eachDayOfInterval,
  getDay, subMonths, addMonths, isSameMonth, isToday, isFuture,
} from 'date-fns';

import { Colors } from '../../constants/colors';
import { Theme } from '../../constants/theme';
import { useHabitsStore } from '../../store/habitsStore';
import { useTodosStore } from '../../store/todosStore';
import { usePhoneUsageStore } from '../../store/phoneUsageStore';
import { useSettingsStore } from '../../store/settingsStore';
import { DayDetailModal } from '../../components/ui/DayDetailModal';
import { ScreenBackdrop } from '../../components/ui/ScreenBackdrop';
import { todayKey } from '../../domain/dates';
import { scoreDay } from '../../domain/scoring';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function useDayScore(date: string) {
  const { habits } = useHabitsStore();
  const { todos } = useTodosStore();
  const logs = usePhoneUsageStore(state => state.logs);
  const { settings } = useSettingsStore();
  const today = todayKey();

  return useMemo(() => {
    if (date > today) return null;
    const log = logs.find(entry => entry.date === date);
    return scoreDay({
      habits,
      todos,
      phoneLog: log,
      goalMinutes: settings.phoneUsageGoalMinutes,
      date,
      today,
    }).total;
  }, [date, habits, todos, logs, settings.phoneUsageGoalMinutes, today]);
}

function DayCell({ date, onPress }: { date: Date; onPress: () => void }) {
  const dateStr = format(date, 'yyyy-MM-dd');
  const score = useDayScore(dateStr);
  const future = isFuture(date) && !isToday(date);
  const today = isToday(date);

  const dotColor = future || score === null ? null
    : score >= 90 ? Colors.gold
    : score >= 70 ? Colors.good
    : score >= 50 ? Colors.accent
    : score >= 30 ? Colors.gold
    : Colors.bad;

  const isPerfect = !future && score !== null && score >= 90;

  return (
    <TouchableOpacity style={styles.dayCell} onPress={onPress} activeOpacity={0.7}>
      <View style={[
        styles.dayCellInner,
        today && styles.todayCell,
        !future && score !== null && dotColor ? { borderColor: dotColor + '55', borderWidth: 1 } : undefined,
      ]}>
        {isPerfect && <Text style={styles.starIndicator}>⭐</Text>}
        {!isPerfect && dotColor && (
          <View style={[styles.scoreDot, { backgroundColor: dotColor }]} />
        )}
        <Text style={[
          styles.dayNum,
          today && styles.todayNum,
          future && styles.futureNum,
        ]}>
          {format(date, 'd')}
        </Text>
        {!future && score !== null && (
          <Text style={[styles.dayScore, { color: dotColor || Colors.textMuted }]}>
            {score}
          </Text>
        )}
      </View>
    </TouchableOpacity>
  );
}

export default function CalendarScreen() {
  const insets = useSafeAreaInsets();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });

  // Pad start with empty cells
  const startPadding = getDay(monthStart);
  const cells: (Date | null)[] = [
    ...Array(startPadding).fill(null),
    ...days,
  ];
  // Pad end to fill grid
  while (cells.length % 7 !== 0) cells.push(null);

  const { habits } = useHabitsStore();
  const { todos } = useTodosStore();
  const logs = usePhoneUsageStore(state => state.logs);
  const { settings } = useSettingsStore();
  const today = todayKey();

  // Monthly stats
  const scores = days.map(d => {
    const dateStr = format(d, 'yyyy-MM-dd');
    if (isFuture(d) && !isToday(d)) return null;
    return scoreDay({
      habits,
      todos,
      phoneLog: logs.find(entry => entry.date === dateStr),
      goalMinutes: settings.phoneUsageGoalMinutes,
      date: dateStr,
      today,
    }).total;
  }).filter(s => s !== null) as number[];

  const avgScore = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
  const perfectDays = scores.filter(s => s >= 90).length;
  const bestStreak = (() => {
    let best = 0, cur = 0;
    scores.forEach(s => { if (s >= 70) { cur++; best = Math.max(best, cur); } else cur = 0; });
    return best;
  })();

  return (
    <View style={styles.container}>
      <ScreenBackdrop />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 8 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Calendar</Text>

        {/* Month stats strip */}
        <View style={styles.statsStrip}>
          <StatChip icon="star" label="Perfect days" value={`${perfectDays}`} color={Colors.gold} />
          <StatChip icon="trending-up" label="Avg score" value={`${avgScore}`} color={Colors.accent} />
          <StatChip icon="flame" label="Best streak" value={`${bestStreak}d`} color={Colors.bad} />
        </View>

        {/* Month navigator */}
        <View style={styles.monthNav}>
          <TouchableOpacity onPress={() => setCurrentMonth(m => subMonths(m, 1))} style={styles.navBtn}>
            <Ionicons name="chevron-back" size={20} color={Colors.text} />
          </TouchableOpacity>
          <Text style={styles.monthLabel}>{format(currentMonth, 'MMMM yyyy')}</Text>
          <TouchableOpacity onPress={() => setCurrentMonth(m => addMonths(m, 1))} style={styles.navBtn}>
            <Ionicons name="chevron-forward" size={20} color={Colors.text} />
          </TouchableOpacity>
        </View>

        {/* Weekday headers */}
        <View style={styles.weekRow}>
          {WEEKDAYS.map(w => (
            <Text key={w} style={styles.weekday}>{w}</Text>
          ))}
        </View>

        {/* Calendar grid */}
        <View style={styles.grid}>
          {cells.map((date, i) =>
            date ? (
              <DayCell
                key={i}
                date={date}
                onPress={() => setSelectedDate(format(date, 'yyyy-MM-dd'))}
              />
            ) : (
              <View key={i} style={styles.dayCell} />
            )
          )}
        </View>

        {/* Legend */}
        <View style={styles.legend}>
          <LegendItem color={Colors.gold} label="⭐ Perfect (90+)" />
          <LegendItem color={Colors.good} label="Great (70+)" />
          <LegendItem color={Colors.accent} label="Good (50+)" />
          <LegendItem color={Colors.bad} label="Needs work (<50)" />
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      <DayDetailModal
        date={selectedDate}
        onClose={() => setSelectedDate(null)}
      />
    </View>
  );
}

function StatChip({ icon, label, value, color }: { icon: any; label: string; value: string; color: string }) {
  return (
    <View style={[styles.statChip, { borderColor: color + '44' }]}>
      <Ionicons name={icon} size={14} color={color} />
      <Text style={[styles.statChipValue, { color }]}>{value}</Text>
      <Text style={styles.statChipLabel}>{label}</Text>
    </View>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

const CELL_SIZE = 48;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { flex: 1 },
  content: { paddingHorizontal: Theme.spacing.md },
  title: { fontSize: Theme.font.xxxl, fontFamily: Theme.fontFamily.display, color: Colors.text, letterSpacing: -1, marginBottom: Theme.spacing.md },
  statsStrip: { flexDirection: 'row', gap: Theme.spacing.sm, marginBottom: Theme.spacing.md },
  statChip: {
    flex: 1, flexDirection: 'column', alignItems: 'center', gap: 3,
    backgroundColor: Colors.card, borderRadius: Theme.radius.md, padding: Theme.spacing.sm,
    borderWidth: 1,
  },
  statChipValue: { fontSize: Theme.font.xl, fontWeight: '800' },
  statChipLabel: { fontSize: 10, color: Colors.textMuted, textAlign: 'center' },
  monthNav: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: Theme.spacing.md,
  },
  navBtn: {
    width: 36, height: 36, borderRadius: Theme.radius.full, backgroundColor: Colors.card,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Colors.cardBorder,
  },
  monthLabel: { fontSize: Theme.font.xl, fontFamily: Theme.fontFamily.displaySemi, color: Colors.text },
  weekRow: { flexDirection: 'row', marginBottom: 4 },
  weekday: { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '700', color: Colors.textMuted, textTransform: 'uppercase' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: { width: `${100 / 7}%`, aspectRatio: 1, padding: 2 },
  dayCellInner: {
    flex: 1, borderRadius: Theme.radius.sm, backgroundColor: Colors.card,
    alignItems: 'center', justifyContent: 'center', gap: 1, position: 'relative',
  },
  todayCell: { backgroundColor: Colors.accentGlow, borderColor: Colors.accent, borderWidth: 1 },
  starIndicator: { position: 'absolute', top: 1, right: 1, fontSize: 8 },
  scoreDot: { width: 5, height: 5, borderRadius: 3 },
  dayNum: { fontSize: 13, fontWeight: '600', color: Colors.text },
  todayNum: { color: Colors.accent, fontWeight: '800' },
  futureNum: { color: Colors.textMuted },
  dayScore: { fontSize: 9, fontWeight: '700' },
  legend: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 10,
    marginTop: Theme.spacing.lg, padding: Theme.spacing.md,
    backgroundColor: Colors.card, borderRadius: Theme.radius.md, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: Theme.font.xs, color: Colors.textSecondary },
});
