import React, { useRef } from 'react';
import { StyleSheet, TouchableOpacity, Animated } from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Colors } from '../../constants/colors';
import { Theme } from '../../constants/theme';

interface SwipeableRowProps {
  children: React.ReactNode;
  onComplete?: () => void;
  completeIcon?: keyof typeof Ionicons.glyphMap;
  completeColor?: string;
  onDelete?: () => void;
  disabled?: boolean;
}

// Swipe-right-to-complete / swipe-left-to-delete, matching Reminders/Mail.
export function SwipeableRow({
  children, onComplete, completeIcon = 'checkmark', completeColor = Colors.good, onDelete, disabled,
}: SwipeableRowProps) {
  const ref = useRef<Swipeable>(null);

  if (disabled || (!onComplete && !onDelete)) return <>{children}</>;

  return (
    <Swipeable
      ref={ref}
      overshootLeft={false}
      overshootRight={false}
      friction={2}
      leftThreshold={40}
      rightThreshold={40}
      renderLeftActions={onComplete ? (progress) => {
        const scale = progress.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1], extrapolate: 'clamp' });
        return (
          <TouchableOpacity
            activeOpacity={0.85}
            style={[styles.action, styles.actionLeft, { backgroundColor: completeColor }]}
            onPress={() => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); onComplete(); ref.current?.close(); }}
          >
            <Animated.View style={{ transform: [{ scale }] }}>
              <Ionicons name={completeIcon} size={22} color={Colors.white} />
            </Animated.View>
          </TouchableOpacity>
        );
      } : undefined}
      renderRightActions={onDelete ? (progress) => {
        const scale = progress.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1], extrapolate: 'clamp' });
        return (
          <TouchableOpacity
            activeOpacity={0.85}
            style={[styles.action, styles.actionRight, { backgroundColor: Colors.bad }]}
            onPress={() => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); ref.current?.close(); onDelete(); }}
          >
            <Animated.View style={{ transform: [{ scale }] }}>
              <Ionicons name="trash-outline" size={20} color={Colors.white} />
            </Animated.View>
          </TouchableOpacity>
        );
      } : undefined}
    >
      {children}
    </Swipeable>
  );
}

const styles = StyleSheet.create({
  action: {
    width: 72,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLeft: {
    borderTopLeftRadius: Theme.radius.md,
    borderBottomLeftRadius: Theme.radius.md,
  },
  actionRight: {
    borderTopRightRadius: Theme.radius.md,
    borderBottomRightRadius: Theme.radius.md,
  },
});
