import { Alert } from "react-native";

// The web client uses sweetalert2, which needs the DOM. These wrappers keep
// the same names and shapes so screen logic ports across unchanged, backed by
// the platform's own dialogs — which look native and are accessible for free.

export const popupSuccess = (title, text) =>
  new Promise((resolve) =>
    Alert.alert(title, text, [{ text: "OK", onPress: () => resolve() }], {
      onDismiss: () => resolve(),
    })
  );

export const popupError = (title, text) =>
  new Promise((resolve) =>
    Alert.alert(title, text, [{ text: "OK", onPress: () => resolve() }], {
      onDismiss: () => resolve(),
    })
  );

export const popupConfirm = (title, text, confirmText = "Yes") =>
  new Promise((resolve) =>
    Alert.alert(
      title,
      text,
      [
        { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
        { text: confirmText, style: "destructive", onPress: () => resolve(true) },
      ],
      { onDismiss: () => resolve(false) }
    )
  );

// The web client's popupQuick is a toast that closes itself. A modal dialog
// would interrupt instead, so brief confirmations go through the in-app
// Toast component and this stays a no-op the screens do not have to await.
export const popupQuick = () => Promise.resolve();
