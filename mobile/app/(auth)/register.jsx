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
import { Hash, Lock, Mail, Phone, ShieldCheck, User } from "lucide-react-native";

import Button from "../../src/components/Button";
import ControlledInput from "../../src/components/ControlledInput";
import { register as registerUser } from "../../src/api/authApi";
import { useTheme } from "../../src/theme/useTheme";
import { COMPANY_DOMAIN, registerSchema } from "../../src/utils/validators";
import { popupSuccess } from "../../src/utils/popup";

export default function Register() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [formError, setFormError] = useState("");

  // Focus moves down the form as each field is submitted
  const employeeIdRef = useRef(null);
  const phoneRef = useRef(null);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmRef = useRef(null);

  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: "",
      employeeId: "",
      phone: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = async (data) => {
    setFormError("");
    try {
      await registerUser({
        fullName: data.fullName,
        employeeId: data.employeeId,
        phone: data.phone,
        email: data.email,
        password: data.password,
      });
      await popupSuccess(
        "Registration successful!",
        "You can now login with your credentials."
      );
      // Back to login with the stack cleared: registering is finished,
      // so there is nothing to go back to
      router.dismissAll?.();
      router.replace("/(auth)/login");
    } catch (e) {
      const status = e.response?.status;
      const message = e.response?.data?.message;

      if (!e.response) {
        setFormError("Cannot reach the server. Check your connection.");
      } else if (status === 429) {
        setFormError("Too many attempts. Please wait a minute and try again.");
      } else if (status === 409) {
        setFormError(
          message ||
            "An account with this email, employee ID, or phone already exists."
        );
      } else if (status === 422) {
        // The API's field errors arrive as { errors: { field: message } }
        const fields = e.response?.data?.errors;
        setFormError(
          fields ? Object.values(fields)[0] : message || "Please check your details."
        );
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
          { paddingTop: 16, paddingBottom: insets.bottom + 32 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={[styles.subtitle, { color: c.muted, fontSize: c.fontSize.sm }]}>
          Join Manush Tech Lunch &amp; Snacks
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
          name="fullName"
          label="Full Name"
          icon={User}
          placeholder="Your full name"
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          onSubmitEditing={() => employeeIdRef.current?.focus()}
          editable={!isSubmitting}
          style={styles.field}
        />

        <ControlledInput
          control={control}
          name="employeeId"
          inputRef={employeeIdRef}
          label="Employee ID"
          icon={Hash}
          placeholder="e.g. MT-1024"
          autoCapitalize="characters"
          returnKeyType="next"
          onSubmitEditing={() => phoneRef.current?.focus()}
          editable={!isSubmitting}
          style={styles.field}
        />

        <ControlledInput
          control={control}
          name="phone"
          inputRef={phoneRef}
          label="Phone Number"
          icon={Phone}
          placeholder="01XXXXXXXXX"
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          returnKeyType="next"
          onSubmitEditing={() => emailRef.current?.focus()}
          editable={!isSubmitting}
          style={styles.field}
        />

        <ControlledInput
          control={control}
          name="email"
          inputRef={emailRef}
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
          placeholder="Create a strong password"
          secure
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="next"
          onSubmitEditing={() => confirmRef.current?.focus()}
          editable={!isSubmitting}
          style={styles.field}
        />

        <ControlledInput
          control={control}
          name="confirmPassword"
          inputRef={confirmRef}
          label="Confirm Password"
          icon={ShieldCheck}
          placeholder="Re-enter your password"
          secure
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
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
          {isSubmitting ? "Creating account..." : "Register"}
        </Button>

        <View style={styles.footer}>
          <Text style={{ color: c.muted, fontSize: c.fontSize.sm }}>
            Already have an account?{" "}
          </Text>
          <Pressable
            onPress={() => {
              // The header's back arrow does the same; this keeps the stack
              // from growing if someone bounces between the two screens
              if (router.canGoBack()) router.back();
              else router.replace("/(auth)/login");
            }}
            disabled={isSubmitting}
            accessibilityRole="link"
            hitSlop={8}
          >
            <Text
              style={{ color: c.accent, fontSize: c.fontSize.sm, fontWeight: "600" }}
            >
              Login
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 16 },
  subtitle: { marginTop: 4, marginBottom: 24 },
  banner: { paddingHorizontal: 14, paddingVertical: 11, marginBottom: 16 },
  bannerText: { fontWeight: "500" },
  field: { marginBottom: 14 },
  submit: { marginTop: 10 },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 20,
  },
});
