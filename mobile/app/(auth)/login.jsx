import { useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Lock, Mail } from "lucide-react-native";

import Button from "../../src/components/Button";
import ControlledInput from "../../src/components/ControlledInput";
import SteamingCup from "../../src/components/SteamingCup";
import { useAuth } from "../../src/context/AuthContext";
import { useTheme } from "../../src/theme/useTheme";
import { COMPANY_DOMAIN, loginSchema } from "../../src/utils/validators";

export default function Login() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { signIn } = useAuth();
  const passwordRef = useRef(null);

  // The web client puts this in react-hook-form's "root" error; there is no
  // root field to render against here, so it is its own state.
  const [formError, setFormError] = useState("");

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  // Same cases the web client handles, plus one for a request that never
  // reached the server: on a phone that is the common failure.
  const onSubmit = async (data) => {
    setFormError("");
    try {
      await signIn(data);
      // _layout redirects once the user is set, so nothing to navigate here
    } catch (e) {
      const status = e.response?.status;
      const message = e.response?.data?.message;

      if (!e.response) {
        setFormError("Cannot reach the server. Check your connection.");
      } else if (status === 429) {
        setFormError("Too many attempts. Please wait a minute and try again.");
      } else if (status === 401) {
        setFormError(message || "Invalid email or password.");
      } else {
        setFormError(message || "Something went wrong. Please try again.");
      }
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: c.bg }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 24,
            paddingBottom: insets.bottom + 32,
          },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brand}>
          <SteamingCup size={68} />
        </View>

        <Text style={[styles.title, { color: c.fg, fontSize: c.fontSize.xxl }]}>
          Welcome back
        </Text>
        <Text style={[styles.subtitle, { color: c.muted, fontSize: c.fontSize.sm }]}>
          Log in with your company email
        </Text>

        {formError ? (
          <View
            style={[
              styles.banner,
              { backgroundColor: `${c.danger}1a`, borderRadius: c.radius.md },
            ]}
          >
            <Text
              style={[styles.bannerText, { color: c.danger, fontSize: c.fontSize.sm }]}
            >
              {formError}
            </Text>
          </View>
        ) : null}

        <ControlledInput
          control={control}
          name="email"
          label="Email"
          icon={Mail}
          placeholder={`you@${COMPANY_DOMAIN}`}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          editable={!isSubmitting}
          style={styles.field}
        />

        <ControlledInput
          control={control}
          name="password"
          inputRef={passwordRef}
          label="Password"
          icon={Lock}
          placeholder="Enter your password"
          secure
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={handleSubmit(onSubmit)}
          editable={!isSubmitting}
          style={styles.field}
        />

        <Button
          onPress={handleSubmit(onSubmit)}
          loading={isSubmitting}
          style={styles.submit}
        >
          {isSubmitting ? "Logging in..." : "Login"}
        </Button>

        <View style={styles.footer}>
          <Text style={{ color: c.muted, fontSize: c.fontSize.sm }}>
            Don&apos;t have an account?{" "}
          </Text>
          <Pressable
            onPress={() => router.push("/(auth)/register")}
            disabled={isSubmitting}
            accessibilityRole="link"
            hitSlop={8}
          >
            <Text
              style={{ color: c.accent, fontSize: c.fontSize.sm, fontWeight: "600" }}
            >
              Register
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  // flexGrow lets the form sit in the middle of a tall screen while
  // still scrolling once the keyboard is up
  content: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 16 },
  brand: { alignItems: "center", marginBottom: 20 },
  title: { fontWeight: "700", letterSpacing: -0.5, textAlign: "center" },
  subtitle: { marginTop: 4, marginBottom: 28, textAlign: "center" },
  banner: { paddingHorizontal: 14, paddingVertical: 11, marginBottom: 16 },
  bannerText: { fontWeight: "500" },
  field: { marginBottom: 16 },
  submit: { marginTop: 8 },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 24,
  },
});
