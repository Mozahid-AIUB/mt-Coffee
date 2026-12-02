import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { X } from "lucide-react-native";

import Button from "./Button";
import { useTheme } from "../theme/useTheme";

/**
 * A sheet that slides up from the bottom for a short form.
 *
 * A phone has no room for a dialog floating in the middle: a sheet anchored
 * to the bottom puts its fields and its button within thumb reach, above
 * the keyboard.
 *
 * Dismissal is deliberate — the close button or the backdrop — so a
 * half-typed form is not lost to a stray swipe.
 */
export default function FormSheet({
  visible,
  title,
  subtitle,
  onClose,
  onSubmit,
  submitLabel = "Save",
  submitting = false,
  error,
  children,
}) {
  const c = useTheme();

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Pressable
        style={styles.backdrop}
        onPress={submitting ? undefined : onClose}
        accessibilityLabel="Close"
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.anchor}
        pointerEvents="box-none"
      >
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: c.surface,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
            },
          ]}
        >
          {/* The grab bar says "this came up from the bottom" */}
          <View style={[styles.grabber, { backgroundColor: c.border }]} />

          <View style={styles.head}>
            <View style={styles.headText}>
              <Text style={[styles.title, { color: c.fg, fontSize: c.fontSize.lg }]}>
                {title}
              </Text>
              {subtitle ? (
                <Text
                  style={{ color: c.muted, fontSize: c.fontSize.sm, marginTop: 3 }}
                >
                  {subtitle}
                </Text>
              ) : null}
            </View>

            <Pressable
              onPress={onClose}
              disabled={submitting}
              accessibilityRole="button"
              accessibilityLabel="Close"
              hitSlop={10}
              style={({ pressed }) => [styles.close, { opacity: pressed ? 0.5 : 1 }]}
            >
              <X size={19} color={c.muted} />
            </Pressable>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.body}
          >
            {error ? (
              <View
                style={[
                  styles.error,
                  { backgroundColor: `${c.danger}1a`, borderRadius: c.radius.md },
                ]}
              >
                <Text style={{ color: c.danger, fontSize: c.fontSize.sm, fontWeight: "500" }}>
                  {error}
                </Text>
              </View>
            ) : null}

            {children}

            <Button onPress={onSubmit} loading={submitting} style={styles.submit}>
              {submitLabel}
            </Button>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.45)" },
  anchor: { flex: 1, justifyContent: "flex-end" },
  sheet: { maxHeight: "88%", paddingBottom: 28 },
  grabber: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginTop: 9,
  },
  head: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 4,
    gap: 12,
  },
  headText: { flex: 1 },
  title: { fontWeight: "700" },
  close: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  body: { paddingHorizontal: 20, paddingTop: 14 },
  error: { paddingHorizontal: 13, paddingVertical: 11, marginBottom: 14 },
  submit: { marginTop: 18 },
});
