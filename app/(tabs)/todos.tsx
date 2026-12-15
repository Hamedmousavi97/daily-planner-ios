import React, { useState, useMemo } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, SectionList, ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { todayKey } from '../../domain/dates';
import * as Haptics from 'expo-haptics';

import { Colors } from '../../constants/colors';
import { Theme } from '../../constants/theme';
import { TodoItem } from '../../components/todos/TodoItem';
import { AddTodoModal } from '../../components/todos/AddTodoModal';
import { SwipeableRow } from '../../components/ui/SwipeableRow';
import { Celebration } from '../../components/ui/Celebration';
import { ScreenBackdrop } from '../../components/ui/ScreenBackdrop';
import { useTodosStore } from '../../store/todosStore';
import { Todo } from '../../types';
import { showActionSheet } from '../../utils/actionSheet';
import { useCelebrateOnComplete } from '../../utils/useCelebrate';

type Filter = 'all' | 'daily' | 'one-time' | 'history';

export default function TodosScreen() {
  const insets = useSafeAreaInsets();
  const today = todayKey();
  const { todos, deleteTodo, toggleTodo, getTodayTodos, getUpcomingTodos, getCompletionHistory } = useTodosStore();
  const [filter, setFilter] = useState<Filter>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editTodo, setEditTodo] = useState<Todo | undefined>(undefined);
  const [completedCollapsed, setCompletedCollapsed] = useState(false);

  const todayTodos = getTodayTodos();
  const upcoming = (filter === 'all' || filter === 'one-time') ? getUpcomingTodos() : [];

  const filtered = filter === 'history' ? [] : todayTodos.filter(t => {
    if (filter === 'all') return true;
    return t.type === filter;
  });

  const pending = filtered.filter(t =>
    t.type === 'daily' ? !t.completedDates.includes(today) : !t.completed
  );
  const done = filtered.filter(t =>
    t.type === 'daily' ? t.completedDates.includes(today) : t.completed
  );

  const history = useMemo(
    () => filter === 'history' ? getCompletionHistory(14) : [],
    [filter, todos]
  );

  const allDone = filter !== 'history' && pending.length === 0 && done.length > 0;
  const allDonePulse = useCelebrateOnComplete(allDone);

  const openEdit = (todo: Todo) => {
    setEditTodo(todo);
    setShowAddModal(true);
  };

  const handleLongPress = (todo: Todo) => {
    const isDone = todo.type === 'daily' ? todo.completedDates.includes(today) : todo.completed;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    showActionSheet(todo.title, 'What would you like to do?', [
      { label: 'Edit', onPress: () => openEdit(todo) },
      { label: isDone ? 'Mark Incomplete' : 'Mark Complete', onPress: () => toggleTodo(todo.id) },
      {
        label: 'Delete',
        destructive: true,
        onPress: () =>
          showActionSheet('Delete Task', `Delete "${todo.title}"?`, [
            { label: 'Delete', destructive: true, onPress: () => deleteTodo(todo.id) },
          ]),
      },
    ]);
  };

  const isEmpty = filter !== 'history' && filtered.length === 0 && upcoming.length === 0;

  return (
    <View style={styles.container}>
      <ScreenBackdrop />

      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View>
          <Text style={styles.title}>Tasks</Text>
          <Text style={styles.subtitle}>
            {filter === 'history'
              ? `${history.reduce((acc, g) => acc + g.todos.length, 0)} completed in 14 days`
              : `${pending.length} pending · ${done.length} done`}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => { setEditTodo(undefined); setShowAddModal(true); }}
        >
          <View style={[styles.addBtnGrad, { backgroundColor: Colors.accent }]}>
            <Ionicons name="add" size={24} color={Colors.textInverse} />
          </View>
        </TouchableOpacity>
      </View>

      {/* Filter pills */}
      <ScrollView
        horizontal
        style={styles.pillsScroll}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.pillsRow}
      >
        <FilterPill label="All" count={todayTodos.length + getUpcomingTodos().length} active={filter === 'all'} onPress={() => setFilter('all')} />
        <FilterPill label="Daily" count={todayTodos.filter(t => t.type === 'daily').length} active={filter === 'daily'} onPress={() => setFilter('daily')} />
        <FilterPill label="One-time" count={todayTodos.filter(t => t.type === 'one-time').length + getUpcomingTodos().length} active={filter === 'one-time'} onPress={() => setFilter('one-time')} />
        <FilterPill
          label="History"
          count={history.reduce((acc, g) => acc + g.todos.length, 0)}
          active={filter === 'history'}
          onPress={() => setFilter('history')}
          accentColor={Colors.purple}
        />
      </ScrollView>

      {/* Progress bar */}
      {filter !== 'history' && filtered.length > 0 && (
        <View style={styles.progressSection}>
          <View style={styles.progressBar}>
            <View
              style={[styles.progressFill, {
                width: `${(done.length / filtered.length) * 100}%`,
                backgroundColor: done.length === filtered.length ? Colors.good : Colors.accent,
              }]}
            />
          </View>
          <Text style={styles.progressText}>
            {done.length}/{filtered.length} · {Math.round((done.length / filtered.length) * 100)}%
          </Text>
        </View>
      )}

      {/* All-done celebration */}
      {allDone && (
        <View style={styles.allDoneBanner}>
          <Text style={styles.allDoneText}>All tasks done for today</Text>
          <Celebration trigger={allDonePulse} />
        </View>
      )}

      {/* ── Today's list ── */}
      {filter !== 'history' && (
        <>
          {isEmpty ? (
            <View style={styles.empty}>
              <Text style={styles.emptyIcon}>✅</Text>
              <Text style={styles.emptyTitle}>All clear!</Text>
              <Text style={styles.emptyDesc}>
                {filter === 'all' ? 'No tasks for today. Add something!' : `No ${filter} tasks.`}
              </Text>
              <TouchableOpacity style={styles.emptyBtn} onPress={() => { setEditTodo(undefined); setShowAddModal(true); }}>
                <Text style={styles.emptyBtnText}>Add Task</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <SectionList
              sections={[
                ...(pending.length > 0 ? [{ title: `Pending (${pending.length})`, data: pending, key: 'pending' }] : []),
                ...(upcoming.length > 0 ? [{ title: `Later (${upcoming.length})`, data: upcoming, key: 'later' }] : []),
                ...(done.length > 0 ? [{ title: `Completed (${done.length})`, data: done, key: 'done' }] : []),
              ]}
              keyExtractor={item => item.id}
              contentContainerStyle={styles.list}
              showsVerticalScrollIndicator={false}
              renderSectionHeader={({ section }) => (
                <TouchableOpacity
                  style={styles.sectionHeaderRow}
                  onPress={() => section.key === 'done' && setCompletedCollapsed(v => !v)}
                  activeOpacity={section.key === 'done' ? 0.7 : 1}
                >
                  <Text style={styles.sectionHeader}>{section.title}</Text>
                  {section.key === 'done' && (
                    <Ionicons
                      name={completedCollapsed ? 'chevron-down' : 'chevron-up'}
                      size={14}
                      color={Colors.textMuted}
                    />
                  )}
                </TouchableOpacity>
              )}
              renderItem={({ item, section }) =>
                section.key === 'done' && completedCollapsed ? null : (
                  <SwipeableRow
                    onComplete={section.key !== 'done' ? () => toggleTodo(item.id) : undefined}
                    completeIcon="checkmark"
                    onDelete={() => deleteTodo(item.id)}
                  >
                    <TodoItem
                      todo={item}
                      onLongPress={() => handleLongPress(item)}
                      onEdit={() => openEdit(item)}
                    />
                  </SwipeableRow>
                )
              }
              ListFooterComponent={<View style={{ height: 100 }} />}
            />
          )}
        </>
      )}

      {/* ── History list ── */}
      {filter === 'history' && (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.list}
        >
          {history.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyIcon}>📋</Text>
              <Text style={styles.emptyTitle}>No history yet</Text>
              <Text style={styles.emptyDesc}>Completed tasks from the past 14 days appear here.</Text>
            </View>
          ) : (
            history.map(group => (
              <View key={group.date}>
                <View style={styles.historyDateRow}>
                  <View style={styles.historyDateLine} />
                  <Text style={styles.historyDateLabel}>{group.label}</Text>
                  <View style={styles.historyDateLine} />
                </View>
                {group.todos.map(t => (
                  <HistoryItem key={t.id} todo={t} />
                ))}
              </View>
            ))
          )}
          <View style={{ height: 100 }} />
        </ScrollView>
      )}

      <AddTodoModal
        key={editTodo?.id ?? 'new'}
        visible={showAddModal}
        onClose={() => { setShowAddModal(false); setEditTodo(undefined); }}
        editTodo={editTodo}
      />
    </View>
  );
}

