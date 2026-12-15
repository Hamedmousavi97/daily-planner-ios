import React, { useRef, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, NativeSyntheticEvent, NativeScrollEvent } from 'react-native';
import { Colors } from '../../constants/colors';
import { Theme } from '../../constants/theme';

const ITEM_H = 44;
const VISIBLE = 5;
const PAD = ITEM_H * Math.floor(VISIBLE / 2);

interface ColumnProps {
  items: string[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  width?: number;
}

function Column({ items, selectedIndex, onSelect, width = 64 }: ColumnProps) {
  const ref = useRef<ScrollView>(null);
  const scrolling = useRef(false);

  useEffect(() => {
    if (!scrolling.current) {
      ref.current?.scrollTo({ y: selectedIndex * ITEM_H, animated: false });
    }
  }, [selectedIndex]);

  const onMomentumEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrolling.current = false;
      const idx = Math.round(e.nativeEvent.contentOffset.y / ITEM_H);
      const clamped = Math.max(0, Math.min(items.length - 1, idx));
      onSelect(clamped);
    },
    [items.length, onSelect]
  );

  return (
    <View style={[styles.column, { width }]}>
      {/* Selection highlight */}
      <View style={styles.highlight} pointerEvents="none" />
      <ScrollView
        ref={ref}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_H}
        decelerationRate="fast"
        contentContainerStyle={{ paddingVertical: PAD }}
        onScrollBeginDrag={() => { scrolling.current = true; }}
        onMomentumScrollEnd={onMomentumEnd}
        scrollEventThrottle={16}
      >
        {items.map((item, i) => (
          <View key={i} style={styles.item}>
            <Text style={[styles.itemText, i === selectedIndex && styles.itemTextSelected]}>
              {item}
            </Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

interface TimePickerProps {
  value: string; // "HH:MM" 24h
  onChange: (value: string) => void;
}

const HOURS = Array.from({ length: 12 }, (_, i) => (i + 1).toString());
const MINUTES = Array.from({ length: 60 }, (_, i) => i.toString().padStart(2, '0'));
const PERIODS = ['AM', 'PM'];

export function TimePicker({ value, onChange }: TimePickerProps) {
  // Parse 24h to 12h
  const [rawH, rawM] = value.split(':').map(Number);
  const h = isNaN(rawH) ? 8 : rawH;
  const m = isNaN(rawM) ? 0 : rawM;
  const period = h >= 12 ? 1 : 0;
  const hour12 = h % 12 === 0 ? 12 : h % 12;

  const hourIdx = hour12 - 1;
  const minIdx = m;
  const periodIdx = period;

  const emit = (hIdx: number, mIdx: number, pIdx: number) => {
    let hour24 = hIdx + 1;
    if (pIdx === 1 && hour24 !== 12) hour24 += 12;
    if (pIdx === 0 && hour24 === 12) hour24 = 0;
    onChange(`${hour24.toString().padStart(2, '0')}:${mIdx.toString().padStart(2, '0')}`);
  };

  return (
    <View style={styles.container}>
      <Column
        items={HOURS}
        selectedIndex={hourIdx}
        onSelect={idx => emit(idx, minIdx, periodIdx)}
        width={56}
      />
      <Text style={styles.colon}>:</Text>
      <Column
        items={MINUTES}
        selectedIndex={minIdx}
        onSelect={idx => emit(hourIdx, idx, periodIdx)}
        width={56}
      />
      <Column
        items={PERIODS}
        selectedIndex={periodIdx}
        onSelect={idx => emit(hourIdx, minIdx, idx)}
        width={56}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background,
    borderRadius: Theme.radius.md,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    overflow: 'hidden',
    height: ITEM_H * VISIBLE,
    justifyContent: 'center',
  },
  column: {
    height: ITEM_H * VISIBLE,
    overflow: 'hidden',
  },
  highlight: {
    position: 'absolute',
    top: PAD,
    height: ITEM_H,
    left: 4,
    right: 4,
    backgroundColor: 'rgba(232,116,59,0.15)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(232,116,59,0.3)',
    zIndex: 1,
  },
  item: {
    height: ITEM_H,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemText: {
    fontSize: Theme.font.xl,
    fontWeight: '500',
    color: Colors.textMuted,
  },
  itemTextSelected: {
    color: Colors.text,
    fontWeight: '700',
  },
  colon: {
    fontSize: Theme.font.xxl,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginBottom: 4,
    paddingHorizontal: 2,
  },
});
