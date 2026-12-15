import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  Modal, ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/colors';
import { Theme } from '../../constants/theme';
import { Todo, TodoPriority, TodoType, SubTask } from '../../types';
import { useTodosStore } from '../../store/todosStore';
import { TASK_AREAS } from '../../domain/areas';

const CATEGORIES: string[] = [...TASK_AREAS];

interface AddTodoModalProps {
  visible: boolean;
  onClose: () => void;
  editTodo?: Todo;
}

export function AddTodoModal({ visible, onClose, editTodo }: AddTodoModalProps) {
  const { addTodo, updateTodo } = useTodosStore();
  const isEdit = !!editTodo;

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Work');
  const [priority, setPriority] = useState<TodoPriority>('medium');
  const [type, setType] = useState<TodoType>('one-time');
  const [dueDate, setDueDate] = useState('');
  const [customCatInput, setCustomCatInput] = useState('');
  const [extraCategories, setExtraCategories] = useState<string[]>([]);
  const [subtasks, setSubtasks] = useState<Omit<SubTask, 'id'>[]>([]);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [editingSubtaskIdx, setEditingSubtaskIdx] = useState<number | null>(null);

  useEffect(() => {
    if (visible) {
      if (editTodo) {
        setTitle(editTodo.title);
        setDescription(editTodo.description || '');
        setCategory(editTodo.category);
        setPriority(editTodo.priority);
        setType(editTodo.type);
        setDueDate(editTodo.dueDate || '');
        setSubtasks((editTodo.subtasks ?? []).map(s => ({ title: s.title, completed: s.completed })));
      } else {
        setTitle(''); setDescription(''); setCategory('Work');
        setPriority('medium'); setType('one-time'); setDueDate('');
        setSubtasks([]);
      }
      setCustomCatInput('');
      setNewSubtaskTitle('');
    }
  }, [visible, editTodo?.id]);

  const reset = () => {
    setTitle(''); setDescription(''); setCategory('Work');
    setPriority('medium'); setType('one-time'); setDueDate('');
    setCustomCatInput(''); setSubtasks([]); setNewSubtaskTitle('');
    setEditingSubtaskIdx(null);
  };

  const addOrUpdateSubtask = () => {
    const trimmed = newSubtaskTitle.trim();
    if (!trimmed) return;
    if (editingSubtaskIdx !== null) {
      setSubtasks(prev => prev.map((s, i) =>
        i === editingSubtaskIdx ? { ...s, title: trimmed } : s
      ));
      setEditingSubtaskIdx(null);
    } else {
      setSubtasks(prev => [...prev, { title: trimmed, completed: false }]);
    }
    setNewSubtaskTitle('');
  };

  const addCustomCategory = () => {
    const trimmed = customCatInput.trim();
    if (!trimmed || extraCategories.includes(trimmed) || CATEGORIES.includes(trimmed)) return;
    setExtraCategories(prev => [...prev, trimmed]);
    setCategory(trimmed);
    setCustomCatInput('');
  };

  const handleSave = () => {
    if (!title.trim()) return;
    const subtasksFull: SubTask[] = subtasks.map((s, i) => ({
      id: isEdit && editTodo?.subtasks[i] ? editTodo.subtasks[i].id : `${Date.now()}_${i}`,
      title: s.title,
      completed: s.completed,
    }));
    if (isEdit && editTodo) {
      updateTodo(editTodo.id, {
        title: title.trim(),
        description: description.trim(),
        category,
        priority,
        type,
        dueDate: dueDate || undefined,
        subtasks: subtasksFull,
      });
    } else {
      addTodo({
        title: title.trim(),
        description: description.trim(),
        category,
        priority,
        type,
        dueDate: dueDate || undefined,
        subtasks: subtasksFull,
      } as any);
    }
    reset();
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.container}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => { reset(); onClose(); }}>
              <Text style={styles.cancel}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.title}>{isEdit ? 'Edit Task' : 'New Task'}</Text>
            <TouchableOpacity onPress={handleSave}>
              <Text style={styles.save}>{isEdit ? 'Save' : 'Add'}</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <Text style={styles.label}>Task</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder="What needs to be done?"
              placeholderTextColor={Colors.textMuted}
              autoFocus={!isEdit}
            />

            <Text style={styles.label}>Description</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={description}
              onChangeText={setDescription}
              placeholder="Optional details..."
              placeholderTextColor={Colors.textMuted}
              multiline
            />

            {/* Type */}
            <Text style={styles.label}>Type</Text>
            <View style={styles.typeRow}>
              {(['one-time', 'daily'] as TodoType[]).map(t => (
                <TouchableOpacity
                  key={t}
                  style={[styles.typeBtn, type === t && styles.typeBtnActive]}
                  onPress={() => setType(t)}
                >
                  <Text style={[styles.typeBtnText, type === t && { color: Colors.accent }]}>
                    {t === 'one-time' ? '⚡ One-time' : '🔄 Daily'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Priority */}
            <Text style={styles.label}>Priority</Text>
            <View style={styles.typeRow}>
              {(['low', 'medium', 'high'] as TodoPriority[]).map(p => {
                const color = p === 'low' ? Colors.good : p === 'medium' ? Colors.gold : Colors.bad;
                return (
                  <TouchableOpacity
                    key={p}
                    style={[styles.typeBtn, priority === p && { borderColor: color, backgroundColor: color + '22' }]}
                    onPress={() => setPriority(p)}
                  >
                    <Text style={[styles.typeBtnText, priority === p && { color }]}>
                      {p.charAt(0).toUpperCase() + p.slice(1)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Category */}
            <Text style={styles.label}>Category</Text>
            <View style={styles.categoryGrid}>
              {[...CATEGORIES, ...extraCategories].map(cat => (
                <TouchableOpacity
                  key={cat}
                  style={[styles.categoryBtn, category === cat && styles.categoryBtnActive]}
                  onPress={() => setCategory(cat)}
                >
                  <Text style={[styles.categoryText, category === cat && { color: Colors.accent }]}>{cat}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.customCatRow}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={customCatInput}
                onChangeText={setCustomCatInput}
                placeholder="Add custom category..."
                placeholderTextColor={Colors.textMuted}
                onSubmitEditing={addCustomCategory}
                returnKeyType="done"
              />
              <TouchableOpacity style={styles.customCatBtn} onPress={addCustomCategory}>
                <Ionicons name="add" size={22} color={Colors.accent} />
              </TouchableOpacity>
            </View>

            {/* Subtasks */}
            <Text style={styles.label}>Subtasks</Text>
            {subtasks.map((s, i) => (
              <View key={i} style={[styles.subtaskRow, editingSubtaskIdx === i && styles.subtaskRowEditing]}>
                <Ionicons name="ellipse-outline" size={16} color={Colors.textMuted} />
                <Text style={styles.subtaskText}>{s.title}</Text>
                <TouchableOpacity
                  onPress={() => {
                    setEditingSubtaskIdx(i);
                    setNewSubtaskTitle(s.title);
                  }}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                >
                  <Ionicons name="pencil-outline" size={15} color={Colors.accent} />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setSubtasks(prev => prev.filter((_, idx) => idx !== i));
                    if (editingSubtaskIdx === i) { setEditingSubtaskIdx(null); setNewSubtaskTitle(''); }
                  }}
                >
                  <Ionicons name="close-circle" size={18} color={Colors.bad} />
                </TouchableOpacity>
              </View>
            ))}
            <View style={styles.addSubtaskRow}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={newSubtaskTitle}
                onChangeText={setNewSubtaskTitle}
                placeholder={editingSubtaskIdx !== null ? 'Edit subtask…' : 'Add a subtask…'}
                placeholderTextColor={Colors.textMuted}
                onSubmitEditing={addOrUpdateSubtask}
                returnKeyType="done"
              />
              <TouchableOpacity style={styles.addSubtaskBtn} onPress={addOrUpdateSubtask}>
                <Ionicons
                  name={editingSubtaskIdx !== null ? 'checkmark' : 'add'}
                  size={22}
                  color={Colors.accent}
                />
              </TouchableOpacity>
              {editingSubtaskIdx !== null && (
                <TouchableOpacity
                  style={styles.cancelSubtaskBtn}
                  onPress={() => { setEditingSubtaskIdx(null); setNewSubtaskTitle(''); }}
                >
                  <Ionicons name="close" size={22} color={Colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            {/* Due Date */}
            {type === 'one-time' && (
              <>
                <Text style={styles.label}>Due Date (optional)</Text>
                <TextInput
                  style={styles.input}
                  value={dueDate}
                  onChangeText={setDueDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={Colors.textMuted}
                />
              </>
            )}

            <View style={{ height: 40 }} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Theme.spacing.md,
    paddingTop: Theme.spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
  },
  title: { fontSize: Theme.font.lg, fontFamily: Theme.fontFamily.displaySemi, color: Colors.text },
  cancel: { fontSize: Theme.font.md, color: Colors.textSecondary },
  save: { fontSize: Theme.font.md, fontWeight: '700', color: Colors.accent },
  scroll: { flex: 1, padding: Theme.spacing.md },
  label: {
    fontSize: Theme.font.sm, fontWeight: '600', color: Colors.textSecondary,
    marginBottom: 8, marginTop: Theme.spacing.md, textTransform: 'uppercase', letterSpacing: 0.5,
  },
  input: {
    backgroundColor: Colors.card, borderRadius: Theme.radius.md, borderWidth: 1,
    borderColor: Colors.cardBorder, color: Colors.text, fontSize: Theme.font.md, padding: Theme.spacing.md,
  },
  textArea: { height: 80, textAlignVertical: 'top' },
  typeRow: { flexDirection: 'row', gap: Theme.spacing.sm },
  typeBtn: {
    flex: 1, padding: Theme.spacing.md, borderRadius: Theme.radius.md, borderWidth: 1,
    borderColor: Colors.cardBorder, backgroundColor: Colors.card, alignItems: 'center',
  },
  typeBtnActive: { borderColor: Colors.accent, backgroundColor: Colors.accentGlow },
  typeBtnText: { fontSize: Theme.font.md, fontWeight: '600', color: Colors.textSecondary },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  categoryBtn: {
    paddingHorizontal: 14, paddingVertical: 7, borderRadius: Theme.radius.full,
    borderWidth: 1, borderColor: Colors.cardBorder, backgroundColor: Colors.card,
  },
  categoryBtnActive: { borderColor: Colors.accent, backgroundColor: Colors.accentGlow },
  categoryText: { fontSize: Theme.font.sm, color: Colors.textSecondary, fontWeight: '500' },
  customCatRow: {
    flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 8,
  },
  customCatBtn: {
    width: 44, height: 44, borderRadius: Theme.radius.md,
    backgroundColor: Colors.accentGlow, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: Colors.accent + '55',
  },
  subtaskRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: Colors.card, borderRadius: Theme.radius.sm,
    padding: Theme.spacing.sm, marginBottom: 6, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  subtaskText: { flex: 1, fontSize: Theme.font.sm, color: Colors.text },
  addSubtaskRow: { flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 4 },
  addSubtaskBtn: {
    width: 44, height: 44, borderRadius: Theme.radius.md,
    backgroundColor: Colors.accentGlow, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: Colors.accent + '55',
  },
  cancelSubtaskBtn: {
    width: 44, height: 44, borderRadius: Theme.radius.md,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.cardBorder,
    alignItems: 'center', justifyContent: 'center',
  },
  subtaskRowEditing: {
    borderColor: Colors.accent + '66', backgroundColor: Colors.accentGlow,
  },
});
