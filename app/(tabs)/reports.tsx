import React, { useState, useMemo } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, TextInput, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BarChart, LineChart } from 'react-native-gifted-charts';
import {
  format, subDays, startOfMonth, endOfMonth,
  eachDayOfInterval, getDay, subMonths, addMonths, isToday, isFuture,
} from 'date-fns';

import { Colors } from '../../constants/colors';
import { Theme } from '../../constants/theme';
import { GlassCard } from '../../components/ui/GlassCard';
import { ScreenBackdrop } from '../../components/ui/ScreenBackdrop';
import { ScoreRing } from '../../components/ui/ScoreRing';
import { StreakBadge } from '../../components/ui/StreakBadge';
import { DayDetailModal } from '../../components/ui/DayDetailModal';
import { useHabitsStore } from '../../store/habitsStore';
import { useTodosStore } from '../../store/todosStore';
import { usePhoneUsageStore } from '../../store/phoneUsageStore';
import { useSettingsStore } from '../../store/settingsStore';
import { useMoodStore } from '../../store/moodStore';
import { todayKey } from '../../domain/dates';
import { isHabitDoneOnDate } from '../../domain/habits';
import { scoreDay } from '../../domain/scoring';
import { MoodLevel } from '../../types';

type Tab = 'overview' | 'habits' | 'phone' | 'mood' | 'calendar';
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const MOOD_EMOJIS: Record<MoodLevel, string> = { 1: '😞', 2: '😕', 3: '😐', 4: '🙂', 5: '😄' };
const MOOD_LABELS: Record<MoodLevel, string> = { 1: 'Rough', 2: 'Meh', 3: 'Okay', 4: 'Good', 5: 'Great' };

function moodBarColor(mood: MoodLevel): string {
  if (mood >= 5) return Colors.good;
  if (mood >= 4) return '#A8C795';
  if (mood >= 3) return Colors.gold;
  if (mood >= 2) return '#FB923C';
  return Colors.bad;
}

