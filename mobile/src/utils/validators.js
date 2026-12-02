import Constants from "expo-constants";
import { z } from "zod";

// Company email domain. Override it with EXPO_PUBLIC_COMPANY_EMAIL_DOMAIN,
// or through app.json -> extra. The web client reads the same value from
// VITE_COMPANY_EMAIL_DOMAIN; the server enforces it either way.
export const COMPANY_DOMAIN = (
  process.env.EXPO_PUBLIC_COMPANY_EMAIL_DOMAIN ||
  Constants.expoConfig?.extra?.companyEmailDomain ||
  "manush.tech"
).toLowerCase();

// The server enforces the same rule in ChangePasswordDto and the
// registration DTO; keeping one copy here stops them drifting apart.
const STRONG_PASSWORD =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

const PASSWORD_MESSAGE =
  "Password must be 8+ characters with uppercase, lowercase, number and special character";

const fullNameField = z
  .string()
  .trim()
  .min(1, "Full name is required")
  .regex(/^[\p{L}\p{M} ]{3,60}$/u, "Full name must be 3 to 60 letters");

const emailField = z
  .string()
  .trim()
  .min(1, "Email is required")
  .email("Enter a valid email address");

const companyEmailField = emailField.refine(
  (v) => v.toLowerCase().endsWith("@" + COMPANY_DOMAIN),
  "Only Manush Tech company email is allowed"
);

export const loginSchema = z.object({
  email: companyEmailField,
  password: z.string().min(1, "Password is required"),
});

export const registerSchema = z
  .object({
    fullName: fullNameField,
    employeeId: z
      .string()
      .trim()
      .min(1, "Employee ID is required")
      .regex(/^[A-Za-z0-9-]{3,20}$/, "Enter a valid Employee ID"),
    phone: z
      .string()
      .trim()
      .min(1, "Phone number is required")
      .regex(/^(\+?88)?01[3-9]\d{8}$/, "Enter a valid Bangladeshi phone number"),
    email: companyEmailField,
    password: z
      .string()
      .min(1, "Password is required")
      .regex(STRONG_PASSWORD, PASSWORD_MESSAGE),
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

// Editing the profile. Only the fields PATCH /auth/me accepts: email and
// employee ID identify the account at sign-in and stay with an admin.
export const profileSchema = z.object({
  fullName: fullNameField,
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Your current password is required"),
    newPassword: z
      .string()
      .min(1, "A new password is required")
      .regex(STRONG_PASSWORD, PASSWORD_MESSAGE),
    confirmPassword: z.string().min(1, "Please confirm your new password"),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  })
  // The server rejects this too; catching it here saves a round trip
  .refine((d) => d.newPassword !== d.currentPassword, {
    message: "Your new password must be different",
    path: ["newPassword"],
  });
