import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Check, ChefHat, ClipboardCheck, Timer, WifiOff, X } from "lucide-react-native";

import Screen, { ScreenLoader, ScreenMessage } from "../../src/components/Screen";
import StatusBadge from "../../src/components/StatusBadge";
import { useToast } from "../../src/components/Toast";
import { getAdminOrders, updateOrderStatus } from "../../src/api/adminSnacksApi";
import { useConfirmExit } from "../../src/hooks/useConfirmExit";
import { useNow } from "../../src/hooks/useNow";
import { useTheme } from "../../src/theme/useTheme";
import * as haptics from "../../src/utils/haptics";
import { popupConfirm, popupError } from "../../src/utils/popup";

// The web client polls every 10s; the tea server works from this screen
const POLL_MS = 10000;

// Mirrors allowedTransitions in SnacksService: anything else is a 400
const NEXT_STATUS = {
  PENDING: [
    { status: "PREPARING", label: "Start", icon: ChefHat, variant: "accent" },
    { status: "CANCELLED", label: "Cancel", icon: X, variant: "danger" },
  ],
  PREPARING: [
    { status: "SERVED", label: "Served", icon: Check, variant: "success" },
    { status: "CANCELLED", label: "Cancel", icon: X, variant: "danger" },
  ],
  SERVED: [],
  CANCELLED: [],
};

function ActionButton({ action, onPress, disabled }) {
  const c = useTheme();
  const tint = { accent: c.accent, success: c.success, danger: c.danger }[
    action.variant
  ];
  const Icon = action.icon;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={action.label}
      style={({ pressed }) => [
        styles.action,
        {
          backgroundColor: `${tint}1a`,
          borderColor: tint,
          borderRadius: c.radius.md,
          opacity: disabled ? 0.5 : pressed ? 0.75 : 1,
        },
      ]}
    >
      <Icon size={15} color={tint} />
      <Text style={{ color: tint, fontSize: c.fontSize.xs, fontWeight: "700" }}>
        {action.label}
      </Text>
    </Pressable>
  );
}

// How long an order has been waiting before it starts looking late
const LATE_AFTER_MIN = 10;

function AdminOrderCard({ order, onAdvance, busy, now }) {
  const c = useTheme();

  const placedAt = new Date(order.createdAt).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Dhaka",
  });

  // Age matters more than the clock time here: it answers "who has been
  // waiting longest", which is the order to work in
  const open = order.status === "PENDING" || order.status === "PREPARING";
  const waitingMin = Math.max(
    0,
    Math.floor((now - Date.parse(order.createdAt)) / 60000)
  );
  const late = open && waitingMin >= LATE_AFTER_MIN;

  const chosen = order.options ? Object.values(order.options).join(", ") : "";
  const actions = NEXT_STATUS[order.status] ?? [];

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: c.surface, borderColor: c.border, borderRadius: c.radius.card },
      ]}
    >
      <View style={styles.cardHead}>
        <Text style={[styles.itemName, { color: c.fg, fontSize: c.fontSize.base }]}>
          {order.itemName}
        </Text>
        <Text style={{ color: c.muted, fontSize: c.fontSize.sm }}>
          x {order.quantity}
        </Text>
        <View style={styles.spacer} />
        <StatusBadge status={order.status} />
      </View>

      {/* Where to take it is the one thing the tea server must not miss */}
      <Text style={[styles.location, { color: c.fg, fontSize: c.fontSize.sm }]}>
        {order.location}
      </Text>

      {chosen ? (
        <Text style={{ color: c.muted, fontSize: c.fontSize.xs, marginTop: 3 }}>
          {chosen}
        </Text>
      ) : null}

      {order.note ? (
        <Text
          style={[
            styles.note,
            { color: c.warning, fontSize: c.fontSize.xs, borderLeftColor: c.warning },
          ]}
        >
          {order.note}
        </Text>
      ) : null}

      <View style={styles.timeRow}>
        <Text style={{ color: c.muted, fontSize: c.fontSize.xs }}>{placedAt}</Text>
        {open && (
          <View style={styles.waiting}>
            <Timer size={12} color={late ? c.danger : c.muted} />
            <Text
              style={{
                color: late ? c.danger : c.muted,
                fontSize: c.fontSize.xs,
                fontWeight: late ? "700" : "500",
              }}
            >
              {waitingMin < 1 ? "just now" : `waiting ${waitingMin}m`}
            </Text>
          </View>
        )}
      </View>

      {actions.length > 0 && (
        <View style={styles.actions}>
          {actions.map((action) => (
            <ActionButton
              key={action.status}
              action={action}
              disabled={busy}
              onPress={() => onAdvance(order, action)}
            />
          ))}
        </View>
      )}
    </View>
  );
}