export default function ProgressScreen() {
  const insets = useSafeAreaInsets();
  const today = todayKey();

  const { habits } = useHabitsStore();
  const { todos } = useTodosStore();
  const { logs, logUsage, getLast7Days, getTodayLog } = usePhoneUsageStore();
  const { settings } = useSettingsStore();
  const { updateSettings } = useSettingsStore();
  const { entries: moodEntries, getRecentMoods, hydrate: hydrateMood } = useMoodStore();

  React.useEffect(() => { hydrateMood(); }, []);

  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [phoneMinutes, setPhoneMinutes] = useState('');
  const [logDate, setLogDate] = useState(today);
  const [newAppName, setNewAppName] = useState('');
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const todayLog = getTodayLog();
  const day = scoreDay({
    habits,
    todos,
    phoneLog: todayLog,
    goalMinutes: settings.phoneUsageGoalMinutes,
    date: today,
  });
  const total = day.total ?? 0;

  const last7PhoneLogs = getLast7Days();
  const last7Dates = Array.from({ length: 7 }, (_, i) => format(subDays(new Date(), i), 'yyyy-MM-dd'));

  const habitChartData = Array.from({ length: 7 }).map((_, i) => {
    const d = format(subDays(new Date(), 6 - i), 'yyyy-MM-dd');
    const active = habits.filter(h => h.isActive);
    const done = active.filter(h => isHabitDoneOnDate(h, d)).length;
    const pct = active.length > 0 ? Math.round((done / active.length) * 100) : 0;
    return {
      value: pct,
      label: format(subDays(new Date(), 6 - i), 'EEE'),
      frontColor: pct >= 70 ? Colors.good : pct >= 40 ? Colors.gold : Colors.bad,
    };
  });

  const phoneChartData = last7PhoneLogs.map(d => ({
    value: d.totalMinutes,
    label: format(new Date(d.date + 'T12:00:00'), 'EEE'),
    dataPointColor: d.totalMinutes > settings.phoneUsageGoalMinutes ? Colors.bad : Colors.good,
  }));

  const topHabits = habits.filter(h => h.isActive).sort((a, b) => b.streak - a.streak).slice(0, 5);

  // 7-day completion history per habit (for dot rows)
  const last7 = Array.from({ length: 7 }, (_, i) => format(subDays(new Date(), 6 - i), 'yyyy-MM-dd'));

  // 14-day completion trend for line chart
  const completionTrendData = useMemo(() => {
    return Array.from({ length: 14 }, (_, i) => {
      const d = format(subDays(new Date(), 13 - i), 'yyyy-MM-dd');
      const active = habits.filter(h => h.isActive);
      if (active.length === 0) return { value: 0, label: i % 7 === 0 ? format(subDays(new Date(), 13 - i), 'EEE') : '' };
      const done = active.filter(h => isHabitDoneOnDate(h, d)).length;
      return {
        value: Math.round((done / active.length) * 100),
        label: i % 2 === 0 ? format(subDays(new Date(), 13 - i), 'EEE') : '',
        dataPointColor: done === active.length ? Colors.good : Colors.accent,
      };
    });
  }, [habits]);

  // Streak bar chart for all active habits
  const streakBarData = useMemo(() => {
    return habits
      .filter(h => h.isActive && h.streak > 0)
      .sort((a, b) => b.streak - a.streak)
      .slice(0, 8)
      .map(h => ({
        value: h.streak,
        label: h.icon,
        frontColor: h.type === 'bad' ? Colors.bad + 'cc' : (Colors.categoryColors[h.category] || Colors.accent),
        topLabelComponent: () => null,
      }));
  }, [habits]);

  // ── Mood data ──────────────────────────────────────────────────────────────
  const moodChartData = useMemo(() => {
    const recent = getRecentMoods(14);
    return recent.map((entry, i) => {
      const d = subDays(new Date(), 13 - i);
      return {
        value: entry ? entry.mood : 0,
        label: i % 2 === 0 ? format(d, 'EEE') : '',
        frontColor: entry ? moodBarColor(entry.mood as MoodLevel) : Colors.cardBorder,
      };
    });
  }, [moodEntries]);

  const moodStats = useMemo(() => {
    const logged = moodEntries.filter(e => e.mood);
    const avg = logged.length > 0
      ? logged.reduce((s, e) => s + e.mood, 0) / logged.length
      : 0;
    const last30 = logged.filter(e => e.date >= format(subDays(new Date(), 30), 'yyyy-MM-dd'));
    let bestRun = 0, curRun = 0;
    getRecentMoods(30).forEach(e => {
      if (e && e.mood >= 4) { curRun++; bestRun = Math.max(bestRun, curRun); } else curRun = 0;
    });
    return { avg: Math.round(avg * 10) / 10, logged: last30.length, bestRun };
  }, [moodEntries]);

  const recentMoodNotes = useMemo(() =>
    [...moodEntries].reverse().filter(e => e.note).slice(0, 5),
    [moodEntries]
  );

  const addTrackedApp = () => {
    const name = newAppName.trim();
    if (!name || (settings.trackedApps ?? []).includes(name)) return;
    updateSettings({ trackedApps: [...(settings.trackedApps ?? []), name] });
    setNewAppName('');
  };

  const removeTrackedApp = (name: string) => {
    updateSettings({ trackedApps: (settings.trackedApps ?? []).filter(a => a !== name) });
  };

  const logPhoneUsage = () => {
    const mins = parseInt(phoneMinutes);
    if (isNaN(mins) || mins < 0) { Alert.alert('Invalid', 'Enter a valid number of minutes'); return; }
    logUsage(logDate, mins);
    setPhoneMinutes('');
    Alert.alert('Logged!', `${mins} min recorded for ${logDate === today ? 'today' : logDate}.`);
  };

  // ── Calendar data ──────────────────────────────────────────────────────────
  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });
  const startPadding = getDay(monthStart);
  const cells: (Date | null)[] = [...Array(startPadding).fill(null), ...days];
  while (cells.length % 7 !== 0) cells.push(null);

  const monthScores = useMemo(() => {
    return days.map(d => {
      const dateStr = format(d, 'yyyy-MM-dd');
      if (isFuture(d) && !isToday(d)) return null;
      const log = logs.find(l => l.date === dateStr);
      return scoreDay({
        habits,
        todos,
        phoneLog: log,
        goalMinutes: settings.phoneUsageGoalMinutes,
        date: dateStr,
        today,
      }).total;
    });
  }, [currentMonth, habits, todos, logs, settings.phoneUsageGoalMinutes, today]);

  const validScores = monthScores.filter((s): s is number => s !== null);
  const avgScore = validScores.length > 0 ? Math.round(validScores.reduce((a, b) => a + b, 0) / validScores.length) : 0;
  const perfectDays = validScores.filter(s => s >= 90).length;
  const bestCalStreak = (() => {
    let best = 0, cur = 0;
    validScores.forEach(s => { if (s >= 70) { cur++; best = Math.max(best, cur); } else cur = 0; });
    return best;
  })();

  const TABS: { id: Tab; label: string; icon: any }[] = [
    { id: 'overview', label: 'Overview', icon: 'stats-chart-outline' },
    { id: 'habits', label: 'Habits', icon: 'leaf-outline' },
    { id: 'mood', label: 'Mood', icon: 'heart-outline' },
    { id: 'phone', label: 'Phone', icon: 'phone-portrait-outline' },
    { id: 'calendar', label: 'Cal', icon: 'calendar-outline' },
  ];

  return (
    <View style={styles.container}>
      <ScreenBackdrop />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 8 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Progress</Text>

        {/* Tab Bar */}
        <View style={styles.tabBar}>
          {TABS.map(tab => (
            <TouchableOpacity
              key={tab.id}
              style={[styles.tab, activeTab === tab.id && styles.tabActive]}
              onPress={() => setActiveTab(tab.id)}
            >
              <Ionicons name={tab.icon} size={13} color={activeTab === tab.id ? Colors.accent : Colors.textMuted} />
              <Text style={[styles.tabText, activeTab === tab.id && styles.tabTextActive]}>{tab.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* ── OVERVIEW ── */}
        {activeTab === 'overview' && (
          <>
            <GlassCard style={styles.scoreCardFull} noPadding>
              <View style={styles.scoreGradient}>
                <ScoreRing score={total} size={160} label="Today's Score" />
                <View style={styles.breakdown}>
                  <BreakdownItem label="Habits" score={day.habits.included ? day.habits.earned : null} max={day.habits.max} color={Colors.good} />
                  <BreakdownItem label="Tasks" score={day.tasks.included ? day.tasks.earned : null} max={day.tasks.max} color={Colors.accent} />
                  <BreakdownItem label="Screen" score={day.screen.included ? day.screen.earned : null} max={day.screen.max} color={Colors.purple} />
                </View>
              </View>
            </GlassCard>

            <Text style={styles.sectionTitle}>7-Day Habit Completion</Text>
            <GlassCard noPadding style={styles.chartCard}>
              <BarChart
                data={habitChartData}
                barWidth={28} spacing={14} roundedTop hideRules
                xAxisThickness={0} yAxisThickness={0}
                yAxisTextStyle={{ color: Colors.textMuted, fontSize: 10 }}
                xAxisLabelTextStyle={{ color: Colors.textSecondary, fontSize: 11 }}
                noOfSections={5} maxValue={100} width={280} height={160}
                barBorderRadius={4} backgroundColor="transparent" isAnimated
              />
            </GlassCard>

            <View style={styles.statsGrid}>
              <StatBox label="Active Habits" value={habits.filter(h => h.isActive).length.toString()} icon="leaf" color={Colors.good} />
              <StatBox label="Total Todos" value={todos.length.toString()} icon="list" color={Colors.accent} />
              <StatBox label="Best Streak" value={`${Math.max(0, ...habits.map(h => h.longestStreak))}d`} icon="flame" color={Colors.gold} />
              <StatBox label="Done Today" value={`${habits.filter(h => h.isActive && isHabitDoneOnDate(h, today)).length}`} icon="checkmark-circle" color={Colors.teal} />
            </View>
          </>
        )}

        {/* ── HABITS ── */}
        {activeTab === 'habits' && (
          <>
            <Text style={styles.sectionTitle}>Top Streaks</Text>
            {topHabits.length > 0 ? topHabits.map((h, i) => {
              const maxStreak = Math.max(1, ...habits.map(x => x.streak));
              const streakColor = h.type === 'bad'
                ? Colors.bad
                : (Colors.categoryColors[h.category] || Colors.accent);
              return (
                <GlassCard key={h.id} style={styles.habitRow}>
                  <View style={styles.habitRowInner}>
                    <Text style={styles.habitRank}>#{i + 1}</Text>
                    <Text style={styles.habitIcon}>{h.icon}</Text>
                    <View style={styles.habitInfo}>
                      <Text style={styles.habitName}>{h.name}</Text>
                      <Text style={styles.habitCat}>
                        {h.category}{h.type === 'bad' ? ' · Avoiding' : ''}
                      </Text>
                    </View>
                    <StreakBadge streak={h.streak} />
                  </View>
                  <View style={styles.streakBar}>
                    <View style={[styles.streakFill, {
                      width: `${Math.min(100, (h.streak / maxStreak) * 100)}%`,
                      backgroundColor: streakColor,
                    }]} />
                  </View>
                  {/* 7-day completion dots */}
                  <View style={styles.dotRow}>
                    {last7.map((d, di) => {
                      const success = isHabitDoneOnDate(h, d);
                      const isToday = d === today;
                      return (
                        <View key={di} style={[
                          styles.dot,
                          { backgroundColor: success ? streakColor : (isToday ? 'rgba(245,233,216,0.12)' : 'rgba(245,233,216,0.06)') },
                          isToday && styles.dotToday,
                        ]} />
                      );
                    })}
                    <Text style={styles.dotLabel}>7d</Text>
                  </View>
                </GlassCard>
              );
            }) : <Text style={styles.emptyText}>Build streaks to see them here!</Text>}

            {streakBarData.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>Streak Comparison</Text>
                <GlassCard noPadding style={styles.chartCard}>
                  <BarChart
                    data={streakBarData}
                    barWidth={26} spacing={10} roundedTop hideRules
                    xAxisThickness={0} yAxisThickness={0}
                    yAxisTextStyle={{ color: Colors.textMuted, fontSize: 10 }}
                    xAxisLabelTextStyle={{ color: Colors.textSecondary, fontSize: 16 }}
                    noOfSections={4} width={280} height={140}
                    barBorderRadius={4} backgroundColor="transparent" isAnimated
                  />
                </GlassCard>
              </>
            )}

            <Text style={styles.sectionTitle}>14-Day Completion Trend</Text>
            <GlassCard noPadding style={styles.chartCard}>
              <LineChart
                data={completionTrendData}
                width={300} height={160}
                hideRules isAnimated
                xAxisThickness={0} yAxisThickness={0}
                yAxisTextStyle={{ color: Colors.textMuted, fontSize: 10 }}
                xAxisLabelTextStyle={{ color: Colors.textSecondary, fontSize: 11 }}
                noOfSections={4} maxValue={100}
                color={Colors.good}
                dataPointsColor={Colors.good}
                dataPointsRadius={4}
                thickness={2}
                areaChart
                startFillColor={Colors.good}
                startOpacity={0.2}
                endOpacity={0.02}
                backgroundColor="transparent"
              />
            </GlassCard>
          </>
        )}

        {/* ── MOOD ── */}
        {activeTab === 'mood' && (
          <>
            {/* Stats row */}
            <View style={styles.calStatsRow}>
              <CalStatChip
                icon="heart"
                label="Avg Mood"
                value={moodStats.avg > 0 ? `${moodStats.avg}/5` : '—'}
                color={moodStats.avg >= 4 ? Colors.good : moodStats.avg >= 3 ? Colors.gold : Colors.bad}
              />
              <CalStatChip icon="calendar" label="Days Logged" value={`${moodStats.logged}`} color={Colors.accent} />
              <CalStatChip icon="sunny" label="Best Run" value={`${moodStats.bestRun}d`} color={Colors.gold} />
            </View>

            {/* 14-day bar chart */}
            <Text style={styles.sectionTitle}>14-Day Mood</Text>
            <GlassCard noPadding style={styles.chartCard}>
              <BarChart
                data={moodChartData}
                barWidth={16} spacing={6} roundedTop hideRules
                xAxisThickness={0} yAxisThickness={0}
                yAxisTextStyle={{ color: Colors.textMuted, fontSize: 10 }}
                xAxisLabelTextStyle={{ color: Colors.textSecondary, fontSize: 10 }}
                noOfSections={5} maxValue={5} width={300} height={160}
                barBorderRadius={4} backgroundColor="transparent" isAnimated
              />
            </GlassCard>

            {/* Mood scale legend */}
            <View style={styles.moodLegendRow}>
              {([1, 2, 3, 4, 5] as MoodLevel[]).map(level => (
                <View key={level} style={styles.moodLegendItem}>
                  <View style={[styles.moodLegendDot, { backgroundColor: moodBarColor(level) }]} />
                  <Text style={styles.moodLegendText}>{MOOD_EMOJIS[level]}</Text>
                  <Text style={styles.moodLegendLabel}>{MOOD_LABELS[level]}</Text>
                </View>
              ))}
            </View>

            {/* Recent notes */}
            {recentMoodNotes.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>Mood Notes</Text>
                {recentMoodNotes.map(entry => (
                  <GlassCard key={entry.date} style={styles.moodNoteCard}>
                    <View style={styles.moodNoteHeader}>
                      <Text style={styles.moodNoteEmoji}>{MOOD_EMOJIS[entry.mood as MoodLevel]}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.moodNoteLevel, { color: moodBarColor(entry.mood as MoodLevel) }]}>
                          {MOOD_LABELS[entry.mood as MoodLevel]}
                        </Text>
                        <Text style={styles.moodNoteDate}>{entry.date}</Text>
                      </View>
                    </View>
                    {entry.note ? <Text style={styles.moodNoteText}>{entry.note}</Text> : null}
                  </GlassCard>
                ))}
              </>
            )}

            {moodEntries.length === 0 && (
              <Text style={styles.emptyText}>Log your mood daily on the Home screen to see trends here.</Text>
            )}
          </>
        )}

        {/* ── PHONE ── */}
        {activeTab === 'phone' && (
          <>
            <GlassCard style={styles.phoneGoalCard}>
              <View style={styles.phoneGoalHeader}>
                <Ionicons name="phone-portrait-outline" size={24} color={Colors.purple} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.phoneGoalTitle}>Daily Goal</Text>
                  <Text style={styles.phoneGoalValue}>{settings.phoneUsageGoalMinutes} min ({(settings.phoneUsageGoalMinutes / 60).toFixed(1)}h)</Text>
                </View>
                <View style={[styles.scoreCircle, {
                  backgroundColor: !day.screen.included ? Colors.card : day.screen.earned >= 25 ? Colors.goodGlow : Colors.badGlow,
                }]}>
                  <Text style={[styles.scoreCircleText, {
                    color: !day.screen.included ? Colors.textMuted : day.screen.earned >= 25 ? Colors.good : Colors.bad,
                  }]}>
                    {day.screen.included ? `${day.screen.earned}/30` : '—'}
                  </Text>
                </View>
              </View>
              {todayLog && (
                <View style={styles.todayUsage}>
                  <Text style={styles.todayUsageLabel}>Today's Usage</Text>
                  <Text style={[styles.todayUsageValue, { color: todayLog.totalMinutes > settings.phoneUsageGoalMinutes ? Colors.bad : Colors.good }]}>
                    {todayLog.totalMinutes} min
                  </Text>
                </View>
              )}
            </GlassCard>

            <Text style={styles.sectionTitle}>Log Screen Time</Text>
            <GlassCard>
              <Text style={styles.logLabel}>Go to iPhone Settings → Screen Time → See All Activity, then enter your total below.</Text>
              <Text style={styles.logSubLabel}>Select day:</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                {last7Dates.map(d => (
                  <TouchableOpacity key={d} style={[styles.datePill, logDate === d && styles.datePillActive]} onPress={() => setLogDate(d)}>
                    <Text style={[styles.datePillText, logDate === d && styles.datePillTextActive]}>
                      {d === today ? 'Today' : format(new Date(d + 'T12:00:00'), 'EEE d')}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <View style={styles.logRow}>
                <TextInput
                  style={styles.logInput} value={phoneMinutes} onChangeText={setPhoneMinutes}
                  placeholder="150" placeholderTextColor={Colors.textMuted} keyboardType="numeric"
                />
                <Text style={styles.logUnit}>min</Text>
                <TouchableOpacity style={styles.logBtn} onPress={logPhoneUsage}>
                  <View style={[styles.logBtnGrad, { backgroundColor: Colors.accent }]}>
                    <Text style={[styles.logBtnText, { color: Colors.textInverse }]}>Log</Text>
                  </View>
                </TouchableOpacity>
              </View>
            </GlassCard>

            {phoneChartData.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>7-Day Usage</Text>
                <GlassCard noPadding style={styles.chartCard}>
                  <LineChart
                    data={phoneChartData}
                    width={300} height={160}
                    hideRules isAnimated
                    xAxisThickness={0} yAxisThickness={0}
                    yAxisTextStyle={{ color: Colors.textMuted, fontSize: 10 }}
                    xAxisLabelTextStyle={{ color: Colors.textSecondary, fontSize: 11 }}
                    noOfSections={4}
                    color={Colors.purple}
                    dataPointsColor={Colors.purple}
                    dataPointsRadius={5}
                    thickness={2.5}
                    areaChart
                    startFillColor={Colors.purple}
                    startOpacity={0.25}
                    endOpacity={0.02}
                    backgroundColor="transparent"
                  />
                </GlassCard>
                <View style={styles.chartGoalNote}>
                  <View style={[styles.chartGoalDot, { backgroundColor: Colors.gold }]} />
                  <Text style={styles.chartGoalText}>Goal: {settings.phoneUsageGoalMinutes} min/day</Text>
                </View>
              </>
            )}

            <GlassCard style={{ marginTop: Theme.spacing.sm }}>
              <Text style={styles.tipTitle}>💡 Tips to Reduce Screen Time</Text>
              {PHONE_TIPS.map((tip, i) => (
                <View key={i} style={styles.tipRow}>
                  <Text style={styles.tipBullet}>•</Text>
                  <Text style={styles.tipText}>{tip}</Text>
                </View>
              ))}
            </GlassCard>

            <Text style={styles.sectionTitle}>Track Individual Apps</Text>
            <GlassCard style={{ gap: Theme.spacing.sm }}>
              {(settings.trackedApps ?? []).length === 0 ? (
                <Text style={styles.emptyText}>Add apps you want to track daily (e.g. Instagram)</Text>
              ) : (
                (settings.trackedApps ?? []).map(app => {
                  const appLog = todayLog?.apps.find(a => a.name === app);
                  return (
                    <View key={app} style={styles.trackedAppRow}>
                      <Ionicons name="phone-portrait-outline" size={16} color={Colors.textMuted} />
                      <Text style={styles.trackedAppName}>{app}</Text>
                      {appLog && (
                        <Text style={[styles.trackedAppMins, { color: appLog.minutes > 30 ? Colors.bad : Colors.good }]}>
                          {appLog.minutes} min today
                        </Text>
                      )}
                      <TouchableOpacity onPress={() => removeTrackedApp(app)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                        <Ionicons name="close-circle" size={20} color={Colors.bad} />
                      </TouchableOpacity>
                    </View>
                  );
                })
              )}
              <View style={styles.addAppRow}>
                <TextInput
                  style={[styles.logInput, { flex: 1 }]}
                  value={newAppName}
                  onChangeText={setNewAppName}
                  placeholder="App name (e.g. Instagram)"
                  placeholderTextColor={Colors.textMuted}
                  returnKeyType="done"
                  onSubmitEditing={addTrackedApp}
                />
                <TouchableOpacity style={styles.logBtn} onPress={addTrackedApp}>
                  <View style={[styles.logBtnGrad, { backgroundColor: Colors.accent }]}>
                    <Text style={[styles.logBtnText, { color: Colors.textInverse }]}>Add</Text>
                  </View>
                </TouchableOpacity>
              </View>
            </GlassCard>
          </>
        )}

        {/* ── CALENDAR ── */}
        {activeTab === 'calendar' && (
          <>
            <View style={styles.calStatsRow}>
              <CalStatChip icon="star" label="Perfect" value={`${perfectDays}d`} color={Colors.gold} />
              <CalStatChip icon="trending-up" label="Avg Score" value={`${avgScore}`} color={Colors.accent} />
              <CalStatChip icon="flame" label="Best Run" value={`${bestCalStreak}d`} color={Colors.bad} />
            </View>

            <View style={styles.monthNav}>
              <TouchableOpacity onPress={() => setCurrentMonth(m => subMonths(m, 1))} style={styles.navBtn}>
                <Ionicons name="chevron-back" size={20} color={Colors.text} />
              </TouchableOpacity>
              <Text style={styles.monthLabel}>{format(currentMonth, 'MMMM yyyy')}</Text>
              <TouchableOpacity onPress={() => setCurrentMonth(m => addMonths(m, 1))} style={styles.navBtn}>
                <Ionicons name="chevron-forward" size={20} color={Colors.text} />
              </TouchableOpacity>
            </View>

            <View style={styles.weekRow}>
              {WEEKDAYS.map(w => <Text key={w} style={styles.weekday}>{w}</Text>)}
            </View>

            <View style={styles.calGrid}>
              {cells.map((date, i) => {
                if (!date) return <View key={i} style={styles.calCell} />;
                const dateStr = format(date, 'yyyy-MM-dd');
                const future = isFuture(date) && !isToday(date);
                const todayCell = isToday(date);
                const dayIdx = days.findIndex(d => format(d, 'yyyy-MM-dd') === dateStr);
                const score = dayIdx >= 0 ? monthScores[dayIdx] : null;
                const dotColor = future || score === null ? null
                  : score >= 90 ? Colors.gold
                  : score >= 70 ? Colors.good
                  : score >= 50 ? Colors.accent
                  : Colors.bad;
                return (
                  <TouchableOpacity key={i} style={styles.calCell} onPress={() => setSelectedDate(dateStr)} activeOpacity={0.7}>
                    <View style={[
                      styles.calCellInner,
                      todayCell && styles.calTodayCell,
                      !future && dotColor && !todayCell ? { borderColor: dotColor + '55', borderWidth: 1, backgroundColor: dotColor + '11' } : undefined,
                    ]}>
                      {score !== null && score >= 90 && !future && <Text style={styles.calStar}>⭐</Text>}
                      {(score === null || score < 90) && dotColor && <View style={[styles.calDot, { backgroundColor: dotColor }]} />}
                      <Text style={[styles.calDayNum, todayCell && styles.calTodayNum, future && styles.calFutureNum]}>
                        {format(date, 'd')}
                      </Text>
                      {!future && score !== null && (
                        <Text style={[styles.calScore, { color: dotColor || Colors.textMuted }]}>{score}</Text>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.calLegend}>
              <LegendItem color={Colors.gold} label="⭐ Perfect (90+)" />
              <LegendItem color={Colors.good} label="Great (70+)" />
              <LegendItem color={Colors.accent} label="Good (50+)" />
              <LegendItem color={Colors.bad} label="Needs work (<50)" />
            </View>
          </>
        )}

        <View style={{ height: 100 }} />
      </ScrollView>

      <DayDetailModal date={selectedDate} onClose={() => setSelectedDate(null)} />
    </View>
  );
}

function BreakdownItem({ label, score, max, color }: { label: string; score: number | null; max: number; color: string }) {
  return (
    <View style={styles.breakdownItem}>
      <Text style={[styles.breakdownScore, { color }]}>{score === null ? '—' : score}</Text>
      {score !== null && <Text style={styles.breakdownMax}>/{max}</Text>}
      <Text style={styles.breakdownLabel}>{label}</Text>
    </View>
  );
}

function StatBox({ label, value, icon, color }: { label: string; value: string; icon: any; color: string }) {
  return (
    <GlassCard style={styles.statBox}>
      <View style={[styles.statBoxIcon, { backgroundColor: color + '22' }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={styles.statBoxValue}>{value}</Text>
      <Text style={styles.statBoxLabel}>{label}</Text>
    </GlassCard>
  );
}

function CalStatChip({ icon, label, value, color }: { icon: any; label: string; value: string; color: string }) {
  return (
    <View style={[styles.calStatChip, { borderColor: color + '44' }]}>
      <Ionicons name={icon} size={14} color={color} />
      <Text style={[styles.calStatValue, { color }]}>{value}</Text>
      <Text style={styles.calStatLabel}>{label}</Text>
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

const PHONE_TIPS = [
  'Use grayscale mode to make the screen less appealing',
  'Set App Limits in Screen Time for social media',
  'Enable Downtime for focus periods',
  'Keep your phone out of the bedroom at night',
  'Use Do Not Disturb during meals and work',
];

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { flex: 1 },
  content: { paddingHorizontal: Theme.spacing.md },
  title: { fontSize: Theme.font.xxxl, fontFamily: Theme.fontFamily.display, color: Colors.text, letterSpacing: -1, marginBottom: Theme.spacing.md },
  tabBar: {
    flexDirection: 'row', backgroundColor: Colors.card, borderRadius: Theme.radius.md,
    padding: 4, marginBottom: Theme.spacing.lg, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  tab: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: Theme.radius.sm, flexDirection: 'row', justifyContent: 'center', gap: 4 },
  tabActive: { backgroundColor: Colors.accentGlow },
  tabText: { fontSize: 10, color: Colors.textMuted, fontWeight: '600' },
  tabTextActive: { color: Colors.accent },
  sectionTitle: { fontSize: Theme.font.lg, fontFamily: Theme.fontFamily.displaySemi, color: Colors.text, marginBottom: Theme.spacing.sm, marginTop: Theme.spacing.lg },
  scoreCardFull: { overflow: 'hidden', marginBottom: Theme.spacing.md },
  scoreGradient: { padding: Theme.spacing.lg, alignItems: 'center', gap: Theme.spacing.lg },
  breakdown: { flexDirection: 'row', justifyContent: 'space-around', width: '100%' },
  breakdownItem: { alignItems: 'center' },
  breakdownScore: { fontSize: Theme.font.xxl, fontWeight: '800' },
  breakdownMax: { fontSize: Theme.font.sm, color: Colors.textMuted, marginTop: -4 },
  breakdownLabel: { fontSize: Theme.font.xs, color: Colors.textMuted, marginTop: 2 },
  chartCard: { padding: Theme.spacing.md, alignItems: 'center', overflow: 'hidden' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Theme.spacing.sm, marginTop: Theme.spacing.sm },
  statBox: { width: '47%', alignItems: 'center', gap: 6, paddingVertical: Theme.spacing.md },
  statBoxIcon: { width: 40, height: 40, borderRadius: Theme.radius.full, alignItems: 'center', justifyContent: 'center' },
  statBoxValue: { fontSize: Theme.font.xxl, fontWeight: '800', color: Colors.text },
  statBoxLabel: { fontSize: Theme.font.xs, color: Colors.textMuted, textAlign: 'center' },
  habitRow: { marginBottom: Theme.spacing.sm, gap: Theme.spacing.sm },
  habitRowInner: { flexDirection: 'row', alignItems: 'center', gap: Theme.spacing.sm },
  habitRank: { fontSize: Theme.font.sm, color: Colors.textMuted, fontWeight: '700', width: 24 },
  habitIcon: { fontSize: 22 },
  habitInfo: { flex: 1 },
  habitName: { fontSize: Theme.font.md, fontWeight: '600', color: Colors.text },
  habitCat: { fontSize: Theme.font.xs, color: Colors.textMuted },
  streakBar: { height: 4, backgroundColor: 'rgba(245,233,216,0.06)', borderRadius: Theme.radius.full, overflow: 'hidden' },
  streakFill: { height: '100%', borderRadius: Theme.radius.full },
  dotRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: Theme.spacing.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  dotToday: { borderWidth: 1.5, borderColor: 'rgba(245,233,216,0.4)' },
  dotLabel: { fontSize: 9, color: Colors.textMuted, marginLeft: 4, fontWeight: '600' },
  emptyText: { fontSize: Theme.font.sm, color: Colors.textMuted, textAlign: 'center', padding: Theme.spacing.lg },
  phoneGoalCard: { gap: Theme.spacing.md },
  phoneGoalHeader: { flexDirection: 'row', alignItems: 'center', gap: Theme.spacing.md },
  phoneGoalTitle: { fontSize: Theme.font.sm, color: Colors.textSecondary, fontWeight: '500' },
  phoneGoalValue: { fontSize: Theme.font.lg, fontWeight: '700', color: Colors.text },
  scoreCircle: { borderRadius: Theme.radius.full, paddingHorizontal: 12, paddingVertical: 6 },
  scoreCircleText: { fontSize: Theme.font.md, fontWeight: '700' },
  todayUsage: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: Theme.spacing.sm, borderTopWidth: 1, borderTopColor: Colors.cardBorder },
  todayUsageLabel: { fontSize: Theme.font.sm, color: Colors.textSecondary },
  todayUsageValue: { fontSize: Theme.font.md, fontWeight: '700' },
  logLabel: { fontSize: Theme.font.sm, color: Colors.textSecondary, marginBottom: Theme.spacing.md, lineHeight: 18 },
  logSubLabel: { fontSize: 11, fontWeight: '700', color: Colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 },
  logRow: { flexDirection: 'row', alignItems: 'center', gap: Theme.spacing.sm },
  logInput: {
    flex: 1, backgroundColor: Colors.background, borderRadius: Theme.radius.md, borderWidth: 1,
    borderColor: Colors.cardBorder, color: Colors.text, fontSize: Theme.font.lg, fontWeight: '700',
    padding: Theme.spacing.md, textAlign: 'center',
  },
  logUnit: { fontSize: Theme.font.sm, color: Colors.textSecondary },
  logBtn: { borderRadius: Theme.radius.md, overflow: 'hidden' },
  logBtnGrad: { paddingHorizontal: 20, paddingVertical: 14, borderRadius: Theme.radius.md },
  logBtnText: { fontSize: Theme.font.md, color: Colors.white, fontWeight: '700' },
  datePill: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: Theme.radius.full, marginRight: 8, backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.cardBorder },
  datePillActive: { borderColor: Colors.accent, backgroundColor: Colors.accentGlow },
  datePillText: { fontSize: Theme.font.sm, color: Colors.textSecondary, fontWeight: '600' },
  datePillTextActive: { color: Colors.accent },
  tipTitle: { fontSize: Theme.font.md, fontWeight: '700', color: Colors.text, marginBottom: Theme.spacing.sm },
  tipRow: { flexDirection: 'row', gap: 8, marginBottom: 6 },
  tipBullet: { color: Colors.accent, fontSize: Theme.font.md },
  tipText: { flex: 1, fontSize: Theme.font.sm, color: Colors.textSecondary, lineHeight: 18 },
  calStatsRow: { flexDirection: 'row', gap: Theme.spacing.sm, marginBottom: Theme.spacing.md },
  calStatChip: { flex: 1, alignItems: 'center', gap: 3, backgroundColor: Colors.card, borderRadius: Theme.radius.md, padding: Theme.spacing.sm, borderWidth: 1 },
  calStatValue: { fontSize: Theme.font.xl, fontWeight: '800' },
  calStatLabel: { fontSize: 10, color: Colors.textMuted, textAlign: 'center' },
  monthNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: Theme.spacing.md },
  navBtn: { width: 36, height: 36, borderRadius: Theme.radius.full, backgroundColor: Colors.card, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Colors.cardBorder },
  monthLabel: { fontSize: Theme.font.xl, fontFamily: Theme.fontFamily.displaySemi, color: Colors.text },
  weekRow: { flexDirection: 'row', marginBottom: 4 },
  weekday: { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '700', color: Colors.textMuted, textTransform: 'uppercase' },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calCell: { width: `${100 / 7}%`, aspectRatio: 1, padding: 2 },
  calCellInner: { flex: 1, borderRadius: Theme.radius.sm, backgroundColor: Colors.card, alignItems: 'center', justifyContent: 'center', gap: 1, position: 'relative' },
  calTodayCell: { backgroundColor: Colors.accentGlow, borderWidth: 1, borderColor: Colors.accent },
  calStar: { position: 'absolute', top: 1, right: 1, fontSize: 8 },
  calDot: { width: 5, height: 5, borderRadius: 3 },
  calDayNum: { fontSize: 13, fontWeight: '600', color: Colors.text },
  calTodayNum: { color: Colors.accent, fontWeight: '800' },
  calFutureNum: { color: Colors.textMuted },
  calScore: { fontSize: 9, fontWeight: '700' },
  calLegend: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: Theme.spacing.lg, padding: Theme.spacing.md, backgroundColor: Colors.card, borderRadius: Theme.radius.md, borderWidth: 1, borderColor: Colors.cardBorder },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: Theme.font.xs, color: Colors.textSecondary },
  chartGoalNote: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, paddingHorizontal: 4 },
  chartGoalDot: { width: 8, height: 8, borderRadius: 4 },
  chartGoalText: { fontSize: Theme.font.xs, color: Colors.textMuted },
  trackedAppRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  trackedAppName: { flex: 1, fontSize: Theme.font.sm, color: Colors.text, fontWeight: '500' },
  trackedAppMins: { fontSize: Theme.font.xs, fontWeight: '600' },
  addAppRow: { flexDirection: 'row', alignItems: 'center', gap: Theme.spacing.sm, marginTop: 4 },

  // Mood tab
  moodLegendRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    backgroundColor: Colors.card, borderRadius: Theme.radius.md,
    borderWidth: 1, borderColor: Colors.cardBorder,
    padding: Theme.spacing.sm, marginTop: Theme.spacing.sm,
  },
  moodLegendItem: { alignItems: 'center', gap: 3, flex: 1 },
  moodLegendDot: { width: 10, height: 10, borderRadius: 5 },
  moodLegendText: { fontSize: 14 },
  moodLegendLabel: { fontSize: 9, color: Colors.textMuted, fontWeight: '600' },
  moodNoteCard: { marginBottom: Theme.spacing.sm, gap: Theme.spacing.sm },
  moodNoteHeader: { flexDirection: 'row', alignItems: 'center', gap: Theme.spacing.sm },
  moodNoteEmoji: { fontSize: 28 },
  moodNoteLevel: { fontSize: Theme.font.md, fontWeight: '700' },
  moodNoteDate: { fontSize: Theme.font.xs, color: Colors.textMuted, marginTop: 2 },
  moodNoteText: { fontSize: Theme.font.sm, color: Colors.textSecondary, lineHeight: 20, fontStyle: 'italic' },
});
