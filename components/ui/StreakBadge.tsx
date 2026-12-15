import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Colors } from '../../constants/colors';
import { Theme } from '../../constants/theme';

interface StreakBadgeProps {
  streak: number;
  size?: 'sm' | 'md';
}

// Small ember-dot mark instead of a generic fire emoji + pill.
export function StreakBadge({ streak, size = 'md' }: StreakBadgeProps) {
  const isSmall = size === 'sm';
  const dot = isSmall ? 5 : 6;
  return (
    <View style={[styles.container, isSmall && styles.containerSm]}>
      <Svg width={dot * 2} height={dot * 2}>
        <Circle cx={dot} cy={dot} r={dot} fill={Colors.gold} opacity={0.28} />
        <Circle cx={dot} cy={dot} r={dot * 0.5} fill={Colors.gold} />
      </Svg>
      <Text style={[styles.count, isSmall && styles.countSm]}>{streak}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  containerSm: {
    gap: 4,
  },
  count: {
    fontSize: Theme.font.sm,
    fontFamily: Theme.fontFamily.bodyBold,
    color: Colors.gold,
  },
  countSm: {
    fontSize: Theme.font.xs,
  },
});
