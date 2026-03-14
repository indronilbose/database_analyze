import { z } from "zod";

const emailSchema = z.string().trim().min(1, "Email is required").email("Please enter a valid email address");
const passwordSchema = z.string().trim().min(1, "Password is required");
const phnNumberSchema = z.string().trim().min(1, "Phone number is required").regex(/^[+]?[\d\s]{7,15}$/, "Invalid phone number");

export const loginSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

const passwordValidation = z.string()
  .trim()
  .min(8, "Password must be at least 8 characters")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
  .regex(/[a-z]/, "Password must contain at least one lowercase letter")
  .regex(/[0-9]/, "Password must contain at least one number")
  .regex(/[^A-Za-z0-9]/, "Password must contain at least one special character");

export const signUpSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required"),
  lastName: z.string().trim().min(1, "Last name is required"),
  company: z.string().trim().min(1, "Company is required"),
  phn_number: phnNumberSchema,
  email: emailSchema,
  password: passwordValidation,
  confirmPassword: z.string().trim().min(1, "Please confirm your password"),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const updatePasswordSchema = z.object({
  currentPassword: z.string().trim().min(1, "Current password is required"),
  newPassword: passwordValidation,
  confirmPassword: z.string().trim().min(1, "Please confirm your new password"),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

export type LoginData = z.infer<typeof loginSchema>;
export type SignUpData = z.infer<typeof signUpSchema>;
export type ForgotPasswordData = z.infer<typeof forgotPasswordSchema>;
export type UpdatePasswordData = z.infer<typeof updatePasswordSchema>;

const createValidator = <T extends z.ZodTypeAny>(schema: T) => (data: any) => {
  const result = schema.safeParse(data);
  if (!result.success) {
    const errors: Record<string, string> = {};
    result.error.issues.forEach((issue) => {
      const path = issue.path[0];
      if (typeof path === "string") {
        errors[path] = issue.message;
      }
    });
    return { success: false, errors };
  }
  return { success: true, data: result.data as z.infer<T> };
};

export const validateLogin = createValidator(loginSchema);
export const validateSignUp = createValidator(signUpSchema);
export const validateForgotPassword = createValidator(forgotPasswordSchema);
export const validateUpdatePassword = createValidator(updatePasswordSchema);
