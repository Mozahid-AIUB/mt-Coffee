import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "../theme/useTheme";
import Button from "./Button";
import ScreenHeader from "./ScreenHeader";

/**
 * The frame every screen sits in: background, horizontal gutter, safe-area
 * padding, and pull-to-refresh when `onRefresh` is given.
 *
 * Phones have no browser reload, so a list that polls needs a manual refresh
 * the user can reach. Pull-to-refresh is where they will look for it.
 */
export default function Screen({
  children,
  title,
  subtitle,
  onRefresh,
  refreshing = false,
  scroll = true,
  // Signed-in screens show the greeting and the sign-out button; the auth
  // screens do not have a user yet
  header = true,
}) {
  const c = useTheme();
  const insets = useSafeAreaInsets();

  const heading = (title || subtitle) && (
    <View style={styles.header}>
      {title && (
        <Text style={[styles.title, { color: c.fg, fontSize: c.fontSize.xxl }]}>
          {title}
        </Text>
      )}
      {subtitle && (
        <Text style={[styles.subtitle, { color: c.muted, fontSize: c.fontSize.sm }]}>
          {subtitle}
        </Text>
      )}
    </View>
  );

  if (!scroll) {
    return (
      <View style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top }]}>
        {header && <ScreenHeader />}
        {heading}
        {children}
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: c.bg }]}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + c.spacing.lg, paddingBottom: insets.bottom + 48 },
      ]}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={c.accent}
            colors={[c.accent]}
          />
        ) : undefined
      }
    >
      {header && <ScreenHeader />}
      {heading}
      {children}
    </ScrollView>
  );
}

/** Centred spinner, for a first load with nothing to show yet. */
export function ScreenLoader() {
  const c = useTheme();
  return (
    <View style={styles.centre}>
      <ActivityIndicator size="large" color={c.accent} />
    </View>
  );
}

/**
 * Empty and error states. A failed request gets a retry button, because the
 * usual cause on a phone is a dropped connection and the fix is to try again.
 */
export function ScreenMessage({
  message,
  hint,
  icon: Icon,
  onRetry,
  retryLabel = "Try again",
}) {
  const c = useTheme();

  return (
    <View
      style={[
        styles.message,
        {
          backgroundColor: c.surface,
          borderColor: onRetry ? c.danger : c.border,
          borderRadius: c.radius.card,
        },
      ]}
    >
      {Icon && (
        <View
          style={[
            styles.messageIcon,
            { backgroundColor: `${onRetry ? c.danger : c.muted}14` },
          ]}
        >
          <Icon size={24} color={onRetry ? c.danger : c.muted} />
        </View>
      )}

      <Text
        style={[
          styles.messageText,
          { color: onRetry ? c.danger : c.fg, fontSize: c.fontSize.base, fontWeight: "600" },
        ]}
      >
        {message}
      </Text>

      {hint ? (
        <Text
          style={[
            styles.messageText,
            { color: c.muted, fontSize: c.fontSize.sm, marginTop: 5 },
          ]}
        >
          {hint}
        </Text>
      ) : null}
      {onRetry && (
        <Button variant="secondary" onPress={onRetry} style={styles.retry}>
          {retryLabel}
        </Button>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
  },
  header: {
    marginBottom: 20,
  },
  title: {
    fontWeight: "700",
    letterSpacing: -0.4,
  },
  subtitle: {
    marginTop: 4,
  },
  centre: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 56,
  },
  message: {
    borderWidth: 1,
    padding: 28,
    alignItems: "center",
  },
  messageIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  messageText: {
    textAlign: "center",
  },
  retry: {
    marginTop: 14,
    alignSelf: "stretch",
  },
});
