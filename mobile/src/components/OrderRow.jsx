import { Pressable, StyleSheet, Text, View } from "react-native";
import { X } from "lucide-react-native";

import OrderProgress from "./OrderProgress";
import StatusBadge from "./StatusBadge";
import { useTheme } from "../theme/useTheme";
import * as haptics from "../utils/haptics";

/**
 * One of the user's own orders. Only a PENDING order can be cancelled: once
 * the tea server has started preparing it, the API refuses.
 */
export default function OrderRow({ order, onCancel }) {
  const c = useTheme();

  const placedAt = new Date(order.createdAt).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Dhaka",
  });

  // options arrives as { sugar: "Less", milk: "Yes" }
  const chosen = order.options ? Object.values(order.options).join(", ") : "";
  const details = [chosen, order.location].filter(Boolean).join(" · ");

  const cancellable = order.status === "PENDING";

  return (
    <View
      style={[
        styles.row,
        { backgroundColor: c.surface, borderColor: c.border, borderRadius: c.radius.md },
      ]}
    >
      <View style={styles.main}>
        <View style={styles.titleRow}>
          <Text style={[styles.name, { color: c.fg, fontSize: c.fontSize.sm }]}>
            {order.itemName}
          </Text>
          <Text style={{ color: c.muted, fontSize: c.fontSize.xs }}>
            x {order.quantity}
          </Text>
          <StatusBadge status={order.status} />
        </View>

        {details ? (
          <Text
            style={[styles.details, { color: c.muted, fontSize: c.fontSize.xs }]}
            numberOfLines={1}
          >
            {details}
          </Text>
        ) : null}

        {order.note ? (
          <Text
            style={[styles.details, { color: c.muted, fontSize: c.fontSize.xs }]}
            numberOfLines={1}
          >
            &ldquo;{order.note}&rdquo;
          </Text>
        ) : null}

        <Text style={[styles.time, { color: c.muted, fontSize: c.fontSize.xs }]}>
          {placedAt}
        </Text>

        {/* Only while it is still moving; a finished order needs no track */}
        {(order.status === "PENDING" || order.status === "PREPARING") && (
          <OrderProgress status={order.status} />
        )}
      </View>

      {cancellable && (
        <Pressable
          onPress={() => {
            haptics.warned();
            onCancel(order);
          }}
          accessibilityRole="button"
          accessibilityLabel={`Cancel ${order.itemName}`}
          hitSlop={8}
          style={({ pressed }) => [
            styles.cancel,
            { borderRadius: c.radius.sm, opacity: pressed ? 0.6 : 1 },
          ]}
        >
          <X size={16} color={c.danger} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderWidth: 1,
    padding: 13,
    gap: 10,
  },
  main: { flex: 1 },
  titleRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 7 },
  name: { fontWeight: "600" },
  details: { marginTop: 3 },
  time: { marginTop: 3 },
  cancel: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
});
