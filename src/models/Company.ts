import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { DEFAULT_EXPENSE_CATEGORIES } from "@/models/Expense";

const CompanySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, default: "", trim: true },
    phone: { type: String, default: "", trim: true },
    address: { type: String, default: "", trim: true },
    website: { type: String, default: "", trim: true },
    logo: { type: String, default: "" }, // base64 data URL
    currency: { type: String, default: "PKR" },
    dueDays: { type: Number, default: 7, min: 0, max: 60 },
    warningDays: { type: Number, default: 3, min: 0, max: 30 },
    invoicePrefix: { type: String, default: "INV" },
    invoiceSeq: { type: Number, default: 0 },
    /** Owner-managed expense categories (see /api/categories and the Categories page). */
    expenseCategories: { type: [String], default: () => [...DEFAULT_EXPENSE_CATEGORIES] },
  },
  { timestamps: true },
);

export type CompanyDoc = InferSchemaType<typeof CompanySchema> & { _id: string };

export const Company: Model<InferSchemaType<typeof CompanySchema>> =
  models.Company || model("Company", CompanySchema);
