import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Linking, Alert, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Colors, getCategoryColor } from '../../constants/colors';
import { Theme } from '../../constants/theme';
import { Habit } from '../../types';
import { isHabitDoneOnDate, hasSlipped, habitCountOnDate } from '../../domain/habits';
import { StreakBadge } from '../ui/StreakBadge';
import { CheckPop } from '../ui/CheckPop';
import { useHabitsStore } from '../../store/habitsStore';
import { format } from 'date-fns';
import { formatTime12h } from '../../utils/notifications';

interface HabitItemProps {
  habit: Habit;
  onLongPress?: () => void;
  onPress?: () => void;
}

export const HabitItem = React.memo(function HabitItem({ habit, onLongPress, onPress }: HabitItemProps) {
  const today = format(new Date(), 'yyyy-MM-dd');
  const { toggleCompletion, toggleChildCompletion, logHabitCount } = useHabitsStore();
  const [expanded, setExpanded] = useState(false);
  const [editingCount, setEditingCount] = useState(false);
  const [countInput, setCountInput] = useState('');

  const isBad = habit.type === 'bad';
  const isCountMode = habit.completionMode === 'count';
  const currentCount = isCountMode ? habitCountOnDate(habit, today) : 0;
  const slipped = hasSlipped(habit, today);
  const isDone = isBad ? slipped : isHabitDoneOnDate(habit, today);

  // For bad habits: isDone = "I logged this bad habit today" = failure
  // For good habits: isDone = "I completed this good habit" = success
  const isFailedBadHabit = isBad && isDone;
  const isResistingBadHabit = isBad && !isDone;

  const hasChildren = habit.children.length > 0;
  const catColor = Colors.categoryColors[habit.category] || Colors.accent;
  const accentColor = isBad ? Colors.bad : Colors.good;
  const progress = isCountMode ? Math.min(1, currentCount / (habit.targetCount || 1)) : (isDone ? 1 : 0);

  // Color bar: bad habit shows green when resisting, red when failed
  const barColor = isBad ? (isDone ? Colors.bad : Colors.good) : catColor;

  const handleCheck = () => {
    if (hasChildren) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setExpanded(e => !e);
    } else if (isBad) {
      // Logging failure = error haptic; un-logging = soft haptic
      if (!isDone) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      toggleCompletion(habit.id, today);
    } else {
      Haptics.impactAsync(isDone ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium);
      toggleCompletion(habit.id, today);
    }
  };

  const handleIncrement = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    logHabitCount(habit.id, currentCount + 1, today);
  };

  const handleCountSubmit = () => {
    const n = parseInt(countInput, 10);
    if (!isNaN(n) && n >= 0) {
      logHabitCount(habit.id, n, today);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    setEditingCount(false);
    setCountInput('');
  };

  const handleChildCheck = (childId: string) => {
    toggleChildCompletion(habit.id, childId, today);
  };

  const openLinkedApp = () => {
    if (!habit.linkedApp) return;
    Linking.openURL(habit.linkedApp).catch(() => {
      Alert.alert(
        'Cannot Open App',
        `Could not open ${habit.linkedAppName || 'the linked app'}. Make sure it is installed and that it supports direct links from other apps.`
      );
    });
  };

  return (
    <View style={styles.wrapper}>
      <TouchableOpacity
        style={[
          styles.container,
          isFailedBadHabit && styles.containerFailed,
          !isBad && isDone && styles.containerDone,
        ]}
        onPress={hasChildren ? () => setExpanded(e => !e) : (isCountMode ? () => setEditingCount(true) : handleCheck)}
        onLongPress={onLongPress}
        activeOpacity={0.8}
      >
        {/* Color bar */}
        <View style={[styles.colorBar, { backgroundColor: barColor }]} />

        {/* Icon */}
        <View style={styles.iconWrapper}>
          <Text style={styles.icon}>{habit.icon}</Text>
        </View>

        {/* Info */}
        <View style={styles.info}>
          <Text style={[
            styles.name,
            isFailedBadHabit && { color: Colors.bad },
            !isBad && isDone && styles.nameDone,
          ]}>{habit.name}</Text>

          <View style={styles.meta}>
            <Text style={[styles.category, { color: getCategoryColor(habit.category) }]}>{habit.category}</Text>
            {isFailedBadHabit ? (
              <View style={styles.failedBadge}>
                <Ionicons name="warning-outline" size={10} color={Colors.bad} />
                <Text style={styles.failedBadgeText}>Failed today</Text>
              </View>
            ) : habit.streak > 0 ? (
              <StreakBadge streak={habit.streak} size="sm" />
            ) : null}
            {habit.notification.enabled && habit.notification.times.length > 0 && (
              <Ionicons name="notifications-outline" size={11} color={Colors.textMuted} />
            )}
          </View>

          {/* Count progress bar */}
          {isCountMode && (
            <View style={styles.progressBar}>
              <View style={[styles.progressFill, { width: `${progress * 100}%`, backgroundColor: isDone ? accentColor : Colors.accent }]} />
            </View>
          )}
        </View>

        {/* Actions */}
        <View style={styles.actions}>
          {habit.linkedApp && (
            <TouchableOpacity onPress={openLinkedApp} style={styles.linkBtn}>
              <Ionicons name="open-outline" size={16} color={Colors.accent} />
            </TouchableOpacity>
          )}

          {isCountMode ? (
            <View style={styles.countGroup}>
              {editingCount ? (
                <TextInput
                  style={styles.countInput}
                  value={countInput}
                  onChangeText={setCountInput}
                  keyboardType="numeric"
                  autoFocus
                  onBlur={handleCountSubmit}
                  onSubmitEditing={handleCountSubmit}
                  placeholder={currentCount.toString()}
                  placeholderTextColor={Colors.textMuted}
                  selectTextOnFocus
                />
              ) : (
                <TouchableOpacity style={styles.countDisplay} onPress={() => setEditingCount(true)}>
                  <Text style={[styles.countValue, isDone && { color: accentColor }]}>
                    {currentCount}
                  </Text>
                  <Text style={styles.countTarget}>/{habit.targetCount}</Text>
                  {habit.unit ? <Text style={styles.countUnit}>{habit.unit}</Text> : null}
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={[styles.checkBtn, isDone && { backgroundColor: accentColor }]}
                onPress={handleIncrement}
              >
                <Ionicons
                  name={isDone ? 'checkmark' : 'add'}
                  size={20}
                  color={isDone ? Colors.white : Colors.textMuted}
                />
              </TouchableOpacity>
            </View>
          ) : hasChildren ? (
            <TouchableOpacity onPress={() => setExpanded(e => !e)} style={styles.checkBtn}>
              <Ionicons
                name={expanded ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={Colors.textSecondary}
              />
            </TouchableOpacity>
          ) : isBad ? (
            // Bad habit button: shield when resisting, X when failed
            <TouchableOpacity
              onPress={handleCheck}
              style={[
                styles.checkBtn,
                isDone
                  ? { backgroundColor: Colors.bad }
                  : { backgroundColor: Colors.good + '33' },
              ]}
            >
              <CheckPop trigger={isDone}>
                <Ionicons
                  name={isDone ? 'close' : 'shield-checkmark-outline'}
                  size={20}
                  color={isDone ? Colors.white : Colors.good}
                />
              </CheckPop>
            </TouchableOpacity>
          ) : (
            // Good habit button
            <TouchableOpacity onPress={handleCheck} style={[styles.checkBtn, isDone && { backgroundColor: Colors.good }]}>
              <CheckPop trigger={isDone}>
                <Ionicons
                  name={isDone ? 'checkmark' : 'ellipse-outline'}
                  size={20}
                  color={isDone ? Colors.white : Colors.textMuted}
                />
              </CheckPop>
            </TouchableOpacity>
          )}
        </View>
      </TouchableOpacity>

      {/* Children */}
      {hasChildren && expanded && (
        <View style={styles.children}>
          {habit.children.map(child => {
            const childKey = `${today}_child_${child.id}`;
            const childDone = !!habit.completions[childKey];
            return (
              <TouchableOpacity
                key={child.id}
                style={[styles.childItem, childDone && styles.childDone]}
                onPress={() => handleChildCheck(child.id)}
              >
                <View style={[styles.childCheck, childDone && { backgroundColor: catColor }]}>
                  <Ionicons
                    name={childDone ? 'checkmark' : 'ellipse-outline'}
                    size={16}
                    color={childDone ? Colors.white : Colors.textMuted}
                  />
                </View>
                <Text style={[styles.childName, childDone && styles.childNameDone]}>{child.name}</Text>
                <Text style={styles.childTime}>{formatTime12h(child.time)}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: Theme.spacing.sm,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderRadius: Theme.radius.md,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    overflow: 'hidden',
    minHeight: 64,
  },
  containerDone: {
    opacity: 0.7,
  },
  containerFailed: {
    opacity: 0.8,
    borderColor: Colors.bad + '55',
  },
  colorBar: {
    width: 4,
    alignSelf: 'stretch',
  },
  iconWrapper: {
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    fontSize: 22,
  },
  info: {
    flex: 1,
    paddingVertical: Theme.spacing.sm,
    paddingRight: Theme.spacing.sm,
    gap: 3,
  },
  name: {
    fontSize: Theme.font.md,
    fontFamily: Theme.fontFamily.bodySemi,
    color: Colors.text,
  },
  nameDone: {
    textDecorationLine: 'line-through',
    color: Colors.textMuted,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  category: {
    fontSize: Theme.font.xs,
    fontFamily: Theme.fontFamily.bodySemi,
    color: Colors.textMuted,
    letterSpacing: 0.3,
  },
  failedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Colors.badGlow,
    borderRadius: Theme.radius.full,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  failedBadgeText: {
    fontSize: 10,
    color: Colors.bad,
    fontWeight: '600',
  },
  progressBar: {
    height: 3,
    backgroundColor: 'rgba(245,233,216,0.08)',
    borderRadius: Theme.radius.full,
    overflow: 'hidden',
    marginTop: 4,
  },
  progressFill: {
    height: '100%',
    borderRadius: Theme.radius.full,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingRight: Theme.spacing.md,
  },
  linkBtn: {
    padding: 4,
  },
  checkBtn: {
    width: 32,
    height: 32,
    borderRadius: Theme.radius.full,
    backgroundColor: 'rgba(245,233,216,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  countDisplay: {
    alignItems: 'center',
    minWidth: 48,
  },
  countValue: {
    fontSize: Theme.font.lg,
    fontWeight: '800',
    color: Colors.text,
    lineHeight: 22,
  },
  countTarget: {
    fontSize: Theme.font.xs,
    color: Colors.textMuted,
    lineHeight: 14,
  },
  countUnit: {
    fontSize: 9,
    color: Colors.textMuted,
    lineHeight: 12,
  },
  countInput: {
    width: 52,
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: Theme.radius.sm,
    borderWidth: 1,
    borderColor: Colors.accent,
    color: Colors.text,
    fontSize: Theme.font.md,
    fontWeight: '700',
    textAlign: 'center',
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  children: {
    marginTop: 2,
    marginLeft: Theme.spacing.md,
    borderLeftWidth: 2,
    borderLeftColor: Colors.cardBorder,
    paddingLeft: Theme.spacing.md,
  },
  childItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: Theme.spacing.sm,
  },
  childDone: {
    opacity: 0.6,
  },
  childCheck: {
    width: 28,
    height: 28,
    borderRadius: Theme.radius.full,
    backgroundColor: 'rgba(245,233,216,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  childName: {
    flex: 1,
    fontSize: Theme.font.sm,
    color: Colors.text,
    fontWeight: '500',
  },
  childNameDone: {
    textDecorationLine: 'line-through',
    color: Colors.textMuted,
  },
  childTime: {
    fontSize: Theme.font.xs,
    color: Colors.textMuted,
  },
});
