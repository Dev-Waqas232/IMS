import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

export const DEFAULT_EXPENSE_CATEGORIES = [
  "Bandwidth",
  "Equipment",
  "Salaries",
  "Rent",
  "Utilities",
  "Maintenance",
  "Marketing",
  "Transport",
  "Taxes",
  "Other",
] as const;

const ExpenseSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    // Free-form on purpose: the owner manages the list in company settings.
    category: { type: String, required: true, trim: true, default: "Other" },
    amount: { type: Number, required: true, min: 0 },
    date: { type: Date, required: true },
    vendor: { type: String, default: "", trim: true },
    paymentMethod: { type: String, default: "cash" },
    note: { type: String, default: "" },
  },
  { timestamps: true },
);

ExpenseSchema.index({ date: -1 });
ExpenseSchema.index({ category: 1 });

export type ExpenseDoc = InferSchemaType<typeof ExpenseSchema>;

export const Expense: Model<ExpenseDoc> = models.Expense || model("Expense", ExpenseSchema);
