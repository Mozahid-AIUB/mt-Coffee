import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Constants from "expo-constants";
import {
  Bell,
  Building2,
  Hash,
  LogOut,
  Mail,
  Moon,
  Phone,
  Vibrate,
} from "lucide-react-native";

import Screen from "../../src/components/Screen";
import SettingRow from "../../src/components/SettingRow";
import { useToast } from "../../src/components/Toast";
import { useAuth } from "../../src/context/AuthContext";
import { useTheme } from "../../src/theme/useTheme";
import { getPrefs, setPref } from "../../src/utils/prefs";
import { hasPushPermission, registerForPush } from "../../src/utils/push";
import { popupConfirm } from "../../src/utils/popup";

/** The round badge with the user's initials. */
function Avatar({ name }) {
  const c = useTheme();

  const initials = (name ?? "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <View style={[styles.avatar, { backgroundColor: c.accent }]}>
      <Text style={[styles.initials, { color: c.accentFg }]}>
        {initials || "?"}
      </Text>
    </View>
  );
}

/** A titled group of setting rows. */
function Section({ title, children }) {
  const c = useTheme();

  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: c.muted, fontSize: c.fontSize.xs }]}>
        {title}
      </Text>
      <View
        style={[
          styles.card,
          { backgroundColor: c.surface, borderColor: c.border, borderRadius: c.radius.card },
        ]}
      >
        {children}
      </View>
    </View>
  );
}

export default function Me() {
  const c = useTheme();
  const toast = useToast();
  const { user, signOut, isAdmin } = useAuth();

  const [prefs, setPrefs] = useState(null);
  const [pushAllowed, setPushAllowed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const [stored, allowed] = await Promise.all([
        getPrefs(),
        hasPushPermission(),
      ]);
      if (cancelled) return;
      setPrefs(stored);
      setPushAllowed(allowed);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const update = useCallback(async (key, value) => {
    setPrefs((prev) => ({ ...prev, [key]: value }));
    await setPref(key, value);
  }, []);

  // Turning notifications on has to ask the system first
  const toggleNotifications = useCallback(
    async (next) => {
      if (!next) {
        await update("notifications", false);
        return;
      }

      const token = await registerForPush();

      if (!token) {
        setPushAllowed(false);
        toast("Allow notifications in your phone's settings", "error");
        return;
      }

      setPushAllowed(true);
      await update("notifications", true);
      toast("Notifications on");
    },
    [update, toast]
  );

  const handleSignOut = async () => {
    const ok = await popupConfirm(
      "Sign out?",
      "You will need your password to sign back in.",
      "Sign out"
    );
    if (ok) await signOut();
  };

  const version = Constants.expoConfig?.version ?? "1.0.0";

  return (
    <Screen header={false}>
      <View style={styles.profile}>
        <Avatar name={user?.fullName} />
        <Text style={[styles.name, { color: c.fg, fontSize: c.fontSize.xl }]}>
          {user?.fullName ?? "—"}
        </Text>
        <View
          style={[
            styles.rolePill,
            { backgroundColor: `${c.accent}1a`, borderRadius: c.radius.pill },
          ]}
        >
          <Text style={{ color: c.accent, fontSize: c.fontSize.xs, fontWeight: "700" }}>
            {isAdmin ? "Tea service" : "Employee"}
          </Text>
        </View>
      </View>

      <Section title="ACCOUNT">
        <SettingRow icon={Mail} label="Email" value={user?.email} />
        <SettingRow icon={Hash} label="Employee ID" value={user?.employeeId} />
        <SettingRow icon={Phone} label="Phone" value={user?.phone} last />
      </Section>

      <Section title="PREFERENCES">
        <SettingRow
          icon={Bell}
          label="Notifications"
          value={
            !prefs
              ? "Loading..."
              : pushAllowed
                ? "Lunch reminders and order updates"
                : "Not allowed on this device yet"
          }
          toggled={prefs?.notifications ?? false}
          onToggle={toggleNotifications}
          disabled={!prefs}
        />
        <SettingRow
          icon={Vibrate}
          label="Haptics"
          value="Vibrate on taps and confirmations"
          toggled={prefs?.haptics ?? true}
          onToggle={(v) => update("haptics", v)}
          disabled={!prefs}
        />
        <SettingRow
          icon={Moon}
          label="Appearance"
          value="Follows your phone's setting"
          last
        />
      </Section>

      <Section title="ABOUT">
        <SettingRow icon={Building2} label="Manush Tech" value={`Version ${version}`} last />
      </Section>

      <Section title=" ">
        <SettingRow icon={LogOut} label="Sign out" onPress={handleSignOut} danger last />
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  profile: { alignItems: "center", paddingTop: 12, paddingBottom: 26 },
  avatar: {
    width: 74,
    height: 74,
    borderRadius: 37,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 13,
  },
  initials: { fontSize: 27, fontWeight: "700", letterSpacing: 0.5 },
  name: { fontWeight: "700", marginBottom: 7 },
  rolePill: { paddingHorizontal: 11, paddingVertical: 4 },
  section: { marginBottom: 22 },
  sectionTitle: { fontWeight: "700", letterSpacing: 0.7, marginBottom: 7, marginLeft: 4 },
  card: { borderWidth: 1, overflow: "hidden" },
});
