import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Clock, CupSoda, WifiOff } from "lucide-react-native";

import Screen, { ScreenLoader, ScreenMessage } from "../../src/components/Screen";
import SnackItemCard from "../../src/components/SnackItemCard";
import { useToast } from "../../src/components/Toast";
import OrderRow from "../../src/components/OrderRow";
import {
  cancelOrder,
  getItems,
  getMyOrders,
  placeOrder,
} from "../../src/api/snacksApi";
import { useNow } from "../../src/hooks/useNow";
import { useTheme } from "../../src/theme/useTheme";
import { formatClock, snackServiceOpen } from "../../src/utils/dhaka";
import { popupConfirm, popupError } from "../../src/utils/popup";

// Matches the web client: new orders appear without a manual refresh
const POLL_MS = 15000;

export default function Snacks() {
  const c = useTheme();
  const toast = useToast();
  const now = useNow(10000);

  const [items, setItems] = useState(null);
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const serviceOpen = snackServiceOpen(now);

  const load = useCallback(async () => {
    try {
      const [loadedItems, loadedOrders] = await Promise.all([
        getItems(),
        getMyOrders(),
      ]);
      setItems(loadedItems);
      setOrders(loadedOrders);
      setError("");
    } catch (e) {
      setError(
        e.response
          ? "Could not load snacks. Please try again."
          : "Cannot reach the server. Check your connection."
      );
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Only the orders are polled; the item list rarely changes
  useEffect(() => {
    const id = setInterval(() => {
      getMyOrders()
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

  const handleOrder = async (payload) => {
    try {
      await placeOrder(payload);
      toast("Order placed");
      setOrders(await getMyOrders());
    } catch (e) {
      popupError(
        "Could not place order",
        e.response?.data?.message || "Please try again."
      );
      throw e;
    }
  };

  const handleCancel = async (order) => {
    const ok = await popupConfirm(
      "Cancel this order?",
      `${order.itemName} x ${order.quantity}`,
      "Yes, cancel"
    );
    if (!ok) return;

    try {
      await cancelOrder(order.id);
      toast("Order cancelled");
      setOrders(await getMyOrders());
    } catch (e) {
      popupError(
        "Could not cancel",
        e.response?.data?.message || "Please try again."
      );
    }
  };

  return (
    <Screen
      title="Snacks"
      subtitle="Order tea or coffee between 8:00 AM and 8:00 PM"
      onRefresh={onRefresh}
      refreshing={refreshing}
    >
      {/* Service hours, with a live clock so a closed service is explained */}
      <View
        style={[
          styles.banner,
          {
            backgroundColor: serviceOpen ? `${c.success}26` : c.surface2,
            borderRadius: c.radius.md,
          },
        ]}
      >
        <Clock size={15} color={serviceOpen ? c.success : c.muted} />
        <Text
          style={[
            styles.bannerText,
            { color: serviceOpen ? c.success : c.muted, fontSize: c.fontSize.sm },
          ]}
        >
          {serviceOpen ? "Open now, until 8:00 PM" : "Closed. Opens at 8:00 AM"}
        </Text>
        <Text style={{ color: serviceOpen ? c.success : c.muted, fontSize: c.fontSize.xs }}>
          {formatClock(now)}
        </Text>
      </View>

      {error ? (
        <ScreenMessage
          icon={WifiOff}
          message="Could not load snacks"
          hint={error}
          onRetry={load}
        />
      ) : !items ? (
        <ScreenLoader />
      ) : items.length === 0 ? (
        <ScreenMessage
          icon={CupSoda}
          message="Nothing on the menu"
          hint="Tea and coffee will show up here once they are available."
        />
      ) : (
        <View style={styles.items}>
          {items.map((item) => (
            <SnackItemCard
              key={item.id}
              item={item}
              serviceOpen={serviceOpen}
              onOrder={handleOrder}
            />
          ))}
        </View>
      )}

      {orders.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: c.fg, fontSize: c.fontSize.lg }]}>
            My orders today
          </Text>
          <View style={styles.orders}>
            {orders.map((order) => (
              <OrderRow key={order.id} order={order} onCancel={handleCancel} />
            ))}
          </View>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 20,
  },
  bannerText: { flex: 1, fontWeight: "600" },
  items: { gap: 12 },
  section: { marginTop: 32 },
  sectionTitle: { fontWeight: "700", marginBottom: 12 },
  orders: { gap: 8 },
});
