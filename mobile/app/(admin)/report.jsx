import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ChevronLeft, ChevronRight } from "lucide-react-native";

import Screen, { ScreenLoader, ScreenMessage } from "../../src/components/Screen";
import { getReport } from "../../src/api/adminLunchApi";
import { useTheme } from "../../src/theme/useTheme";
import { formatDate, dayNameOf, todayYmd } from "../../src/utils/dhaka";

/** Steps a date by whole days, skipping Friday and Saturday. */
function shiftWorkingDay(ymd, direction) {
  const d = new Date(`${ymd}T00:00:00.000Z`);
  do {
    d.setUTCDate(d.getUTCDate() + direction);
  } while (d.getUTCDay() === 5 || d.getUTCDay() === 6);
  return d.toISOString().slice(0, 10);
}

/**
 * One dish's share of the day's check-ins, as a bar. A phone has no room for
 * a chart library, and a proportional bar answers the same question.
 */
function DishBar({ name, count, total }) {
  const c = useTheme();
  const share = total > 0 ? count / total : 0;

  return (
    <View style={styles.bar}>
      <View style={styles.barHead}>
        <Text style={[styles.barName, { color: c.fg, fontSize: c.fontSize.sm }]} numberOfLines={1}>
          {name}
        </Text>
        <Text style={{ color: c.muted, fontSize: c.fontSize.sm, fontWeight: "600" }}>
          {count}
        </Text>
      </View>
      <View style={[styles.track, { backgroundColor: c.surface2, borderRadius: c.radius.pill }]}>
        <View
          style={[
            styles.fill,
            {
              backgroundColor: c.accent,
              borderRadius: c.radius.pill,
              width: `${Math.max(share * 100, share > 0 ? 4 : 0)}%`,
            },
          ]}
        />
      </View>
    </View>
  );
}

export default function AdminReport() {
  const c = useTheme();

  const [date, setDate] = useState(() => todayYmd());
  const [report, setReport] = useState(undefined);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (forDate) => {
    try {
      setReport(await getReport(forDate));
      setError("");
    } catch (e) {
      setError(
        e.response
          ? "Could not load the report. Please try again."
          : "Cannot reach the server. Check your connection."
      );
    }
  }, []);

  useEffect(() => {
    setReport(undefined);
    void load(date);
  }, [date, load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await load(date);
    } finally {
      setRefreshing(false);
    }
  }, [date, load]);

  const DayStep = ({ icon: Icon, direction, label, disabled }) => (
    <Pressable
      onPress={() => setDate((d) => shiftWorkingDay(d, direction))}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => [
        styles.step,
        {
          borderColor: c.border,
          borderRadius: c.radius.md,
          opacity: disabled ? 0.35 : pressed ? 0.6 : 1,
        },
      ]}
    >
      <Icon size={18} color={c.fg} />
    </Pressable>
  );

  // Future days have nothing to report on yet
  const atToday = date >= todayYmd();

  return (
    <Screen title="Lunch report" onRefresh={onRefresh} refreshing={refreshing}>
      <View style={styles.dateBar}>
        <DayStep icon={ChevronLeft} direction={-1} label="Previous working day" />
        <View style={styles.dateText}>
          <Text style={[styles.dayName, { color: c.fg, fontSize: c.fontSize.base }]}>
            {dayNameOf(date)}
          </Text>
          <Text style={{ color: c.muted, fontSize: c.fontSize.xs }}>
            {formatDate(date)}
          </Text>
        </View>
        <DayStep
          icon={ChevronRight}
          direction={1}
          label="Next working day"
          disabled={atToday}
        />
      </View>

      {error ? (
        <ScreenMessage message={error} onRetry={() => load(date)} />
      ) : report === undefined ? (
        <ScreenLoader />
      ) : !report || report.total === 0 ? (
        <ScreenMessage message="Nobody checked in for this day." />
      ) : (
        <>
          <View
            style={[
              styles.total,
              { backgroundColor: c.surface, borderColor: c.border, borderRadius: c.radius.card },
            ]}
          >
            <Text style={[styles.totalValue, { color: c.accent }]}>{report.total}</Text>
            <Text style={{ color: c.muted, fontSize: c.fontSize.sm }}>
              {report.total === 1 ? "lunch to prepare" : "lunches to prepare"}
            </Text>
          </View>

          {report.perDish.length > 0 && (
            <View
              style={[
                styles.card,
                { backgroundColor: c.surface, borderColor: c.border, borderRadius: c.radius.card },
              ]}
            >
              <Text style={[styles.cardTitle, { color: c.fg, fontSize: c.fontSize.base }]}>
                By dish
              </Text>
              <View style={styles.bars}>
                {report.perDish
                  .slice()
                  .sort((a, b) => b.count - a.count)
                  .map((dish) => (
                    <DishBar
                      key={dish.name}
                      name={dish.name}
                      count={dish.count}
                      total={report.total}
                    />
                  ))}
              </View>
            </View>
          )}

          {report.employees?.length > 0 && (
            <View
              style={[
                styles.card,
                { backgroundColor: c.surface, borderColor: c.border, borderRadius: c.radius.card },
              ]}
            >
              <Text style={[styles.cardTitle, { color: c.fg, fontSize: c.fontSize.base }]}>
                Who checked in
              </Text>
              <View>
                {report.employees.map((employee, index) => (
                  <View
                    key={`${employee.employeeId}-${index}`}
                    style={[
                      styles.employee,
                      index > 0 && { borderTopWidth: 1, borderTopColor: c.border },
                    ]}
                  >
                    <View style={styles.employeeText}>
                      <Text
                        style={[styles.employeeName, { color: c.fg, fontSize: c.fontSize.sm }]}
                        numberOfLines={1}
                      >
                        {employee.fullName}
                      </Text>
                      <Text style={{ color: c.muted, fontSize: c.fontSize.xs }}>
                        {employee.employeeId}
                      </Text>
                    </View>
                    <Text
                      style={{ color: c.accent, fontSize: c.fontSize.xs, fontWeight: "600" }}
                      numberOfLines={1}
                    >
                      {employee.dishName}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* CSV export stays on the web client: nothing to download to here */}
          <Text style={[styles.footnote, { color: c.muted, fontSize: c.fontSize.xs }]}>
            Export to CSV from the web dashboard.
          </Text>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  dateBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  step: { width: 42, height: 42, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  dateText: { alignItems: "center" },
  dayName: { fontWeight: "700" },
  total: {
    borderWidth: 1,
    paddingVertical: 22,
    alignItems: "center",
    marginBottom: 14,
  },
  totalValue: { fontSize: 44, fontWeight: "800", letterSpacing: -1.5 },
  card: { borderWidth: 1, padding: 16, marginBottom: 14 },
  cardTitle: { fontWeight: "700", marginBottom: 14 },
  bars: { gap: 14 },
  bar: {},
  barHead: { flexDirection: "row", justifyContent: "space-between", gap: 10, marginBottom: 6 },
  barName: { flex: 1, fontWeight: "600" },
  track: { height: 8, overflow: "hidden" },
  fill: { height: "100%" },
  employee: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 11,
  },
  employeeText: { flex: 1 },
  employeeName: { fontWeight: "600" },
  footnote: { textAlign: "center", marginTop: 4 },
});
