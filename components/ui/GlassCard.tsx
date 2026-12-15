import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { Colors } from '../../constants/colors';
import { Theme } from '../../constants/theme';

interface GlassCardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  noPadding?: boolean;
  glow?: boolean;
}

export function GlassCard({ children, style, noPadding = false, glow = false }: GlassCardProps) {
  return (
    <View style={[styles.card, glow && styles.glow, noPadding ? undefined : styles.padded, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderRadius: Theme.radius.lg,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    overflow: 'hidden',
  },
  padded: {
    padding: Theme.spacing.md,
  },
  glow: {
    borderColor: Colors.accent + '66',
  },
});
