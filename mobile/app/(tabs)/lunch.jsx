import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Check, ChefHat, Clock, LogIn, LogOut, WifiOff } from "lucide-react-native";

import Button from "../../src/components/Button";
import CheckedInBanner from "../../src/components/CheckedInBanner";
import Screen, { ScreenLoader, ScreenMessage } from "../../src/components/Screen";
import { useToast } from "../../src/components/Toast";
import { cancelCheckin, checkin, getWeek } from "../../src/api/lunchApi";
import { useConfirmExit } from "../../src/hooks/useConfirmExit";
import { useNow } from "../../src/hooks/useNow";
import { useTheme } from "../../src/theme/useTheme";
import { formatCountdown } from "../../src/utils/dhaka";
import { popupConfirm, popupError } from "../../src/utils/popup";
import * as haptics from "../../src/utils/haptics";

/** One dish, selectable. The chosen one is sent with the check-in. */
function DishOption({ dish, selected, onSelect, disabled }) {
  const c = useTheme();

  return (
    <Pressable
      onPress={() => {
        haptics.tapped();
        onSelect(dish.id);
      }}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      style={({ pressed }) => [
        styles.dish,
        {
          backgroundColor: selected ? `${c.accent}1a` : c.surface,
          borderColor: selected ? c.accent : c.border,
          borderRadius: c.radius.card,
          opacity: disabled ? 0.6 : pressed ? 0.9 : 1,
        },
      ]}
    >
      <View style={styles.dishText}>
        <Text style={[styles.dishName, { color: c.fg, fontSize: c.fontSize.base }]}>
          {dish.name}
        </Text>
        {dish.description ? (
          <Text style={[{ color: c.muted, fontSize: c.fontSize.xs }, styles.dishDesc]}>
            {dish.description}
          </Text>
        ) : null}
      </View>

      <View
        style={[
          styles.radio,
          { borderColor: selected ? c.accent : c.border, backgroundColor: selected ? c.accent : "transparent" },
        ]}
      >
        {selected && <Check size={13} color={c.accentFg} strokeWidth={3} />}
      </View>
    </Pressable>
  );
}

export default function Lunch() {
  const c = useTheme();
  const toast = useToast();
  const now = useNow(30000);

  // undefined = first load, null = no menu published
  const [menu, setMenu] = useState(undefined);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [selectedDishId, setSelectedDishId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // This is the first screen, so Android's back would close the app
  useConfirmExit(() => toast("Press back again to exit"));

  const checkedIn = menu?.myCheckin ?? null;
  const closed = menu?.cutoffAt ? now >= Date.parse(menu.cutoffAt) : false;

  const load = useCallback(async () => {
    try {
      const res = await getWeek();
      setMenu(res.data);
      setMessage(res.message);
      setError("");

      // Preselect, so a single dish needs no tap before checking in
      setSelectedDishId((current) => {
        const dishes = res.data?.dishes ?? [];
        if (current && dishes.some((d) => d.id === current)) return current;
        return dishes[0]?.id ?? null;
      });
    } catch (e) {
      setError(
        e.response
          ? "Could not load the lunch menu. Please try again."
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

  const handleCheckin = async () => {
    if (!selectedDishId) return;
    setBusy(true);
    try {
      await checkin(menu.id, selectedDishId);
      haptics.succeeded();
      toast("Checked in — you will have lunch tomorrow");
      await load();
    } catch (e) {
      haptics.failed();
      popupError(
        "Could not check in",
        e.response?.data?.message || "Please try again."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    const ok = await popupConfirm(
      "Cancel your check-in?",
      "You will not be counted for tomorrow's lunch.",
      "Yes, cancel"
    );
    if (!ok) return;

    setBusy(true);
    try {
      await cancelCheckin(menu.id);
      haptics.succeeded();
      toast("Check-in cancelled");
      await load();
    } catch (e) {
      haptics.failed();
      popupError(
        "Could not cancel",
        e.response?.data?.message || "Please try again."
      );
    } finally {
      setBusy(false);
    }
  };

  const body = () => {
    if (error) {
      return (
        <ScreenMessage
          icon={WifiOff}
          message="Could not load the menu"
          hint={error}
          onRetry={load}
        />
      );
    }
    if (menu === undefined) return <ScreenLoader />;
    if (menu === null) {
      return (
        <ScreenMessage
          icon={ChefHat}
          message="No menu yet"
          hint={message || "The kitchen has not decided on tomorrow. Check back a little later."}
        />
      );
    }

    const menuDate = new Date(menu.date).toLocaleDateString("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    });

    return (
      <View
        style={[
          styles.card,
          { backgroundColor: c.surface, borderColor: c.border, borderRadius: c.radius.card },
        ]}
      >
        <Text style={[styles.cardTitle, { color: c.fg, fontSize: c.fontSize.lg }]}>
          {menuDate}
        </Text>

        {/* The cut-off comes from the menu, so an admin moving it shows here */}
        <View style={styles.cutoffRow}>
          <Clock size={13} color={closed ? c.danger : c.muted} />
          <Text
            style={{
              color: closed ? c.danger : c.muted,
              fontSize: c.fontSize.xs,
            }}
          >
            {closed
              ? "Check-in has closed"
              : `Closes in ${formatCountdown(Date.parse(menu.cutoffAt) - now)}`}
          </Text>
        </View>

        {checkedIn ? (
          <View style={styles.bannerWrap}>
            <CheckedInBanner dishName={checkedIn.dishName} />
          </View>
        ) : (
          <>
            <Text style={[styles.sectionLabel, { color: c.muted, fontSize: c.fontSize.xs }]}>
              Pick your dish
            </Text>
            <View accessibilityRole="radiogroup" style={styles.dishList}>
              {menu.dishes.map((dish) => (
                <DishOption
                  key={dish.id}
                  dish={dish}
                  selected={dish.id === selectedDishId}
                  onSelect={setSelectedDishId}
                  disabled={busy || closed}
                />
              ))}
            </View>
          </>
        )}

        {checkedIn ? (
          <Button
            variant="danger"
            icon={LogOut}
            onPress={handleCancel}
            loading={busy}
            disabled={closed}
            style={styles.action}
          >
            Cancel check-in
          </Button>
        ) : (
          <Button
            icon={LogIn}
            onPress={handleCheckin}
            loading={busy}
            disabled={closed || !selectedDishId}
            style={styles.action}
          >
            Check in
          </Button>
        )}
      </View>
    );
  };

  return (
    <Screen
      title="Lunch"
      subtitle="Will you have lunch tomorrow?"
      onRefresh={onRefresh}
      refreshing={refreshing}
    >
      {body()}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, padding: 18 },
  cardTitle: { fontWeight: "700" },
  cutoffRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 5 },
  bannerWrap: { marginTop: 16 },
  sectionLabel: { fontWeight: "600", marginTop: 20, marginBottom: 8 },
  dishList: { gap: 8 },
  dish: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  dishText: { flex: 1 },
  dishName: { fontWeight: "600" },
  dishDesc: { marginTop: 2 },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 12,
  },
  action: { marginTop: 20 },
});