export default function AdminOrders() {
  const c = useTheme();
  const toast = useToast();

  // Keeps the waiting times moving between polls
  const now = useNow(30000);

  const [orders, setOrders] = useState(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState(null);

  // This is the first screen, so Android's back would close the app
  useConfirmExit(() => toast("Press back again to exit"));

  const load = useCallback(async () => {
    try {
      setOrders(await getAdminOrders());
      setError("");
    } catch (e) {
      setError(
        e.response
          ? "Could not load orders. Please try again."
          : "Cannot reach the server. Check your connection."
      );
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const id = setInterval(() => {
      getAdminOrders()
        .then(setOrders)
        .catch(() => {});
    }, POLL_MS);
    return () => clearInterval(id);
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  }, [load]);

  const handleAdvance = async (order, action) => {
    if (action.status === "CANCELLED") {
      const ok = await popupConfirm(
        "Cancel this order?",
        `${order.itemName} for ${order.location}`,
        "Yes, cancel"
      );
      if (!ok) return;
    }

    setBusyId(order.id);
    try {
      await updateOrderStatus(order.id, action.status);
      haptics.succeeded();
      toast(
        action.status === "CANCELLED" ? "Order cancelled" : `Marked ${action.label}`
      );
      await load();
    } catch (e) {
      haptics.failed();
      popupError(
        "Could not update",
        e.response?.data?.message || "Please try again."
      );
    } finally {
      setBusyId(null);
    }
  };

  // Open orders first, and oldest first within those: that is the queue
  const { open, done } = useMemo(() => {
    const list = orders ?? [];
    const isOpen = (o) => o.status === "PENDING" || o.status === "PREPARING";
    return {
      open: list
        .filter(isOpen)
        .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)),
      done: list.filter((o) => !isOpen(o)),
    };
  }, [orders]);

  return (
    <Screen
      title="Snack orders"
      subtitle={open.length > 0 ? `${open.length} waiting` : "Nothing waiting"}
      onRefresh={onRefresh}
      refreshing={refreshing}
    >
      {error ? (
        <ScreenMessage
          icon={WifiOff}
          message="Could not load orders"
          hint={error}
          onRetry={load}
        />
      ) : orders === null ? (
        <ScreenLoader />
      ) : (
        <>
          {open.length === 0 ? (
            <ScreenMessage
              icon={ClipboardCheck}
              message="All caught up"
              hint="New orders will show up here."
            />
          ) : (
            <View style={styles.list}>
              {open.map((order) => (
                <AdminOrderCard
                  key={order.id}
                  order={order}
                  onAdvance={handleAdvance}
                  busy={busyId === order.id}
                  now={now}
                />
              ))}
            </View>
          )}

          {done.length > 0 && (
            <View style={styles.section}>
              <Text
                style={[styles.sectionTitle, { color: c.muted, fontSize: c.fontSize.sm }]}
              >
                Earlier today
              </Text>
              <View style={styles.list}>
                {done.map((order) => (
                  <AdminOrderCard
                    key={order.id}
                    order={order}
                    onAdvance={handleAdvance}
                    busy={false}
                    now={now}
                  />
                ))}
              </View>
            </View>
          )}
        </>
      )}

    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  timeRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 6 },
  waiting: { flexDirection: "row", alignItems: "center", gap: 4 },
  card: { borderWidth: 1, padding: 15 },
  cardHead: { flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 7 },
  itemName: { fontWeight: "700" },
  spacer: { flex: 1 },
  location: { fontWeight: "600" },
  note: {
    marginTop: 7,
    paddingLeft: 9,
    borderLeftWidth: 2.5,
    fontStyle: "italic",
  },
  actions: { flexDirection: "row", gap: 8, marginTop: 14 },
  action: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 42,
    borderWidth: 1.5,
  },
  section: { marginTop: 28 },
  sectionTitle: { fontWeight: "700", marginBottom: 10 },
});
