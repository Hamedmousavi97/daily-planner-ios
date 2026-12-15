import React, { useRef, useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated, LayoutChangeEvent } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Colors } from '../../constants/colors';
import { Theme } from '../../constants/theme';

interface SegmentedControlProps {
  segments: string[];
  selectedIndex: number;
  onChange: (index: number) => void;
  activeColor?: string;
}

// iOS-style segmented control with a sliding active thumb.
export function SegmentedControl({ segments, selectedIndex, onChange, activeColor = Colors.accent }: SegmentedControlProps) {
  const [width, setWidth] = useState(0);
  const translateX = useRef(new Animated.Value(0)).current;
  const segWidth = width / segments.length;

  useEffect(() => {
    Animated.spring(translateX, {
      toValue: selectedIndex * segWidth,
      useNativeDriver: true,
      friction: 9,
      tension: 100,
    }).start();
  }, [selectedIndex, segWidth]);

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  return (
    <View style={styles.container} onLayout={onLayout}>
      {width > 0 && (
        <Animated.View
          style={[
            styles.thumb,
            { width: segWidth - 4, backgroundColor: activeColor + '26', borderColor: activeColor + '55', transform: [{ translateX }] },
          ]}
        />
      )}
      {segments.map((label, i) => (
        <TouchableOpacity
          key={label}
          style={styles.segment}
          activeOpacity={0.75}
          onPress={() => {
            if (i !== selectedIndex) {
              Haptics.selectionAsync();
              onChange(i);
            }
          }}
        >
          <Text style={[styles.label, i === selectedIndex && { color: activeColor, fontFamily: Theme.fontFamily.bodyBold }]}>
            {label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: Colors.card,
    borderRadius: Theme.radius.md,
    padding: 4,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    position: 'relative',
  },
  thumb: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    borderRadius: Theme.radius.sm,
    borderWidth: 1,
  },
  segment: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: Theme.font.sm,
    fontFamily: Theme.fontFamily.bodySemi,
    color: Colors.textMuted,
  },
});
