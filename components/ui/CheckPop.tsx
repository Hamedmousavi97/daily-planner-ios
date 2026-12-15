import React, { useEffect, useRef } from 'react';
import { Animated } from 'react-native';

interface CheckPopProps {
  trigger: boolean;
  children: React.ReactNode;
}

// Small spring "pop" played whenever `trigger` flips to true — used on
// completion buttons so marking something done has a bit of life to it.
export function CheckPop({ trigger, children }: CheckPopProps) {
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (trigger) {
      scale.setValue(0.72);
      Animated.spring(scale, { toValue: 1, friction: 4, tension: 140, useNativeDriver: true }).start();
    }
  }, [trigger]);

  return <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>;
}
