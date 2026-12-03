import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudSun,
  Moon,
  Snowflake,
  Sun,
  Sunrise,
  Zap,
} from "lucide-react-native";

import { getDhakaWeather } from "../api/weatherApi";
import { useAuth } from "../context/AuthContext";
import { useNow } from "../hooks/useNow";
import { useTheme } from "../theme/useTheme";

// Dhaka is UTC+6 all year
const DHAKA_OFFSET = 6 * 60 * 60 * 1000;

/**
 * The greeting changes through the day, so the app reads as something that
 * knows when you opened it rather than a page that always says the same.
 */
function greetingFor(now) {
  const hour = new Date(now + DHAKA_OFFSET).getUTCHours();

  if (hour < 12) return { text: "Good morning", Icon: Sunrise };
  if (hour < 17) return { text: "Good afternoon", Icon: Sun };
  return { text: "Good evening", Icon: Moon };
}

const WEATHER_ICON = {
  clear: Sun,
  partly: CloudSun,
  cloudy: Cloud,
  fog: CloudFog,
  rain: CloudDrizzle,
  snow: Snowflake,
  storm: Zap,
};

/**
 * Dhaka's weather, refreshed hourly. It is decoration: a failure leaves it
 * null and the header shows the greeting alone.
 */
function useWeather() {
  const [weather, setWeather] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const load = () =>
      getDhakaWeather().then((w) => {
        if (!cancelled) setWeather(w);
      });

    void load();
    const id = setInterval(load, 60 * 60 * 1000);

    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  return weather;
}

/** The first name, which is what a greeting should use. */
function firstNameOf(user) {
  const full = (user?.fullName ?? "").trim();
  if (!full) return "";
  return full.split(/\s+/)[0];
}

/**
 * The top of every signed-in screen: who is signed in, what time of day it
 * is, and the weather outside.
 *
 * Sign-out is not here: it lives in the Me tab, where account actions
 * belong and where a stray tap cannot reach it.
 */
export default function ScreenHeader() {
  const c = useTheme();
  const { user } = useAuth();
  // Re-renders on the hour boundary without a timer per screen
  const now = useNow(60000);
  const weather = useWeather();

  const { text, Icon } = greetingFor(now);
  const name = firstNameOf(user);
  const WeatherIcon = weather ? WEATHER_ICON[weather.kind] ?? Cloud : null;

  return (
    <View
      style={[
        styles.row,
        {
          backgroundColor: c.surface,
          borderColor: c.border,
          borderRadius: c.radius.pill,
        },
      ]}
    >
      <View style={styles.greeting}>
        <Icon size={15} color={c.accent} />
        <Text
          style={[styles.text, { color: c.muted, fontSize: c.fontSize.sm }]}
          numberOfLines={1}
        >
          {text}
          {name ? (
            <Text style={{ color: c.fg, fontWeight: "700" }}>, {name}</Text>
          ) : null}
        </Text>
      </View>

      {weather && (
        <View
          style={[
            styles.weather,
            { backgroundColor: `${c.accent}14`, borderRadius: c.radius.pill },
          ]}
          accessibilityLabel={`Dhaka, ${weather.temperature} degrees, ${weather.label}`}
        >
          <WeatherIcon size={13} color={c.accent} />
          <Text
            style={{ color: c.accent, fontSize: c.fontSize.xs, fontWeight: "600" }}
          >
            {weather.temperature}&deg;
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 18,
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 6,
    borderWidth: 1,
  },
  greeting: { flexDirection: "row", alignItems: "center", gap: 7, flex: 1 },
  text: { flex: 1 },
  weather: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
});
