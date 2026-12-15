import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  Alert, FlatList,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { todayKey } from '../../domain/dates';
import { isHabitDoneOnDate } from '../../domain/habits';
import * as Haptics from 'expo-haptics';

import { Colors } from '../../constants/colors';
import { Theme } from '../../constants/theme';
import { HabitItem } from '../../components/habits/HabitItem';
import { AddHabitModal } from '../../components/habits/AddHabitModal';
import { GlassCard } from '../../components/ui/GlassCard';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { SwipeableRow } from '../../components/ui/SwipeableRow';
import { Celebration } from '../../components/ui/Celebration';
import { ScreenBackdrop } from '../../components/ui/ScreenBackdrop';
import { useHabitsStore } from '../../store/habitsStore';
import { Habit } from '../../types';
import { showActionSheet } from '../../utils/actionSheet';
import { useCelebrateOnComplete } from '../../utils/useCelebrate';

type Tab = 'good' | 'bad';

export default function HabitsScreen() {
  const insets = useSafeAreaInsets();
  const today = todayKey();
  const { habits, deleteHabit, updateHabit, addHabit, toggleCompletion } = useHabitsStore();
  const [activeTab, setActiveTab] = useState<Tab>('good');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editHabit, setEditHabit] = useState<Habit | undefined>(undefined);
  const [showArchived, setShowArchived] = useState(false);

  const filtered = habits.filter(h => h.type === activeTab && h.isActive);
  const archived = habits.filter(h => h.type === activeTab && !h.isActive);
  const doneToday = filtered.filter(h => isHabitDoneOnDate(h, today)).length;

  const allDonePulse = useCelebrateOnComplete(
    activeTab === 'good' && filtered.length > 0 && doneToday === filtered.length
  );

  const handleLongPress = (habit: Habit) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    showActionSheet(habit.name, 'What would you like to do?', [
      { label: 'Edit', onPress: () => { setEditHabit(habit); setShowAddModal(true); } },
      {
        label: 'Duplicate',
        onPress: () => {
          const { id: _id, streak, longestStreak, completions, createdAt, ...rest } = habit;
          addHabit({ ...rest, name: `${habit.name} (copy)` } as any);
        },
      },
      {
        label: 'Archive',
        onPress: () =>
          showActionSheet('Archive Habit', `Archive "${habit.name}"? You can restore it later.`, [
            { label: 'Archive', onPress: () => updateHabit(habit.id, { isActive: false }) },
          ]),
      },
      {
        label: 'Delete',
        destructive: true,
        onPress: () =>
          showActionSheet('Delete Habit', `Permanently delete "${habit.name}" and all its history?`, [
            { label: 'Delete', destructive: true, onPress: () => deleteHabit(habit.id) },
          ]),
      },
    ]);
  };

  const canSwipeComplete = (habit: Habit) =>
    habit.type === 'good' && habit.completionMode !== 'count' && habit.children.length === 0;

  const isHabitDoneToday = (habit: Habit) => isHabitDoneOnDate(habit, today);

  return (
    <View style={styles.container}>
      <ScreenBackdrop />

      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View>
          <Text style={styles.title}>Habits</Text>
          <Text style={styles.subtitle}>
            {activeTab === 'good'
              ? `${doneToday}/${filtered.length} done today`
              : `${doneToday}/${filtered.length} avoided today`}
          </Text>
        </View>
        <TouchableOpacity style={styles.addBtn} onPress={() => { setEditHabit(undefined); setShowAddModal(true); }}>
          <View style={[styles.addBtnGrad, { backgroundColor: Colors.accent }]}>
            <Ionicons name="add" size={24} color={Colors.textInverse} />
          </View>
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View style={styles.tabBar}>
        <SegmentedControl
          segments={['Building', 'Breaking']}
          selectedIndex={activeTab === 'good' ? 0 : 1}
          onChange={i => setActiveTab(i === 0 ? 'good' : 'bad')}
          activeColor={activeTab === 'good' ? Colors.good : Colors.bad}
        />
      </View>

      {/* Progress bar */}
      <View style={styles.progressSection}>
        <GlassCard style={styles.progressCard} noPadding>
          <View style={styles.progressContent}>
            {activeTab === 'good' && filtered.length > 0 && doneToday === filtered.length ? (
              <View style={styles.allDoneBanner}>
                <Text style={styles.allDoneText}>All habits done for today</Text>
                <Celebration trigger={allDonePulse} />
              </View>
            ) : (
              <>
                <View style={styles.progressBar}>
                  <View
                    style={[styles.progressFill, {
                      width: filtered.length > 0 ? `${(doneToday / filtered.length) * 100}%` : '0%',
                      backgroundColor: activeTab === 'good' ? Colors.good : Colors.bad,
                    }]}
                  />
                </View>
                <Text style={styles.progressText}>
                  {doneToday}/{filtered.length} · {filtered.length > 0 ? Math.round((doneToday / filtered.length) * 100) : 0}% {activeTab === 'good' ? 'complete' : 'avoided'}
                </Text>
              </>
            )}
          </View>
        </GlassCard>
      </View>


      {/* List */}
      <FlatList
        data={filtered}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <SwipeableRow
            onDelete={() => deleteHabit(item.id)}
            onComplete={canSwipeComplete(item) && !isHabitDoneToday(item) ? () => toggleCompletion(item.id, today) : undefined}
          >
            <HabitItem
              habit={item}
              onLongPress={() => handleLongPress(item)}
            />
          </SwipeableRow>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>{activeTab === 'good' ? '🌱' : '🛡️'}</Text>
            <Text style={styles.emptyTitle}>
              {activeTab === 'good' ? 'No good habits yet' : 'No bad habits to track'}
            </Text>
            <Text style={styles.emptyDesc}>
              {activeTab === 'good'
                ? 'Add habits to start building your routine'
                : 'Track habits you want to avoid or break'}
            </Text>
            <TouchableOpacity
              style={styles.emptyBtn}
              onPress={() => { setEditHabit(undefined); setShowAddModal(true); }}
            >
              <Text style={styles.emptyBtnText}>Add {activeTab === 'good' ? 'Good' : 'Bad'} Habit</Text>
            </TouchableOpacity>
          </View>
        }
        ListFooterComponent={
          <>
            {archived.length > 0 && (
              <TouchableOpacity
                style={styles.archivedToggle}
                onPress={() => setShowArchived(v => !v)}
              >
                <Ionicons name={showArchived ? 'chevron-up' : 'chevron-down'} size={14} color={Colors.textMuted} />
                <Text style={styles.archivedToggleText}>
                  {showArchived ? 'Hide' : 'Show'} {archived.length} archived
                </Text>
              </TouchableOpacity>
            )}
            {showArchived && archived.map(h => (
              <TouchableOpacity
                key={h.id}
                style={styles.archivedItem}
                onPress={() =>
                  Alert.alert(h.name, 'Restore this habit?', [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Restore', onPress: () => updateHabit(h.id, { isActive: true }) },
                    { text: 'Delete', style: 'destructive', onPress: () => deleteHabit(h.id) },
                  ])
                }
              >
                <Text style={styles.archivedIcon}>{h.icon}</Text>
                <Text style={styles.archivedName}>{h.name}</Text>
                <Ionicons name="archive-outline" size={14} color={Colors.textMuted} />
              </TouchableOpacity>
            ))}
            <View style={{ height: 100 }} />
          </>
        }
      />

      <AddHabitModal
        key={editHabit?.id ?? 'new'}
        visible={showAddModal}
        onClose={() => { setShowAddModal(false); setEditHabit(undefined); }}
        editHabit={editHabit}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Theme.spacing.md,
    paddingBottom: Theme.spacing.md,
  },
  title: { fontSize: Theme.font.xxxl, fontFamily: Theme.fontFamily.display, color: Colors.text, letterSpacing: -1 },
  subtitle: { fontSize: Theme.font.sm, color: Colors.textSecondary, marginTop: 2 },
  addBtn: { borderRadius: Theme.radius.full, overflow: 'hidden', ...Theme.shadow.accent },
  addBtnGrad: { width: 48, height: 48, borderRadius: Theme.radius.full, alignItems: 'center', justifyContent: 'center' },
  progressSection: { paddingHorizontal: Theme.spacing.md, marginBottom: Theme.spacing.md },
  progressCard: {},
  progressContent: { padding: Theme.spacing.md, gap: 8 },
  progressBar: {
    height: 8,
    backgroundColor: 'rgba(245,233,216,0.08)',
    borderRadius: Theme.radius.full,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: Theme.radius.full },
  progressText: { fontSize: Theme.font.xs, color: Colors.textSecondary, textAlign: 'right' },
  allDoneBanner: {
    borderRadius: Theme.radius.sm,
    paddingVertical: Theme.spacing.sm,
    paddingHorizontal: Theme.spacing.md,
    alignItems: 'center',
    backgroundColor: Colors.goodGlow,
    borderWidth: 1,
    borderColor: Colors.good + '55',
    position: 'relative',
    overflow: 'visible',
  },
  allDoneText: { fontSize: Theme.font.sm, fontWeight: '700', color: Colors.good },
  tabBar: {
    marginHorizontal: Theme.spacing.md,
    marginBottom: Theme.spacing.md,
  },
  list: { paddingHorizontal: Theme.spacing.md, paddingTop: Theme.spacing.sm },
  empty: { alignItems: 'center', paddingTop: 60, paddingHorizontal: Theme.spacing.lg },
  emptyIcon: { fontSize: 56, marginBottom: Theme.spacing.md },
  emptyTitle: { fontSize: Theme.font.xl, fontFamily: Theme.fontFamily.displaySemi, color: Colors.text, textAlign: 'center' },
  emptyDesc: { fontSize: Theme.font.sm, color: Colors.textSecondary, textAlign: 'center', marginTop: 8 },
  emptyBtn: {
    marginTop: Theme.spacing.lg,
    backgroundColor: Colors.accentGlow,
    borderRadius: Theme.radius.full,
    paddingHorizontal: Theme.spacing.lg,
    paddingVertical: Theme.spacing.md,
    borderWidth: 1,
    borderColor: Colors.accent,
  },
  emptyBtnText: { fontSize: Theme.font.md, color: Colors.accent, fontWeight: '600' },
  archivedToggle: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingVertical: Theme.spacing.md, justifyContent: 'center',
  },
  archivedToggleText: { fontSize: Theme.font.sm, color: Colors.textMuted },
  archivedItem: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: Colors.card, borderRadius: Theme.radius.md,
    borderWidth: 1, borderColor: Colors.cardBorder,
    padding: Theme.spacing.md, marginBottom: 6, opacity: 0.6,
  },
  archivedIcon: { fontSize: 18 },
  archivedName: { flex: 1, fontSize: Theme.font.sm, color: Colors.textSecondary },
});
