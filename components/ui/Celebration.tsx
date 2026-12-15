import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, Easing } from 'react-native';
import { Colors } from '../../constants/colors';

const PARTICLE_COLORS = [Colors.accent, Colors.gold, Colors.good, Colors.purple, Colors.accentLight];
const PARTICLE_COUNT = 10;

interface CelebrationProps {
  trigger: boolean;
}

// Brief burst of particles played once when `trigger` flips to true —
// positive reinforcement for hitting 100% completion for the day.
export function Celebration({ trigger }: CelebrationProps) {
  const particles = useRef(
    Array.from({ length: PARTICLE_COUNT }, () => new Animated.Value(0))
  ).current;
  const angles = useRef(
    Array.from({ length: PARTICLE_COUNT }, (_, i) => (i / PARTICLE_COUNT) * Math.PI * 2 + Math.random() * 0.4)
  ).current;

  useEffect(() => {
    if (trigger) {
      particles.forEach(p => p.setValue(0));
      Animated.stagger(
        18,
        particles.map(p =>
          Animated.timing(p, { toValue: 1, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: true })
        )
      ).start();
    }
  }, [trigger]);

  return (
    <View style={styles.container} pointerEvents="none">
      {particles.map((p, i) => {
        const distance = 60 + (i % 3) * 18;
        const translateX = p.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(angles[i]) * distance] });
        const translateY = p.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(angles[i]) * distance] });
        const opacity = p.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 0] });
        const scale = p.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.3, 1, 0.4] });
        return (
          <Animated.View
            key={i}
            style={[
              styles.particle,
              {
                backgroundColor: PARTICLE_COLORS[i % PARTICLE_COLORS.length],
                opacity,
                transform: [{ translateX }, { translateY }, { scale }],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 0,
    height: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  particle: {
    position: 'absolute',
    width: 7,
    height: 7,
    borderRadius: 4,
  },
});
