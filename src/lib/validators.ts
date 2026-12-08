import { z } from "zod";

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");
const optStr = z.string().trim().max(500).optional().default("");
// ~1 MB file → ~1.37 MB as base64 data URL
const imageDataUrl = z
  .string()
  .max(1_400_000, "Image must be under 1 MB")
  .refine((v) => v === "" || /^data:image\/(png|jpe?g|webp|gif|svg\+xml);base64,/.test(v), "Invalid image")
  .optional();

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1, "Password is required"),
});

export const planSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  downloadMbps: z.coerce.number().min(0),
  uploadMbps: z.coerce.number().min(0),
  dataCapGB: z.union([z.coerce.number().min(0), z.null()]).optional().default(null),
  price: z.coerce.number().min(0),
  description: optStr,
  isActive: z.boolean().optional().default(true),
});

export const subscriberSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  email: z.union([z.string().trim().toLowerCase().email(), z.literal("")]).optional().default(""),
  phone: z.string().trim().min(3, "Phone is required").max(40),
  cnic: optStr,
  address: optStr,
  area: optStr,
  connectionId: optStr,
  plan: z.string().regex(/^[a-f\d]{24}$/i, "Select a plan"),
  startDate: dateStr,
  notes: z.string().max(2000).optional().default(""),
});

export const subscriberUpdateSchema = subscriberSchema.omit({ startDate: true }).partial();

export const subscriberStatusSchema = z.object({
  status: z.enum(["active", "suspended", "inactive"]),
});

export const paymentSchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  method: z.enum(["cash", "bank", "card", "mobile_wallet", "other"]).default("cash"),
  date: dateStr,
  reference: optStr,
  note: optStr,
  /**
   * Where money beyond this invoice's balance should go. Anything not allocated
   * to a charge is kept as credit.
   */
  allocations: z
    .array(
      z.object({
        charge: z.string().regex(/^[a-f\d]{24}$/i, "Invalid charge"),
        amount: z.coerce.number().positive(),
      }),
    )
    .optional()
    .default([]),
});

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

/** A one-off thing a customer owes for: hardware, cable, an installation job. */
export const chargeSchema = z.object({
  subscriber: objectId,
  title: z.string().trim().min(1, "Describe what this is for").max(160),
  note: z.string().trim().max(2000).optional().default(""),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  date: dateStr,
  /** Optional: what it cost us, written as a company expense at the same time. */
  costAmount: z.coerce.number().min(0).optional().default(0),
  costCategory: z.string().trim().max(60).optional().default(""),
  /** Settled on the spot — records a payment for the full amount immediately. */
  paidNow: z.boolean().optional().default(false),
  paidMethod: z.enum(["cash", "bank", "card", "mobile_wallet", "other"]).default("cash"),
});

export const chargeUpdateSchema = chargeSchema
  .omit({ subscriber: true, paidNow: true, paidMethod: true, costAmount: true, costCategory: true })
  .partial();

export const chargePaymentSchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  method: z.enum(["cash", "bank", "card", "mobile_wallet", "other"]).default("cash"),
  date: dateStr,
  reference: optStr,
  note: optStr,
});

export const creditSchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  method: z.enum(["cash", "bank", "card", "mobile_wallet", "other"]).default("cash"),
  date: dateStr,
  reference: optStr,
  note: optStr,
});

export const voidSchema = z.object({ reason: z.string().trim().max(300).optional().default("") });

export const expenseSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(120),
  category: z.string().trim().min(1, "Category is required").max(40),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  date: dateStr,
  vendor: optStr,
  paymentMethod: z.string().trim().max(40).optional().default("cash"),
  note: optStr,
});

export const companySchema = z.object({
  name: z.string().trim().min(1, "Company name is required").max(120),
  email: z.union([z.string().trim().email(), z.literal("")]).optional().default(""),
  phone: optStr,
  address: optStr,
  website: optStr,
  logo: imageDataUrl,
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "Use a 3-letter currency code"),
  warningDays: z.coerce.number().int().min(0).max(30),
  invoicePrefix: z.string().trim().min(1).max(10),
});

export const profileSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  email: z.string().trim().toLowerCase().email(),
  avatar: imageDataUrl,
});

const password = z.string().min(8, "Password must be at least 8 characters").max(128);

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: password,
});

export const inviteSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  email: z.string().trim().toLowerCase().email(),
  password,
});

export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Use at least 2 characters")
    .max(40, "Keep it under 40 characters")
    .regex(/^[\p{L}\p{N} &\-\/\.']+$/u, "Letters, numbers and - & / . only"),
});

export const categoryRenameSchema = z.object({
  from: z.string().trim().min(1),
  to: z
    .string()
    .trim()
    .min(2, "Use at least 2 characters")
    .max(40, "Keep it under 40 characters")
    .regex(/^[\p{L}\p{N} &\-\/\.']+$/u, "Letters, numbers and - & / . only"),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10),
  password,
});
