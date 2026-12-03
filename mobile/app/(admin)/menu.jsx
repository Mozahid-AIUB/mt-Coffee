import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Clock, Plus, Save, Trash2 } from "lucide-react-native";

import Button from "../../src/components/Button";
import Screen, { ScreenLoader, ScreenMessage } from "../../src/components/Screen";
import { useToast } from "../../src/components/Toast";
import {
  createMenu,
  deleteMenu,
  getNextMenu,
  updateMenu,
} from "../../src/api/adminLunchApi";
import { useNow } from "../../src/hooks/useNow";
import { useTheme } from "../../src/theme/useTheme";
import {
  DEFAULT_CUTOFF_TIME,
  cutoffTimeOf,
  formatCountdown,
  todayYmd,
} from "../../src/utils/dhaka";
import { popupConfirm, popupError } from "../../src/utils/popup";

const BLANK_DISH = { name: "", description: "" };

/**
 * Tomorrow, in Dhaka time.
 *
 * Every day, not only Sunday to Thursday: an admin can publish a menu for
 * any date, so skipping the weekend would publish for the wrong one.
 */
function tomorrow() {
  const d = new Date(`${todayYmd()}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

function DishRow({ dish, index, onChange, onRemove, removable, disabled }) {
  const c = useTheme();

  const field = (key, placeholder, maxLength) => (
    <TextInput
      value={dish[key]}
      onChangeText={(v) => onChange(index, key, v)}
      placeholder={placeholder}
      placeholderTextColor={c.muted}
      maxLength={maxLength}
      editable={!disabled}
      accessibilityLabel={placeholder}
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
  );

  return (
    <View style={styles.dishRow}>
      <View style={styles.dishFields}>
        {field("name", `Dish ${index + 1}`, 100)}
        {field("description", "Description (optional)", 200)}
      </View>

      {removable && (
        <Pressable
          onPress={() => onRemove(index)}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={`Remove dish ${index + 1}`}
          hitSlop={8}
          style={({ pressed }) => [styles.remove, { opacity: pressed ? 0.5 : 1 }]}
        >
          <Trash2 size={17} color={c.danger} />
        </Pressable>
      )}
    </View>
  );
}

export default function AdminMenu() {
  const c = useTheme();
  const toast = useToast();
  const now = useNow(30000);

  // undefined = loading, null = nothing published for the next working day
  const [menu, setMenu] = useState(undefined);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);

  const [dishes, setDishes] = useState([{ ...BLANK_DISH }]);
  const [cutoffTime, setCutoffTime] = useState(DEFAULT_CUTOFF_TIME);

  const load = useCallback(async () => {
    try {
      const next = await getNextMenu();
      setMenu(next);
      setError("");

      setDishes(
        next?.dishes?.length
          ? next.dishes.map((d) => ({ name: d.name, description: d.description ?? "" }))
          : [{ ...BLANK_DISH }]
      );
      setCutoffTime(cutoffTimeOf(next?.cutoffAt));
    } catch (e) {
      setError(
        e.response
          ? "Could not load the menu. Please try again."
          : "Cannot reach the server. Check your connection."
      );
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  }, [load]);

  const changeDish = (index, key, value) =>
    setDishes((prev) =>
      prev.map((d, i) => (i === index ? { ...d, [key]: value } : d))
    );

  const removeDish = (index) =>
    setDishes((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));

  const save = async () => {
    const cleaned = dishes
      .map((d) => ({
        name: d.name.trim(),
        description: d.description.trim() || undefined,
      }))
      .filter((d) => d.name);

    if (cleaned.length === 0) {
      popupError("Nothing to save", "Add at least one dish.");
      return;
    }

    const names = cleaned.map((d) => d.name.toLowerCase());
    if (new Set(names).size !== names.length) {
      popupError("Duplicate dish", "Each dish needs a different name.");
      return;
    }

    setBusy(true);
    try {
      if (menu) {
        await updateMenu(menu.id, { dishes: cleaned, cutoffTime });
        toast("Menu updated");
      } else {
        await createMenu(tomorrow(), cleaned, cutoffTime);
        toast("Menu published");
      }
      await load();
    } catch (e) {
      popupError(
        "Could not save",
        e.response?.data?.message || "Please try again."
      );
    } finally {
      setBusy(false);
    }
  };

  // Allowed while check-in is open, even with check-ins: only the dishes are
  // frozen then, not the cut-off
  const saveCutoffOnly = async () => {
    setBusy(true);
    try {
      await updateMenu(menu.id, { cutoffTime });
      toast("Check-in time updated");
      await load();
    } catch (e) {
      popupError(
        "Could not update",
        e.response?.data?.message || "Please try again."
      );
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    const ok = await popupConfirm(
      "Delete this menu?",
      "Employees will not be able to check in until a new one is published.",
      "Yes, delete"
    );
    if (!ok) return;

    setBusy(true);
    try {
      await deleteMenu(menu.id);
      toast("Menu deleted");
      await load();
    } catch (e) {
      popupError(
        "Could not delete",
        e.response?.data?.message || "Please try again."
      );
    } finally {
      setBusy(false);
    }
  };

  if (error) {
    return (
      <Screen title="Lunch menu" onRefresh={onRefresh} refreshing={refreshing}>
        <ScreenMessage message={error} onRetry={load} />
      </Screen>
    );
  }

  if (menu === undefined) {
    return (
      <Screen title="Lunch menu">
        <ScreenLoader />
      </Screen>
    );
  }

  const menuDate = menu ? new Date(menu.date) : new Date(`${tomorrow()}T00:00:00Z`);
  const dateLabel = menuDate.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });

  const checkins = menu?.dishes?.reduce((n, d) => n + (d.checkinCount ?? 0), 0) ?? 0;
  const closed = menu?.cutoffAt ? now >= Date.parse(menu.cutoffAt) : false;

  return (
    <Screen
      title="Lunch menu"
      subtitle={menu ? dateLabel : `Publish for ${dateLabel}`}
      onRefresh={onRefresh}
      refreshing={refreshing}
    >
      <View
        style={[
          styles.card,
          { backgroundColor: c.surface, borderColor: c.border, borderRadius: c.radius.card },
        ]}
      >
        {/* Check-in time, movable even after people have checked in */}
        <Text style={[styles.label, { color: c.muted, fontSize: c.fontSize.xs }]}>
          Check-in closes at (evening before)
        </Text>
        <View style={styles.cutoffRow}>
          <TextInput
            value={cutoffTime}
            onChangeText={setCutoffTime}
            placeholder={DEFAULT_CUTOFF_TIME}
            placeholderTextColor={c.muted}
            keyboardType="numbers-and-punctuation"
            maxLength={5}
            editable={!busy}
            accessibilityLabel="Check-in closing time, 24-hour"
            style={[
              styles.timeInput,
              {
                color: c.fg,
                backgroundColor: c.bg,
                borderColor: c.border,
                borderRadius: c.radius.md,
                fontSize: c.fontSize.base,
              },
            ]}
          />
          {cutoffTime !== DEFAULT_CUTOFF_TIME && (
            <Pressable
              onPress={() => setCutoffTime(DEFAULT_CUTOFF_TIME)}
              disabled={busy}
              accessibilityRole="button"
              hitSlop={6}
              style={({ pressed }) => [
                styles.reset,
                { borderColor: c.border, borderRadius: c.radius.md, opacity: pressed ? 0.6 : 1 },
              ]}
            >
              <Text style={{ color: c.muted, fontSize: c.fontSize.xs, fontWeight: "600" }}>
                Reset to 22:00
              </Text>
            </Pressable>
          )}
        </View>

        {menu?.cutoffAt ? (
          <View style={styles.statusRow}>
            <Clock size={13} color={closed ? c.danger : c.muted} />
            <Text style={{ color: closed ? c.danger : c.muted, fontSize: c.fontSize.xs }}>
              {closed
                ? "Check-in has closed"
                : `Closes in ${formatCountdown(Date.parse(menu.cutoffAt) - now)}`}
              {checkins > 0 ? ` · ${checkins} checked in` : ""}
            </Text>
          </View>
        ) : null}

        {/* Dishes. The API refuses to replace these once anybody has checked
            in, so the save button below changes with it. */}
        <Text style={[styles.label, styles.dishLabel, { color: c.muted, fontSize: c.fontSize.xs }]}>
          Dishes
        </Text>

        <View style={styles.dishList}>
          {dishes.map((dish, index) => (
            <DishRow
              key={index}
              dish={dish}
              index={index}
              onChange={changeDish}
              onRemove={removeDish}
              removable={dishes.length > 1}
              disabled={busy || checkins > 0}
            />
          ))}
        </View>

        {checkins > 0 ? (
          <Text style={[styles.hint, { color: c.muted, fontSize: c.fontSize.xs }]}>
            The dishes are locked because employees have already checked in. The
            check-in time can still be changed.
          </Text>
        ) : (
          <Pressable
            onPress={() => setDishes((prev) => [...prev, { ...BLANK_DISH }])}
            disabled={busy}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.addDish,
              { borderColor: c.border, borderRadius: c.radius.md, opacity: pressed ? 0.6 : 1 },
            ]}
          >
            <Plus size={15} color={c.muted} />
            <Text style={{ color: c.muted, fontSize: c.fontSize.xs, fontWeight: "600" }}>
              Add dish
            </Text>
          </Pressable>
        )}

        {checkins > 0 ? (
          <Button icon={Save} onPress={saveCutoffOnly} loading={busy} style={styles.save}>
            Update check-in time
          </Button>
        ) : (
          <Button icon={Save} onPress={save} loading={busy} style={styles.save}>
            {menu ? "Save menu" : "Publish menu"}
          </Button>
        )}

        {menu && checkins === 0 && (
          <Button variant="danger" icon={Trash2} onPress={remove} disabled={busy} style={styles.delete}>
            Delete menu
          </Button>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, padding: 16 },
  label: { fontWeight: "600", marginBottom: 7 },
  dishLabel: { marginTop: 22 },
  cutoffRow: { flexDirection: "row", alignItems: "center", gap: 9 },
  timeInput: {
    width: 92,
    height: 46,
    borderWidth: 1,
    paddingHorizontal: 12,
    textAlign: "center",
    fontWeight: "600",
  },
  reset: { borderWidth: 1.5, paddingHorizontal: 12, paddingVertical: 9 },
  statusRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 9 },
  dishList: { gap: 12 },
  dishRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  dishFields: { flex: 1, gap: 7 },
  input: { height: 44, borderWidth: 1, paddingHorizontal: 12 },
  remove: { width: 36, height: 44, alignItems: "center", justifyContent: "center" },
  addDish: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 40,
    borderWidth: 1.5,
    borderStyle: "dashed",
    marginTop: 12,
  },
  hint: { marginTop: 12, lineHeight: 17 },
  save: { marginTop: 20 },
  delete: { marginTop: 10 },
});