function FilterPill({
  label, count, active, onPress, accentColor,
}: {
  label: string; count: number; active: boolean; onPress: () => void; accentColor?: string;
}) {
  const color = accentColor ?? Colors.accent;
  return (
    <TouchableOpacity
      style={[styles.pill, active && { borderColor: color, backgroundColor: color + '33' }]}
      onPress={onPress}
    >
      <Text style={[styles.pillText, active && { color }]}>{label}</Text>
      <View style={[styles.pillCount, active && { backgroundColor: color + '33' }]}>
        <Text style={[styles.pillCountText, active && { color }]}>{count}</Text>
      </View>
    </TouchableOpacity>
  );
}

function HistoryItem({ todo }: { todo: Todo }) {
  const priorityColor = {
    low: Colors.priorityLow,
    medium: Colors.priorityMedium,
    high: Colors.priorityHigh,
  }[todo.priority];

  return (
    <View style={styles.historyItem}>
      <View style={[styles.historyPriorityBar, { backgroundColor: priorityColor }]} />
      <View style={[styles.historyCheck, { backgroundColor: Colors.good + '33' }]}>
        <Ionicons name="checkmark" size={13} color={Colors.good} />
      </View>
      <View style={styles.historyInfo}>
        <Text style={styles.historyTitle} numberOfLines={1}>{todo.title}</Text>
        <View style={styles.historyMeta}>
          {todo.type === 'daily' && (
            <View style={styles.historyBadge}>
              <Ionicons name="repeat" size={10} color={Colors.accent} />
              <Text style={[styles.historyBadgeText, { color: Colors.accent }]}>Daily</Text>
            </View>
          )}
          <Text style={styles.historyCategory}>{todo.category}</Text>
        </View>
      </View>
      <View style={[styles.historyPriDot, { backgroundColor: priorityColor }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: Theme.spacing.md, paddingBottom: Theme.spacing.md,
  },
  title: { fontSize: Theme.font.xxxl, fontFamily: Theme.fontFamily.display, color: Colors.text, letterSpacing: -1 },
  subtitle: { fontSize: Theme.font.sm, color: Colors.textSecondary, marginTop: 2 },
  addBtn: { borderRadius: Theme.radius.full, overflow: 'hidden', ...Theme.shadow.accent },
  addBtnGrad: { width: 48, height: 48, borderRadius: Theme.radius.full, alignItems: 'center', justifyContent: 'center' },

  pillsScroll: { flexGrow: 0, flexShrink: 0 },
  pillsRow: {
    paddingHorizontal: Theme.spacing.md, gap: Theme.spacing.sm,
    paddingBottom: Theme.spacing.md, flexDirection: 'row', alignItems: 'center',
  },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: Theme.radius.full,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  pillText: { fontSize: Theme.font.sm, color: Colors.textSecondary, fontWeight: '500' },
  pillCount: {
    backgroundColor: 'rgba(245,233,216,0.08)', borderRadius: Theme.radius.full,
    minWidth: 20, alignItems: 'center', paddingHorizontal: 6, paddingVertical: 1,
  },
  pillCountText: { fontSize: Theme.font.xs, color: Colors.textMuted, fontWeight: '700' },

  progressSection: {
    paddingHorizontal: Theme.spacing.md, marginBottom: Theme.spacing.sm,
    flexDirection: 'row', alignItems: 'center', gap: 10,
  },
  progressBar: { flex: 1, height: 6, backgroundColor: Colors.track, borderRadius: Theme.radius.full, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: Theme.radius.full },
  progressText: { fontSize: 11, color: Colors.textMuted, fontWeight: '600', minWidth: 60, textAlign: 'right' },

  allDoneBanner: {
    marginHorizontal: Theme.spacing.md, marginBottom: Theme.spacing.sm,
    borderRadius: Theme.radius.md, paddingVertical: Theme.spacing.sm,
    paddingHorizontal: Theme.spacing.md, alignItems: 'center',
    backgroundColor: Colors.goodGlow,
    borderWidth: 1, borderColor: Colors.good + '55',
    position: 'relative', overflow: 'visible',
  },
  allDoneText: { fontSize: Theme.font.md, fontWeight: '700', color: Colors.good },

  list: { paddingHorizontal: Theme.spacing.md, paddingTop: Theme.spacing.sm },
  sectionHeaderRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: Theme.spacing.sm, marginTop: Theme.spacing.lg, paddingHorizontal: 2,
  },
  sectionHeader: {
    fontSize: 11, fontWeight: '700', color: Colors.textMuted,
    textTransform: 'uppercase', letterSpacing: 1,
  },

  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Theme.spacing.lg, paddingTop: 80 },
  emptyIcon: { fontSize: 56, marginBottom: Theme.spacing.md },
  emptyTitle: { fontSize: Theme.font.xl, fontFamily: Theme.fontFamily.displaySemi, color: Colors.text, textAlign: 'center' },
  emptyDesc: { fontSize: Theme.font.sm, color: Colors.textSecondary, textAlign: 'center', marginTop: 8 },
  emptyBtn: {
    marginTop: Theme.spacing.lg, backgroundColor: Colors.accentGlow,
    borderRadius: Theme.radius.full, paddingHorizontal: Theme.spacing.lg,
    paddingVertical: Theme.spacing.md, borderWidth: 1, borderColor: Colors.accent,
  },
  emptyBtnText: { fontSize: Theme.font.md, color: Colors.accent, fontWeight: '600' },

  // History
  historyDateRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    marginVertical: Theme.spacing.md,
  },
  historyDateLine: { flex: 1, height: 1, backgroundColor: Colors.cardBorder },
  historyDateLabel: {
    fontSize: 11, fontWeight: '700', color: Colors.textMuted,
    textTransform: 'uppercase', letterSpacing: 0.8,
  },
  historyItem: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.card, borderRadius: Theme.radius.md,
    borderWidth: 1, borderColor: Colors.cardBorder,
    marginBottom: 6, overflow: 'hidden', minHeight: 52,
    opacity: 0.85,
  },
  historyPriorityBar: { width: 3, alignSelf: 'stretch' },
  historyCheck: {
    width: 26, height: 26, borderRadius: Theme.radius.full,
    alignItems: 'center', justifyContent: 'center', marginHorizontal: 10,
  },
  historyInfo: { flex: 1, paddingVertical: 10, paddingRight: Theme.spacing.sm },
  historyTitle: { fontSize: Theme.font.sm, fontWeight: '600', color: Colors.textSecondary },
  historyMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 },
  historyBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    backgroundColor: Colors.accentGlow, borderRadius: Theme.radius.full,
    paddingHorizontal: 6, paddingVertical: 2,
  },
  historyBadgeText: { fontSize: 9, fontWeight: '700' },
  historyCategory: { fontSize: Theme.font.xs, color: Colors.textMuted },
  historyPriDot: { width: 8, height: 8, borderRadius: 4, marginRight: Theme.spacing.md },
});
