import axios from "axios";

/**
 * Dhaka's current weather, from Open-Meteo.
 *
 * Open-Meteo needs no API key, which is what makes it usable from a mobile
 * app at all: a key shipped in an app binary is a key anyone can read out
 * of it.
 *
 * This is decoration, not data the app depends on, so every failure returns
 * null and the header simply shows nothing.
 */

// Dhaka
const LATITUDE = 23.8103;
const LONGITUDE = 90.4125;

const client = axios.create({
  baseURL: "https://api.open-meteo.com/v1",
  timeout: 6000,
});

/**
 * WMO weather codes, grouped into the handful of states worth showing on a
 * line of text. The full table has 28 values and most of the distinctions
 * (drizzle vs light drizzle) do not change what anyone does.
 */
function describe(code) {
  if (code === 0) return { label: "Clear", kind: "clear" };
  if (code <= 2) return { label: "Partly cloudy", kind: "partly" };
  if (code === 3) return { label: "Cloudy", kind: "cloudy" };
  if (code <= 48) return { label: "Foggy", kind: "fog" };
  if (code <= 57) return { label: "Drizzle", kind: "rain" };
  if (code <= 67) return { label: "Rain", kind: "rain" };
  if (code <= 77) return { label: "Snow", kind: "snow" };
  if (code <= 82) return { label: "Showers", kind: "rain" };
  if (code <= 86) return { label: "Snow showers", kind: "snow" };
  return { label: "Thunderstorm", kind: "storm" };
}

export async function getDhakaWeather() {
  try {
    const res = await client.get("/forecast", {
      params: {
        latitude: LATITUDE,
        longitude: LONGITUDE,
        current: "temperature_2m,weather_code",
        timezone: "Asia/Dhaka",
      },
    });

    const current = res.data?.current;
    if (!current) return null;

    return {
      temperature: Math.round(current.temperature_2m),
      ...describe(current.weather_code),
    };
  } catch {
    // Offline, rate limited, or the service is down. The header hides itself.
    return null;
  }
}
