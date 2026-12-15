import { ActionSheetIOS, Alert, Platform } from 'react-native';

export interface ActionSheetOption {
  label: string;
  onPress: () => void;
  destructive?: boolean;
}

// Native iOS bottom action sheet (Reminders/Mail-style) instead of a
// centered Alert dialog; falls back to Alert on Android.
export function showActionSheet(title: string, message: string | undefined, options: ActionSheetOption[]) {
  if (Platform.OS === 'ios') {
    const labels = [...options.map(o => o.label), 'Cancel'];
    const destructiveButtonIndex = options.findIndex(o => o.destructive);
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        message,
        options: labels,
        cancelButtonIndex: labels.length - 1,
        destructiveButtonIndex: destructiveButtonIndex >= 0 ? destructiveButtonIndex : undefined,
      },
      (index) => {
        if (index >= 0 && index < options.length) options[index].onPress();
      }
    );
  } else {
    Alert.alert(title, message, [
      ...options.map(o => ({ text: o.label, onPress: o.onPress, style: o.destructive ? ('destructive' as const) : undefined })),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  }
}
