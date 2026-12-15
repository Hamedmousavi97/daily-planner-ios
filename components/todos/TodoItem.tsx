import React, { useState, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Colors, getCategoryColor } from '../../constants/colors';
import { Theme } from '../../constants/theme';
import { Todo } from '../../types';
import { useTodosStore } from '../../store/todosStore';
import { CheckPop } from '../ui/CheckPop';
import { format } from 'date-fns';

interface TodoItemProps {
  todo: Todo;
  onLongPress?: () => void;
  onEdit?: () => void;
}

export const TodoItem = React.memo(function TodoItem({ todo, onLongPress, onEdit }: TodoItemProps) {
  const today = format(new Date(), 'yyyy-MM-dd');
  const { toggleTodo, toggleSubTask, addSubTask, deleteSubTask } = useTodosStore();
  const [expanded, setExpanded] = useState(false);
  const [addingSubtask, setAddingSubtask] = useState(false);
  const [newSubtask, setNewSubtask] = useState('');
  const inputRef = useRef<TextInput>(null);

  const isDone = todo.type === 'daily' ? todo.completedDates.includes(today) : todo.completed;
  const subtasks = todo.subtasks ?? [];
  // For daily todos, reset subtask display when a new day begins
  const effectiveSubtasks = (todo.type === 'daily' && todo.subtasksDate !== today)
    ? subtasks.map(s => ({ ...s, completed: false }))
    : subtasks;
  const doneSubtasks = effectiveSubtasks.filter(s => s.completed).length;
  const hasSubtasks = subtasks.length > 0;

  const priorityColor = {
    low: Colors.priorityLow,
    medium: Colors.priorityMedium,
    high: Colors.priorityHigh,
  }[todo.priority];

  const handlePress = () => {
    Haptics.impactAsync(isDone ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium);
    toggleTodo(todo.id);
  };

  const handleAddSubtask = () => {
    const text = newSubtask.trim();
    if (text) {
      addSubTask(todo.id, text);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    setNewSubtask('');
    setAddingSubtask(false);
  };

  const handleCheckboxPress = () => {
    Haptics.impactAsync(isDone ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium);
    toggleTodo(todo.id);
  };

  const handleSubTask = (subtaskId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    toggleSubTask(todo.id, subtaskId);
  };

  return (
    <View style={styles.wrapper}>
      <TouchableOpacity
        style={[styles.container, isDone && styles.containerDone]}
        onPress={handlePress}
        onLongPress={onLongPress}
        activeOpacity={0.8}
      >
        <View style={[styles.priorityBar, { backgroundColor: priorityColor }]} />

        <TouchableOpacity
          style={[styles.checkbox, isDone && { backgroundColor: Colors.accent, borderColor: Colors.accent }]}
          onPress={handleCheckboxPress}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <CheckPop trigger={isDone}>
            {isDone && <Ionicons name="checkmark" size={14} color={Colors.white} />}
          </CheckPop>
        </TouchableOpacity>

        <View style={styles.info}>
          <Text style={[styles.title, isDone && styles.titleDone]} numberOfLines={2}>{todo.title}</Text>
          {todo.description ? (
            <Text style={styles.description} numberOfLines={1}>{todo.description}</Text>
          ) : null}
          <View style={styles.meta}>
            {todo.type === 'daily' && (
              <View style={styles.repeatBadge}>
                <Ionicons name="repeat" size={11} color={Colors.accent} />
                <Text style={styles.repeatText}>Daily</Text>
              </View>
            )}
            <Text style={[styles.category, { color: getCategoryColor(todo.category) }]}>{todo.category}</Text>
            {todo.dueDate ? <Text style={styles.due}>Due {todo.dueDate}</Text> : null}
            {hasSubtasks && (
              <View style={[styles.subtaskBadge, doneSubtasks === subtasks.length && styles.subtaskBadgeDone]}>
                <Ionicons
                  name={doneSubtasks === subtasks.length ? 'checkmark-circle' : 'list'}
                  size={11}
                  color={doneSubtasks === subtasks.length ? Colors.good : Colors.accent}
                />
                <Text style={[styles.subtaskBadgeText, doneSubtasks === subtasks.length && { color: Colors.good }]}>
                  {doneSubtasks}/{subtasks.length}
                </Text>
              </View>
            )}
          </View>
          {todo.type === 'daily' && isDone && (
            <Text style={styles.repeatHint}>↻ Repeats tomorrow</Text>
          )}
          {/* Subtask progress bar */}
          {hasSubtasks && !isDone && (
            <View style={styles.subtaskProgress}>
              <View style={[styles.subtaskProgressFill, {
                width: `${subtasks.length > 0 ? (doneSubtasks / subtasks.length) * 100 : 0}%`
              }]} />
            </View>
          )}
        </View>

        <View style={styles.rightCol}>
          <View style={[styles.priorityBadge, { backgroundColor: priorityColor + '22' }]}>
            <Text style={[styles.priorityText, { color: priorityColor }]}>
              {todo.priority[0].toUpperCase() + todo.priority.slice(1)}
            </Text>
          </View>
          <View style={styles.rightActions}>
            {onEdit && (
              <TouchableOpacity onPress={onEdit} style={styles.editBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Ionicons name="pencil-outline" size={14} color={Colors.textMuted} />
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={() => setExpanded(v => !v)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons
                name={expanded ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={expanded ? Colors.accent : Colors.textMuted}
              />
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>

      {/* Subtasks + inline add */}
      {expanded && (
        <View style={styles.subtasksContainer}>
          {effectiveSubtasks.map(s => (
            <TouchableOpacity
              key={s.id}
              style={[styles.subtaskRow, s.completed && styles.subtaskRowDone]}
              onPress={() => handleSubTask(s.id)}
              activeOpacity={0.7}
            >
              <View style={[styles.subtaskCheck, s.completed && { backgroundColor: Colors.accent, borderColor: Colors.accent }]}>
                {s.completed && <Ionicons name="checkmark" size={11} color={Colors.white} />}
              </View>
              <Text style={[styles.subtaskTitle, s.completed && styles.subtaskTitleDone]}>
                {s.title}
              </Text>
              <TouchableOpacity
                onPress={() => deleteSubTask(todo.id, s.id)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={styles.subtaskDeleteBtn}
              >
                <Ionicons name="close" size={13} color={Colors.textMuted} />
              </TouchableOpacity>
            </TouchableOpacity>
          ))}

          {addingSubtask ? (
            <View style={styles.quickAddRow}>
              <View style={styles.subtaskCheck} />
              <TextInput
                ref={inputRef}
                style={styles.quickAddInput}
                value={newSubtask}
                onChangeText={setNewSubtask}
                placeholder="New subtask…"
                placeholderTextColor={Colors.textMuted}
                autoFocus
                returnKeyType="done"
                onSubmitEditing={handleAddSubtask}
                onBlur={handleAddSubtask}
              />
            </View>
          ) : (
            <TouchableOpacity style={styles.quickAddTrigger} onPress={() => setAddingSubtask(true)}>
              <Ionicons name="add-circle-outline" size={15} color={Colors.accent} />
              <Text style={styles.quickAddText}>Add subtask</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: { marginBottom: Theme.spacing.sm },
  container: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.card,
    borderRadius: Theme.radius.md, borderWidth: 1, borderColor: Colors.cardBorder,
    padding: Theme.spacing.md, gap: Theme.spacing.sm,
  },
  containerDone: { opacity: 0.65 },
  priorityBar: { width: 3, alignSelf: 'stretch', borderRadius: 2, minHeight: 40 },
  checkbox: {
    width: 24, height: 24, borderRadius: 6, borderWidth: 2,
    borderColor: Colors.cardBorder, alignItems: 'center', justifyContent: 'center',
    flexShrink: 0,
  },
  info: { flex: 1, gap: 3 },
  title: { fontSize: Theme.font.md, fontFamily: Theme.fontFamily.bodySemi, color: Colors.text },
  titleDone: { textDecorationLine: 'line-through', color: Colors.textMuted },
  description: { fontSize: Theme.font.sm, color: Colors.textSecondary },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2, flexWrap: 'wrap' },
  repeatBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    backgroundColor: Colors.accentGlow, borderRadius: Theme.radius.full,
    paddingHorizontal: 7, paddingVertical: 2,
  },
  repeatText: { fontSize: 10, color: Colors.accent, fontWeight: '700' },
  category: { fontSize: Theme.font.xs, color: Colors.textMuted },
  due: { fontSize: Theme.font.xs, color: Colors.gold },
  subtaskBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    backgroundColor: Colors.accentGlow, borderRadius: Theme.radius.full,
    paddingHorizontal: 7, paddingVertical: 2,
  },
  subtaskBadgeDone: { backgroundColor: Colors.goodGlow },
  subtaskBadgeText: { fontSize: 10, color: Colors.accent, fontWeight: '700' },
  repeatHint: { fontSize: 10, color: Colors.textMuted, marginTop: 2, fontStyle: 'italic' },
  subtaskProgress: {
    height: 2, backgroundColor: 'rgba(245,233,216,0.08)',
    borderRadius: Theme.radius.full, overflow: 'hidden', marginTop: 4,
  },
  subtaskProgressFill: {
    height: '100%', backgroundColor: Colors.accent, borderRadius: Theme.radius.full,
  },
  rightCol: { alignItems: 'flex-end', gap: 6, flexShrink: 0 },
  rightActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  priorityBadge: { borderRadius: Theme.radius.sm, paddingHorizontal: 8, paddingVertical: 3 },
  priorityText: { fontSize: Theme.font.xs, fontWeight: '600' },
  editBtn: { padding: 2 },
  subtasksContainer: {
    marginTop: 2, marginLeft: Theme.spacing.md,
    borderLeftWidth: 2, borderLeftColor: Colors.cardBorder,
    paddingLeft: Theme.spacing.md,
  },
  subtaskRow: {
    flexDirection: 'row', alignItems: 'center', gap: Theme.spacing.sm,
    paddingVertical: 9,
  },
  subtaskRowDone: { opacity: 0.6 },
  subtaskCheck: {
    width: 22, height: 22, borderRadius: 5, borderWidth: 2,
    borderColor: Colors.cardBorder, alignItems: 'center', justifyContent: 'center',
  },
  subtaskTitle: { flex: 1, fontSize: Theme.font.sm, color: Colors.text, fontWeight: '500' },
  subtaskTitleDone: { textDecorationLine: 'line-through', color: Colors.textMuted },
  quickAddRow: { flexDirection: 'row', alignItems: 'center', gap: Theme.spacing.sm, paddingVertical: 8 },
  quickAddInput: {
    flex: 1, fontSize: Theme.font.sm, color: Colors.text, fontWeight: '500',
    borderBottomWidth: 1, borderBottomColor: Colors.accent, paddingVertical: 2,
  },
  quickAddTrigger: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingVertical: 8, opacity: 0.7,
  },
  quickAddText: { fontSize: Theme.font.sm, color: Colors.accent, fontWeight: '500' },
  subtaskDeleteBtn: { padding: 2, opacity: 0.6 },
});
