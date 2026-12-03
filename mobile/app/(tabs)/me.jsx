import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Constants from "expo-constants";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Bell,
  Building2,
  Hash,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Moon,
  Pencil,
  ShieldCheck,
  Sun,
  User,
  Vibrate,
} from "lucide-react-native";

import ControlledInput from "../../src/components/ControlledInput";
import FormSheet from "../../src/components/FormSheet";
import Screen from "../../src/components/Screen";
import SettingRow from "../../src/components/SettingRow";
import { useToast } from "../../src/components/Toast";
import { useAuth } from "../../src/context/AuthContext";
import { useTheme } from "../../src/theme/useTheme";
import * as haptics from "../../src/utils/haptics";
import { getPrefs, setPref } from "../../src/utils/prefs";
import { popupConfirm } from "../../src/utils/popup";
import {
  hasPushPermission,
  registerForPush,
  unregisterPush,
} from "../../src/utils/push";
import { changePasswordSchema, profileSchema } from "../../src/utils/validators";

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
      {title ? (
        <Text style={[styles.sectionTitle, { color: c.muted, fontSize: c.fontSize.xs }]}>
          {title}
        </Text>
      ) : null}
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

/** Reads an API error into one sentence worth showing. */
function messageFrom(e, fallback) {
  if (!e.response) return "Cannot reach the server. Check your connection.";

  const data = e.response.data;
  // Validation failures arrive as { errors: { field: message } }
  if (data?.errors) return Object.values(data.errors)[0];
  return data?.message || fallback;
}

export default function Me() {
  const c = useTheme();
  const toast = useToast();
  const { user, signOut, isAdmin, updateProfile, changePassword } = useAuth();

  const [prefs, setPrefs] = useState(null);
  const [pushAllowed, setPushAllowed] = useState(false);

  const [sheet, setSheet] = useState(null); // "name" | "password" | null
  const [sheetError, setSheetError] = useState("");

  const nameForm = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: { fullName: "" },
  });

  const passwordForm = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });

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
        // Drop the API's copy too, or the server keeps sending
        void unregisterPush();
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

  const openNameSheet = () => {
    nameForm.reset({ fullName: user?.fullName ?? "" });
    setSheetError("");
    setSheet("name");
  };

  const openPasswordSheet = () => {
    passwordForm.reset();
    setSheetError("");
    setSheet("password");
  };

  const closeSheet = () => {
    setSheet(null);
    setSheetError("");
  };

  const submitName = nameForm.handleSubmit(async ({ fullName }) => {
    setSheetError("");
    try {
      await updateProfile({ fullName });
      haptics.succeeded();
      toast("Name updated");
      closeSheet();
    } catch (e) {
      haptics.failed();
      setSheetError(messageFrom(e, "Could not update your name."));
    }
  });

  // Every session ends on success, so the app returns to login on its own
  const submitPassword = passwordForm.handleSubmit(
    async ({ currentPassword, newPassword }) => {
      setSheetError("");
      try {
        await changePassword({ currentPassword, newPassword });
        haptics.succeeded();
        closeSheet();
      } catch (e) {
        haptics.failed();
        setSheetError(messageFrom(e, "Could not change your password."));
      }
    }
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
  const busy = nameForm.formState.isSubmitting || passwordForm.formState.isSubmitting;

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
        <SettingRow
          icon={Pencil}
          label="Full name"
          value={user?.fullName}
          onPress={openNameSheet}
        />
        {/* Email and employee ID identify the account at sign-in, so they
            are an admin's to change, not the user's */}
        <SettingRow icon={Mail} label="Email" value={user?.email} />
        <SettingRow icon={Hash} label="Employee ID" value={user?.employeeId} />
        <SettingRow
          icon={KeyRound}
          label="Change password"
          onPress={openPasswordSheet}
          last
        />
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
          icon={c.isDark ? Moon : Sun}
          label="Dark mode"
          value={c.isDark ? "On" : "Off"}
          toggled={c.isDark}
          onToggle={() => {
            haptics.tapped();
            c.toggleTheme();
          }}
          last
        />
      </Section>

      <Section title="ABOUT">
        <SettingRow icon={Building2} label="Manush Tech" value={`Version ${version}`} last />
      </Section>

      <Section>
        <SettingRow icon={LogOut} label="Sign out" onPress={handleSignOut} danger last />
      </Section>

      <FormSheet
        visible={sheet === "name"}
        title="Full name"
        subtitle="This is the name on the lunch report."
        onClose={closeSheet}
        onSubmit={submitName}
        submitLabel="Save"
        submitting={nameForm.formState.isSubmitting}
        error={sheetError}
      >
        <ControlledInput
          control={nameForm.control}
          name="fullName"
          label="Full name"
          icon={User}
          placeholder="Your full name"
          autoComplete="name"
          returnKeyType="done"
          onSubmitEditing={submitName}
          editable={!busy}
        />
      </FormSheet>

      <FormSheet
        visible={sheet === "password"}
        title="Change password"
        subtitle="You will be signed out of every device afterwards."
        onClose={closeSheet}
        onSubmit={submitPassword}
        submitLabel="Change password"
        submitting={passwordForm.formState.isSubmitting}
        error={sheetError}
      >
        <ControlledInput
          control={passwordForm.control}
          name="currentPassword"
          label="Current password"
          icon={Lock}
          placeholder="Your current password"
          secure
          autoCapitalize="none"
          autoComplete="current-password"
          editable={!busy}
          style={styles.field}
        />
        <ControlledInput
          control={passwordForm.control}
          name="newPassword"
          label="New password"
          icon={KeyRound}
          placeholder="Create a strong password"
          secure
          autoCapitalize="none"
          autoComplete="new-password"
          editable={!busy}
          style={styles.field}
        />
        <ControlledInput
          control={passwordForm.control}
          name="confirmPassword"
          label="Confirm new password"
          icon={ShieldCheck}
          placeholder="Re-enter the new password"
          secure
          autoCapitalize="none"
          autoComplete="new-password"
          returnKeyType="go"
          onSubmitEditing={submitPassword}
          editable={!busy}
        />
      </FormSheet>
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
  field: { marginBottom: 14 },
});
