import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { ChevronDown, Coffee, CupSoda, Minus, Plus, Send } from "lucide-react-native";

import Button from "./Button";
import { useTheme } from "../theme/useTheme";
import { getPrefs, setPref } from "../utils/prefs";
import * as haptics from "../utils/haptics";

const MAX_QUANTITY = 5;

// The item id is a UUID, so the icon comes from the name, as on the web
const ItemIcon = ({ name = "", ...props }) =>
  /tea/i.test(name) ? <CupSoda {...props} /> : <Coffee {...props} />;

/**
 * The API sends options either as an array or as an object keyed by group
 * ({ sugar: [...] }), so both are normalised to one shape.
 */
function normalizeOptions(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  return Object.entries(raw).map(([key, choices]) => ({
    key,
    label: key.charAt(0).toUpperCase() + key.slice(1),
    choices,
    default: choices[0],
  }));
}

function OptionPicker({ option, value, onChange, disabled }) {
  const c = useTheme();

  return (
    <View>
      <Text style={[styles.label, { color: c.muted, fontSize: c.fontSize.xs }]}>
        {option.label}
      </Text>
      <View style={styles.choices}>
        {option.choices.map((choice) => {
          const selected = value === choice;
          return (
            <Pressable
              key={choice}
              onPress={() => {
                haptics.tapped();
                onChange(option.key, choice);
              }}
              disabled={disabled}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected, disabled }}
              style={({ pressed }) => [
                styles.choice,
                {
                  backgroundColor: selected ? `${c.accent}26` : "transparent",
                  borderColor: selected ? c.accent : c.border,
                  borderRadius: c.radius.md,
                  opacity: disabled ? 0.6 : pressed ? 0.85 : 1,
                },
              ]}
            >
              <Text
                style={{
                  color: selected ? c.accent : c.muted,
                  fontSize: c.fontSize.xs,
                  fontWeight: "600",
                }}
              >
                {choice}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function QuantityControl({ quantity, onChange, disabled }) {
  const c = useTheme();

  const Step = ({ icon: Icon, to, label, off }) => (
    <Pressable
      onPress={() => {
        haptics.tapped();
        onChange(to);
      }}
      disabled={disabled || off}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={[
        styles.step,
        { borderColor: c.border, borderRadius: c.radius.md, opacity: disabled || off ? 0.4 : 1 },
      ]}
    >
      <Icon size={15} color={c.fg} />
    </Pressable>
  );

  return (
    <View style={styles.quantity}>
      <Step
        icon={Minus}
        to={quantity - 1}
        label="Decrease quantity"
        off={quantity <= 1}
      />
      <Text
        style={[styles.quantityValue, { color: c.fg, fontSize: c.fontSize.base }]}
        accessibilityLabel={`Quantity ${quantity}`}
      >
        {quantity}
      </Text>
      <Step
        icon={Plus}
        to={quantity + 1}
        label="Increase quantity"
        off={quantity >= MAX_QUANTITY}
      />
    </View>
  );
}

/**
 * One orderable item. Collapsed it is a row; expanded it holds the options,
 * quantity, location and note, matching the web client's card.
 */
export default function SnackItemCard({ item, serviceOpen, onOrder }) {
  const c = useTheme();
  const options = normalizeOptions(item.options);

  const [expanded, setExpanded] = useState(false);
  const [choices, setChoices] = useState(() =>
    Object.fromEntries(options.map((o) => [o.key, o.default]))
  );
  const [quantity, setQuantity] = useState(1);
  const [location, setLocation] = useState("");

  // Prefill the desk from the last order: most people sit in the same place
  useEffect(() => {
    let cancelled = false;
    getPrefs().then((prefs) => {
      if (!cancelled && prefs.lastLocation) setLocation(prefs.lastLocation);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  const [note, setNote] = useState("");
  const [locationError, setLocationError] = useState("");
  const [busy, setBusy] = useState(false);

  const unavailable = !serviceOpen || item.isAvailable === false;

  const submit = async () => {
    if (!location.trim()) {
      haptics.warned();
      setLocationError("Please enter your desk or room");
      return;
    }

    setBusy(true);
    try {
      await onOrder({
        itemId: item.id,
        quantity,
        options: choices,
        location: location.trim(),
        note: note.trim(),
      });

      // Remember the desk for next time, but not the note: that one is
      // specific to the order just placed
      await setPref("lastLocation", location.trim());

      setQuantity(1);
      setNote("");
      setLocationError("");
      setExpanded(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: c.surface, borderColor: c.border, borderRadius: c.radius.card },
      ]}
    >
      <Pressable
        onPress={() => {
          if (unavailable) return;
          haptics.tapped();
          setExpanded((v) => !v);
        }}
        disabled={unavailable}
        accessibilityRole="button"
        accessibilityState={{ expanded, disabled: unavailable }}
        style={({ pressed }) => [
          styles.head,
          { opacity: unavailable ? 0.55 : pressed ? 0.9 : 1 },
        ]}
      >
        <View
          style={[
            styles.itemIcon,
            { backgroundColor: `${c.accent}26`, borderRadius: c.radius.md },
          ]}
        >
          <ItemIcon name={item.name} size={22} color={c.accent} />
        </View>

        <View style={styles.headText}>
          <Text style={[styles.itemName, { color: c.fg, fontSize: c.fontSize.base }]}>
            {item.name}
          </Text>
          <Text style={{ color: c.muted, fontSize: c.fontSize.xs }} numberOfLines={1}>
            {options.map((o) => o.choices.join(", ")).join(" · ")}
          </Text>
        </View>

        {!unavailable && (
          <ChevronDown
            size={18}
            color={c.muted}
            style={{ transform: [{ rotate: expanded ? "180deg" : "0deg" }] }}
          />
        )}
      </Pressable>

      {expanded && (
        <View style={[styles.body, { borderTopColor: c.border }]}>
          {options.map((option) => (
            <OptionPicker
              key={option.key}
              option={option}
              value={choices[option.key]}
              onChange={(key, value) =>
                setChoices((prev) => ({ ...prev, [key]: value }))
              }
              disabled={busy}
            />
          ))}

          <View style={styles.quantityRow}>
            <Text style={{ color: c.muted, fontSize: c.fontSize.xs, fontWeight: "600" }}>
              Quantity (max {MAX_QUANTITY})
            </Text>
            <QuantityControl
              quantity={quantity}
              onChange={(next) =>
                setQuantity(Math.min(MAX_QUANTITY, Math.max(1, next)))
              }
              disabled={busy}
            />
          </View>

          <View>
            <Text style={[styles.label, { color: c.muted, fontSize: c.fontSize.xs }]}>
              Desk / Room
            </Text>
            <TextInput
              value={location}
              onChangeText={(v) => {
                setLocation(v);
                if (locationError) setLocationError("");
              }}
              placeholder="e.g. 3rd floor, desk 12"
              placeholderTextColor={c.muted}
              maxLength={60}
              editable={!busy}
              accessibilityLabel="Desk or room"
              style={[
                styles.input,
                {
                  color: c.fg,
                  backgroundColor: c.bg,
                  borderColor: locationError ? c.danger : c.border,
                  borderRadius: c.radius.md,
                  fontSize: c.fontSize.sm,
                },
              ]}
            />
            {locationError ? (
              <Text style={{ color: c.danger, fontSize: c.fontSize.xs, marginTop: 4 }}>
                {locationError}
              </Text>
            ) : null}
          </View>

          <View>
            <Text style={[styles.label, { color: c.muted, fontSize: c.fontSize.xs }]}>
              Note (optional)
            </Text>
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="Extra hot, less milk..."
              placeholderTextColor={c.muted}
              maxLength={150}
              editable={!busy}
              accessibilityLabel="Note"
              style={[
                styles.input,
                {
                  color: c.fg,
                  backgroundColor: c.bg,
                  borderColor: c.border,
                  borderRadius: c.radius.md,
                  fontSize: c.fontSize.sm,
                },
              ]}
            />
          </View>

          <Button icon={Send} onPress={submit} loading={busy}>
            Place order
          </Button>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, overflow: "hidden" },
  head: { flexDirection: "row", alignItems: "center", padding: 16, gap: 14 },
  itemIcon: { width: 46, height: 46, alignItems: "center", justifyContent: "center" },
  headText: { flex: 1 },
  itemName: { fontWeight: "700", marginBottom: 2 },
  body: { borderTopWidth: 1, padding: 16, gap: 16 },
  label: { fontWeight: "600", marginBottom: 7 },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  choice: { borderWidth: 1.5, paddingHorizontal: 13, paddingVertical: 7 },
  quantityRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  quantity: { flexDirection: "row", alignItems: "center", gap: 10 },
  step: { width: 34, height: 34, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  quantityValue: { fontWeight: "700", minWidth: 20, textAlign: "center" },
  input: { height: 44, borderWidth: 1, paddingHorizontal: 12 },
});
