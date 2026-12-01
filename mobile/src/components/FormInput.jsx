import { forwardRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { AlertCircle, Eye, EyeOff } from "lucide-react-native";

import { useTheme } from "../theme/useTheme";

/**
 * Mirrors the web client's FormInput: leading icon, a reveal toggle on
 * password fields, and the error message below.
 *
 * forwardRef lets a form move focus to the next field on submit, and lets
 * react-hook-form focus the first field that failed.
 */
const FormInput = forwardRef(function FormInput(
  { label, error, icon: Icon, secure = false, style, ...props },
  ref
) {
  const c = useTheme();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);

  const borderColor = error ? c.danger : focused ? c.accent : c.border;

  return (
    <View style={style}>
      {label && (
        <Text style={[styles.label, { color: c.fg, fontSize: c.fontSize.sm }]}>
          {label}
        </Text>
      )}

      <View
        style={[
          styles.field,
          {
            backgroundColor: c.surface,
            borderColor,
            borderRadius: c.radius.card,
            // A focus ring cannot be drawn outside the box here, so the
            // border thickens instead
            borderWidth: focused || error ? 2 : 1,
          },
        ]}
      >
        {Icon && <Icon size={20} color={c.muted} style={styles.icon} />}

        <TextInput
          ref={ref}
          secureTextEntry={secure && !revealed}
          placeholderTextColor={c.muted}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          accessibilityLabel={label}
          // Android draws its own underline inside a bordered box
          underlineColorAndroid="transparent"
          style={[
            styles.input,
            {
              color: c.fg,
              fontSize: c.fontSize.base,
              paddingLeft: Icon ? 0 : c.spacing.lg,
              paddingRight: secure ? 0 : c.spacing.lg,
            },
          ]}
          {...props}
        />

        {secure && (
          <Pressable
            onPress={() => setRevealed((r) => !r)}
            accessibilityRole="button"
            accessibilityLabel={revealed ? "Hide password" : "Show password"}
            // Widens the touch target without widening the icon
            hitSlop={10}
            style={styles.reveal}
          >
            {revealed ? (
              <EyeOff size={20} color={c.muted} />
            ) : (
              <Eye size={20} color={c.muted} />
            )}
          </Pressable>
        )}
      </View>

      {error && (
        <View style={styles.errorRow}>
          <AlertCircle size={14} color={c.danger} />
          <Text style={[styles.errorText, { color: c.danger, fontSize: c.fontSize.xs }]}>
            {error}
          </Text>
        </View>
      )}
    </View>
  );
});

export default FormInput;

const styles = StyleSheet.create({
  label: {
    fontWeight: "500",
    marginBottom: 6,
  },
  field: {
    flexDirection: "row",
    alignItems: "center",
    height: 52,
  },
  icon: {
    marginHorizontal: 14,
  },
  input: {
    flex: 1,
    height: "100%",
    // Centres the text on Android, which pads inputs by default
    paddingVertical: 0,
  },
  reveal: {
    width: 48,
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  errorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 6,
  },
  errorText: {
    flex: 1,
  },
});
