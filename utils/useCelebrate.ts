import { useEffect, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';

// Pulses `true` for a moment whenever `isComplete` transitions from false to
// true — pairs with <Celebration trigger={...}> for a "you did it" moment.
export function useCelebrateOnComplete(isComplete: boolean): boolean {
  const prevRef = useRef(isComplete);
  const [pulse, setPulse] = useState(false);

  useEffect(() => {
    const justCompleted = isComplete && !prevRef.current;
    prevRef.current = isComplete;
    if (justCompleted) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setPulse(true);
      const t = setTimeout(() => setPulse(false), 900);
      return () => clearTimeout(t);
    }
  }, [isComplete]);

  return pulse;
}
