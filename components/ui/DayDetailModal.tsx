import React, { useState } from 'react';
import {
  View, Text, Modal, ScrollView, TouchableOpacity, StyleSheet, TextInput, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';
import { parseKey, todayKey } from '../../domain/dates';
import { habitCountOnDate, hasSlipped, isHabitDoneOnDate } from '../../domain/habits';
import { scoreDay } from '../../domain/scoring';
import { isTodoDoneOnDate, tasksForDay } from '../../domain/todos';
import { Colors } from '../../constants/colors';
import { Theme } from '../../constants/theme';
import { useHabitsStore } from '../../store/habitsStore';
import { useTodosStore } from '../../store/todosStore';
import { usePhoneUsageStore } from '../../store/phoneUsageStore';
import { useSettingsStore } from '../../store/settingsStore';
import { ScoreRing } from './ScoreRing';

interface DayDetailModalProps {
  date: string | null; // YYYY-MM-DD
  onClose: () => void;
}

export function DayDetailModal({ date, onClose }: DayDetailModalProps) {
  const { habits, toggleCompletionForDate, logHabitCount } = useHabitsStore();
  const { todos, toggleTodo, toggleTodoForDate } = useTodosStore();
  const { getLogForDate, logUsage, logAppUsage } = usePhoneUsageStore();
  const { settings } = useSettingsStore();

  const [countEditId, setCountEditId] = useState<string | null>(null);
  const [countInput, setCountInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [editingPhone, setEditingPhone] = useState(false);
  const [appInputs, setAppInputs] = useState<Record<string, string>>({});

  if (!date) return null;

  const today = todayKey();
  const isToday = date === today;
  const isPast = date < today;
  const isFuture = date > today;
  const canEdit = isToday || isPast;

  const activeHabits = habits.filter(h => h.isActive);
  const dayTasks = tasksForDay(todos, date, today);
  const phoneLog = getLogForDate(date);
  const dayScore = scoreDay({
    habits,
    todos,
    phoneLog,
    goalMinutes: settings.phoneUsageGoalMinutes,
    date,
    today,
  });
  const total = dayScore.total ?? 0;
  const isPerfect = dayScore.total !== null && dayScore.total >= 90;

  const dateLabel = format(parseKey(date), 'EEEE, MMMM d, yyyy');

  const handleCountSave = (habitId: string) => {
    const n = parseInt(countInput, 10);
    if (!isNaN(n) && n >= 0) logHabitCount(habitId, n, date);
    setCountEditId(null);
    setCountInput('');
  };

  const handleSavePhone = () => {
    if (!phoneInput.trim()) { setEditingPhone(false); return; }
    const mins = parseInt(phoneInput, 10);
    if (isNaN(mins) || mins < 0) return;
    logUsage(date, mins);
    setPhoneInput('');
    setEditingPhone(false);
  };

  const handleSaveApp = (appName: string) => {
    const mins = parseInt(appInputs[appName] || '0', 10);
    if (!isNaN(mins) && mins >= 0) logAppUsage(date, appName, mins);
    setAppInputs(prev => { const n = { ...prev }; delete n[appName]; return n; });
  };

  return (
    <Modal visible={!!date} animationType="slide" presentationStyle="pageSheet">
      <View style={styles.container}>
        <View style={[styles.header, { borderBottomColor: isPerfect ? Colors.gold : Colors.accent }]}>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={22} color={Colors.text} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.headerDate}>{dateLabel}</Text>
            {isPerfect && <Text style={styles.perfectBadge}>⭐ Perfect Day!</Text>}
            {isToday && !isPerfect && <Text style={styles.todayLabel}>Today</Text>}
          </View>
          {isFuture && <Text style={styles.futureLabel}>Future</Text>}
        </View>

        <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {/* Score */}
          {!isFuture && (
            <View style={styles.scoreRow}>
              <ScoreRing score={total} size={120} label="Day Score" />
              <View style={styles.scoreBreakdown}>
                <ScoreBreakItem label="Habits" value={dayScore.habits.included ? dayScore.habits.earned : null} max={dayScore.habits.max} color={Colors.good} />
                <ScoreBreakItem label="Tasks" value={dayScore.tasks.included ? dayScore.tasks.earned : null} max={dayScore.tasks.max} color={Colors.accent} />
                <ScoreBreakItem label="Screen" value={dayScore.screen.included ? dayScore.screen.earned : null} max={dayScore.screen.max} color={Colors.purple} />
              </View>
            </View>
          )}

          {/* Daily Tasks */}
          {!isFuture && (
            <>
              <SectionTitle title="Tasks" />
              {dayTasks.length === 0 ? (
                <EmptyHint text="No tasks for this day" />
              ) : (
                dayTasks.map(todo => {
                  const done = isTodoDoneOnDate(todo, date);
                  const priorityColor = todo.priority === 'high' ? Colors.bad
                    : todo.priority === 'medium' ? Colors.gold : Colors.textMuted;
                  return (
                    <TouchableOpacity
                      key={todo.id}
                      style={[styles.todoRow, done && styles.rowDone]}
                      onPress={() => {
                        if (!canEdit) return;
                        if (todo.type === 'daily') toggleTodoForDate(todo.id, date);
                        else if (isToday) toggleTodo(todo.id);
                      }}
                      disabled={isFuture || (todo.type !== 'daily' && !isToday)}
                      activeOpacity={0.7}
                    >
                      <View style={[styles.priorityBar, { backgroundColor: priorityColor }]} />
                      <View style={styles.todoInfo}>
                        <Text style={[styles.todoTitle, done && styles.textDone]}>{todo.title}</Text>
                        <Text style={styles.todoSub}>{todo.priority} priority</Text>
                      </View>
                      <View style={[styles.checkCircle, done && { backgroundColor: Colors.accent }]}>
                        <Ionicons name={done ? 'checkmark' : 'ellipse-outline'} size={16} color={done ? Colors.white : Colors.textMuted} />
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </>
          )}

          {/* Habits */}
          {!isFuture && (
            <>
              <SectionTitle title="Habits" />
              {activeHabits.length === 0 ? (
                <EmptyHint text="No habits set up yet" />
              ) : (
                activeHabits.map(h => {
                  const countVal = h.completionMode === 'count' ? habitCountOnDate(h, date) : null;
                  const succeeded = isHabitDoneOnDate(h, date);
                  const slipped = hasSlipped(h, date);
                  const catColor = Colors.categoryColors[h.category] || Colors.accent;
                  const isEditing = countEditId === h.id;

                  return (
                    <View key={h.id} style={[styles.habitRow, h.type !== 'bad' && succeeded && styles.rowDone]}>
                      <View style={[styles.habitColorBar, { backgroundColor: catColor }]} />
                      <Text style={styles.habitIcon}>{h.icon}</Text>
                      <View style={styles.habitInfo}>
                        <Text style={[styles.habitName, h.type !== 'bad' && succeeded && styles.textDone]}>{h.name}</Text>
                        {h.completionMode === 'count' && h.type !== 'bad'
                          ? <Text style={styles.habitCount}>{countVal}/{h.targetCount || 1} {h.unit || 'times'}</Text>
                          : h.type === 'bad'
                          ? <Text style={[styles.habitSub, slipped && { color: Colors.bad }]}>
                              {slipped ? 'Failed today' : 'Resisting'}
                            </Text>
                          : null
                        }
                      </View>

                      {h.completionMode === 'count' && canEdit ? (
                        isEditing ? (
                          <View style={styles.countEditRow}>
                            <TextInput
                              style={styles.countInput}
                              value={countInput}
                              onChangeText={setCountInput}
                              keyboardType="numeric"
                              autoFocus
                              onSubmitEditing={() => handleCountSave(h.id)}
                              onBlur={() => handleCountSave(h.id)}
                              selectTextOnFocus
                            />
                            <TouchableOpacity style={styles.countSaveBtn} onPress={() => handleCountSave(h.id)}>
                              <Ionicons name="checkmark" size={16} color={Colors.white} />
                            </TouchableOpacity>
                          </View>
                        ) : (
                          <TouchableOpacity
                            style={[styles.checkCircle, succeeded && { backgroundColor: Colors.good }]}
                            onPress={() => { setCountEditId(h.id); setCountInput(countVal?.toString() ?? '0'); }}
                          >
                            <Ionicons name={succeeded ? 'checkmark' : 'create-outline'} size={16} color={succeeded ? Colors.white : Colors.textMuted} />
                          </TouchableOpacity>
                        )
                      ) : h.type === 'bad' ? (
                        <TouchableOpacity
                          style={[styles.checkCircle, slipped
                            ? { backgroundColor: Colors.bad }
                            : { backgroundColor: Colors.good + '33' }
                          ]}
                          onPress={() => canEdit ? toggleCompletionForDate(h.id, date) : undefined}
                          disabled={isFuture}
                        >
                          <Ionicons
                            name={slipped ? 'close' : 'shield-checkmark-outline'}
                            size={16}
                            color={slipped ? Colors.white : Colors.good}
                          />
                        </TouchableOpacity>
                      ) : (
                        <TouchableOpacity
                          style={[styles.checkCircle, succeeded && { backgroundColor: Colors.good }]}
                          onPress={() => canEdit ? toggleCompletionForDate(h.id, date) : undefined}
                          disabled={isFuture}
                        >
                          <Ionicons name={succeeded ? 'checkmark' : 'ellipse-outline'} size={16} color={succeeded ? Colors.white : Colors.textMuted} />
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })
              )}
            </>
          )}

          {/* Screen Time */}
          {!isFuture && (
            <>
              <SectionTitle title="Screen Time" />
              <View style={styles.phoneCard}>
                <Ionicons name="phone-portrait-outline" size={20} color={Colors.purple} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.phoneValue}>
                    {phoneLog ? `${phoneLog.totalMinutes} min` : 'Not logged'}
                  </Text>
                  {phoneLog && phoneLog.totalMinutes > settings.phoneUsageGoalMinutes && (
                    <Text style={styles.phoneOver}>
                      +{phoneLog.totalMinutes - settings.phoneUsageGoalMinutes} min over goal
                    </Text>
                  )}
                </View>
                <Text style={styles.phoneGoal}>Goal: {settings.phoneUsageGoalMinutes} min</Text>
              </View>

              {canEdit && (
                editingPhone ? (
                  <View style={styles.phoneInputRow}>
                    <TextInput
                      style={styles.phoneInput}
                      value={phoneInput}
                      onChangeText={setPhoneInput}
                      placeholder={phoneLog ? phoneLog.totalMinutes.toString() : '0'}
                      placeholderTextColor={Colors.textMuted}
                      keyboardType="numeric"
                      autoFocus
                      returnKeyType="done"
                      onSubmitEditing={handleSavePhone}
                      onBlur={handleSavePhone}
                      selectTextOnFocus
                    />
                    <Text style={styles.unit}>min</Text>
                    <TouchableOpacity style={styles.saveBtn} onPress={handleSavePhone}>
                      <Ionicons name="checkmark" size={16} color={Colors.white} />
                      <Text style={styles.saveBtnText}>Save</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={styles.phoneEditBtn}
                    onPress={() => {
                      setPhoneInput(phoneLog ? phoneLog.totalMinutes.toString() : '');
                      setEditingPhone(true);
                    }}
                  >
                    <Ionicons name="pencil-outline" size={14} color={Colors.accent} />
                    <Text style={styles.phoneEditText}>
                      {phoneLog ? 'Edit screen time' : 'Log screen time'}
                    </Text>
                  </TouchableOpacity>
                )
              )}

              {/* Per-app tracking */}
              {settings.trackedApps.length > 0 && (
                <>
                  <Text style={styles.appSectionLabel}>App Breakdown</Text>
                  {settings.trackedApps.map(appName => {
                    const appLog = phoneLog?.apps.find(a => a.name === appName);
                    const isEditing = appName in appInputs;
                    return (
                      <View key={appName} style={styles.appRow}>
                        <Ionicons name="apps-outline" size={16} color={Colors.textMuted} />
                        <Text style={styles.appName}>{appName}</Text>
                        {isEditing ? (
                          <>
                            <TextInput
                              style={styles.appInput}
                              value={appInputs[appName]}
                              onChangeText={v => setAppInputs(p => ({ ...p, [appName]: v }))}
                              keyboardType="numeric"
                              autoFocus
                              returnKeyType="done"
                              onSubmitEditing={() => handleSaveApp(appName)}
                              onBlur={() => handleSaveApp(appName)}
                              selectTextOnFocus
                            />
                            <Text style={styles.unit}>min</Text>
                            <TouchableOpacity style={styles.appSaveBtn} onPress={() => handleSaveApp(appName)}>
                              <Ionicons name="checkmark" size={14} color={Colors.white} />
                            </TouchableOpacity>
                          </>
                        ) : (
                          <>
                            <Text style={[styles.appLogged, appLog && appLog.minutes > 0 ? { color: Colors.text } : {}]}>
                              {appLog ? `${appLog.minutes} min` : '—'}
                            </Text>
                            {canEdit && (
                              <TouchableOpacity
                                style={styles.appEditBtn}
                                onPress={() => setAppInputs(p => ({ ...p, [appName]: appLog?.minutes.toString() ?? '' }))}
                              >
                                <Ionicons name="pencil-outline" size={14} color={Colors.accent} />
                              </TouchableOpacity>
                            )}
                          </>
                        )}
                      </View>
                    );
                  })}
                </>
              )}
            </>
          )}

          {isFuture && (
            <View style={styles.futurePlaceholder}>
              <Text style={styles.futureEmoji}>🔮</Text>
              <Text style={styles.futureText}>This day hasn't happened yet.</Text>
            </View>
          )}

          <View style={{ height: 80 }} />
        </ScrollView>
      </View>
    </Modal>
  );
}

function SectionTitle({ title }: { title: string }) {
  return (
    <View style={styles.sectionTitleRow}>
      <View style={styles.sectionTitleAccent} />
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
  );
}

function ScoreBreakItem({ label, value, max, color }: { label: string; value: number | null; max: number; color: string }) {
  return (
    <View style={styles.breakItem}>
      <Text style={[styles.breakValue, { color }]}>{value === null ? '—' : value}</Text>
      {value !== null && <Text style={styles.breakMax}>/{max}</Text>}
      <Text style={styles.breakLabel}>{label}</Text>
    </View>
  );
}

function EmptyHint({ text }: { text: string }) {
  return <Text style={styles.emptyHint}>{text}</Text>;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row', alignItems: 'center', padding: Theme.spacing.md,
    paddingTop: Theme.spacing.lg, paddingBottom: Theme.spacing.lg,
    backgroundColor: Colors.card,
    borderBottomWidth: 3, gap: 12,
  },
  closeBtn: {
    width: 36, height: 36, borderRadius: Theme.radius.full,
    backgroundColor: Colors.card, alignItems: 'center', justifyContent: 'center',
  },
  headerCenter: { flex: 1 },
  headerDate: { fontSize: Theme.font.md, fontFamily: Theme.fontFamily.displaySemi, color: Colors.text },
  perfectBadge: { fontSize: Theme.font.sm, color: Colors.gold, marginTop: 2, fontWeight: '600' },
  todayLabel: { fontSize: Theme.font.xs, color: Colors.accent, marginTop: 2, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  futureLabel: { fontSize: Theme.font.sm, color: Colors.textMuted },
  scroll: { flex: 1, padding: Theme.spacing.md },
  scoreRow: {
    flexDirection: 'row', alignItems: 'center', gap: Theme.spacing.lg,
    backgroundColor: Colors.card, borderRadius: Theme.radius.lg, padding: Theme.spacing.lg,
    borderWidth: 1, borderColor: Colors.cardBorder, marginBottom: Theme.spacing.lg,
  },
  scoreBreakdown: { flex: 1, gap: Theme.spacing.sm },
  breakItem: { flexDirection: 'row', alignItems: 'baseline', gap: 3 },
  breakValue: { fontSize: Theme.font.xl, fontWeight: '800' },
  breakMax: { fontSize: Theme.font.sm, color: Colors.textMuted },
  breakLabel: { fontSize: Theme.font.sm, color: Colors.textSecondary, marginLeft: 4 },
  sectionTitleRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginBottom: Theme.spacing.sm, marginTop: Theme.spacing.lg,
  },
  sectionTitleAccent: {
    width: 3, height: 14, borderRadius: 2, backgroundColor: Colors.accent,
  },
  sectionTitle: {
    fontSize: 11, fontWeight: '700', color: Colors.textMuted, textTransform: 'uppercase',
    letterSpacing: 1,
  },
  // Shared row pattern
  todoRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.card,
    borderRadius: Theme.radius.md, borderWidth: 1, borderColor: Colors.cardBorder,
    marginBottom: 6, overflow: 'hidden', minHeight: 52,
  },
  habitRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.card,
    borderRadius: Theme.radius.md, borderWidth: 1, borderColor: Colors.cardBorder,
    marginBottom: 6, overflow: 'hidden', minHeight: 56,
  },
  rowDone: { opacity: 0.6 },
  priorityBar: { width: 4, alignSelf: 'stretch' },
  habitColorBar: { width: 4, alignSelf: 'stretch' },
  habitIcon: { fontSize: 20, paddingHorizontal: 10 },
  todoInfo: { flex: 1, paddingVertical: 10, paddingLeft: 10 },
  habitInfo: { flex: 1, paddingVertical: 10 },
  todoTitle: { fontSize: Theme.font.md, fontWeight: '600', color: Colors.text },
  habitName: { fontSize: Theme.font.md, fontWeight: '600', color: Colors.text },
  textDone: { textDecorationLine: 'line-through', color: Colors.textMuted },
  todoSub: { fontSize: Theme.font.xs, color: Colors.textMuted, marginTop: 2, textTransform: 'capitalize' },
  habitSub: { fontSize: Theme.font.xs, color: Colors.textMuted, marginTop: 2 },
  habitCount: { fontSize: Theme.font.xs, color: Colors.accent, marginTop: 2, fontWeight: '600' },
  checkCircle: {
    width: 32, height: 32, borderRadius: Theme.radius.full,
    backgroundColor: 'rgba(245,233,216,0.06)', alignItems: 'center', justifyContent: 'center',
    marginRight: Theme.spacing.md,
  },
  // Count editing
  countEditRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginRight: Theme.spacing.sm },
  countInput: {
    width: 52, backgroundColor: Colors.background, borderRadius: Theme.radius.sm,
    borderWidth: 1, borderColor: Colors.accent, color: Colors.text,
    fontSize: Theme.font.md, fontWeight: '700', textAlign: 'center', padding: 4,
  },
  countSaveBtn: {
    width: 28, height: 28, borderRadius: Theme.radius.full,
    backgroundColor: Colors.accent, alignItems: 'center', justifyContent: 'center',
  },
  // Phone
  phoneCard: {
    flexDirection: 'row', alignItems: 'center', gap: Theme.spacing.md,
    backgroundColor: Colors.card, borderRadius: Theme.radius.md, padding: Theme.spacing.md,
    borderWidth: 1, borderColor: Colors.cardBorder,
  },
  phoneValue: { fontSize: Theme.font.lg, fontWeight: '700', color: Colors.text },
  phoneOver: { fontSize: Theme.font.xs, color: Colors.bad, marginTop: 2 },
  phoneGoal: { fontSize: Theme.font.xs, color: Colors.textMuted },
  phoneEditBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    marginTop: 10, paddingVertical: 8, paddingHorizontal: 12,
    backgroundColor: Colors.accentGlow, borderRadius: Theme.radius.md,
    borderWidth: 1, borderColor: Colors.accent + '44', alignSelf: 'flex-start',
  },
  phoneEditText: { fontSize: Theme.font.sm, color: Colors.accent, fontWeight: '600' },
  phoneInputRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  phoneInput: {
    flex: 1, backgroundColor: Colors.background, borderRadius: Theme.radius.md,
    borderWidth: 1, borderColor: Colors.cardBorder, color: Colors.text,
    fontSize: Theme.font.lg, fontWeight: '700', padding: Theme.spacing.sm, textAlign: 'center',
  },
  unit: { fontSize: Theme.font.sm, color: Colors.textSecondary },
  saveBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: Colors.accent, borderRadius: Theme.radius.md,
    paddingHorizontal: 14, paddingVertical: 10,
  },
  saveBtnText: { fontSize: Theme.font.sm, color: Colors.white, fontWeight: '700' },
  // App tracking
  appSectionLabel: {
    fontSize: 11, fontWeight: '700', color: Colors.textMuted, textTransform: 'uppercase',
    letterSpacing: 0.8, marginTop: Theme.spacing.md, marginBottom: 6,
  },
  appRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: Colors.card, borderRadius: Theme.radius.md,
    borderWidth: 1, borderColor: Colors.cardBorder, padding: Theme.spacing.sm,
    marginBottom: 6,
  },
  appName: { flex: 1, fontSize: Theme.font.sm, color: Colors.text, fontWeight: '600' },
  appLogged: { fontSize: Theme.font.sm, color: Colors.textMuted, minWidth: 44, textAlign: 'right' },
  appInput: {
    width: 52, backgroundColor: Colors.background, borderRadius: Theme.radius.sm,
    borderWidth: 1, borderColor: Colors.cardBorder, color: Colors.text,
    fontSize: Theme.font.sm, fontWeight: '700', textAlign: 'center', padding: 4,
  },
  appSaveBtn: {
    width: 28, height: 28, borderRadius: Theme.radius.full,
    backgroundColor: Colors.accent, alignItems: 'center', justifyContent: 'center',
  },
  appEditBtn: {
    width: 28, height: 28, borderRadius: Theme.radius.full,
    backgroundColor: Colors.accentGlow, alignItems: 'center', justifyContent: 'center',
  },
  // Future placeholder
  futurePlaceholder: { alignItems: 'center', paddingTop: 60, gap: Theme.spacing.md },
  futureEmoji: { fontSize: 56 },
  futureText: { fontSize: Theme.font.md, color: Colors.textSecondary },
  emptyHint: { fontSize: Theme.font.sm, color: Colors.textMuted, padding: Theme.spacing.md },
});
