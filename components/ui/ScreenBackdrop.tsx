import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '../../constants/colors';

/** Flat night fill. Time-of-day color lives in the screen header, not a bar across the content. */
export function ScreenBackdrop() {
  return <View style={[StyleSheet.absoluteFill, { backgroundColor: Colors.background }]} pointerEvents="none" />;
}
