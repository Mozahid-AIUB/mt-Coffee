import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { ChevronRight } from "lucide-react-native";

import { useTheme } from "../theme/useTheme";

/**
 * One line in a settings list. Either a switch, or a row that opens or does
 * something — never both, so a tap always has one obvious meaning.
 *
 * The whole row is the target, not just the control: a 48pt-tall row is far
 * easier to hit with a thumb than a switch on its own.
 */
export default function SettingRow({
  icon: Icon,
  label,
  value,
  // A switch when given, otherwise a tappable row
  toggled,
  onToggle,
  onPress,
  disabled = false,
  danger = false,
  last = false,
}) {
  const c = useTheme();
  const isSwitch = typeof toggled === "boolean";
  const tint = danger ? c.danger : c.fg;

  const body = (
    <View
      style={[
        styles.row,
        !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
        { opacity: disabled ? 0.5 : 1 },
      ]}
    >
      {Icon && (
        <View
          style={[
            styles.iconWrap,
            { backgroundColor: `${danger ? c.danger : c.accent}1a`, borderRadius: c.radius.sm },
          ]}
        >
          <Icon size={17} color={danger ? c.danger : c.accent} />
        </View>
      )}

      <View style={styles.text}>
        <Text style={[styles.label, { color: tint, fontSize: c.fontSize.base }]}>
          {label}
        </Text>
        {value ? (
          <Text
            style={{ color: c.muted, fontSize: c.fontSize.xs, marginTop: 1 }}
            numberOfLines={1}
          >
            {value}
          </Text>
        ) : null}
      </View>

      {isSwitch ? (
        <Switch
          value={toggled}
          onValueChange={onToggle}
          disabled={disabled}
          trackColor={{ false: c.surface2, true: `${c.accent}80` }}
          thumbColor={toggled ? c.accent : c.muted}
        />
      ) : onPress ? (
        <ChevronRight size={17} color={c.muted} />
      ) : null}
    </View>
  );

  // A switch row is driven by the switch itself; tapping the row toggles it
  const handlePress = isSwitch ? () => onToggle?.(!toggled) : onPress;

  if (!handlePress || disabled) return body;

  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole={isSwitch ? "switch" : "button"}
      accessibilityState={isSwitch ? { checked: toggled } : undefined}
      accessibilityLabel={label}
      style={({ pressed }) => pressed && { opacity: 0.6 }}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    paddingVertical: 13,
    paddingHorizontal: 15,
    minHeight: 54,
  },
  iconWrap: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  text: { flex: 1 },
  label: { fontWeight: "500" },
});
