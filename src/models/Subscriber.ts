import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

export const SUBSCRIBER_STATUSES = ["active", "suspended", "inactive"] as const;
export type SubscriberStatus = (typeof SUBSCRIBER_STATUSES)[number];

/**
 * One movement of a subscriber's credit: "in" = money taken in advance,
 * "applied" = spent on an invoice, "returned" = an application reversed
 * because the credit-funded payment was deleted.
 */
const CreditEntrySchema = new Schema(
  {
    amount: { type: Number, required: true, min: 0 },
    kind: { type: String, enum: ["in", "applied", "returned"], required: true },
    date: { type: Date, required: true },
    method: { type: String, default: "cash" },
    reference: { type: String, default: "" },
    note: { type: String, default: "" },
    invoice: { type: Schema.Types.ObjectId, ref: "Invoice", default: null },
    invoiceNumber: { type: String, default: "" },
    recordedBy: { type: Schema.Types.ObjectId, ref: "Admin", default: null },
  },
  { timestamps: true },
);

const SubscriberSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, default: "", lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    cnic: { type: String, default: "", trim: true },
    address: { type: String, default: "", trim: true },
    area: { type: String, default: "", trim: true },
    connectionId: { type: String, default: "", trim: true },
    plan: { type: Schema.Types.ObjectId, ref: "Plan", required: true },
    status: { type: String, enum: SUBSCRIBER_STATUSES, default: "active" },
    startDate: { type: Date, required: true },
    anchorDay: { type: Number, required: true, min: 1, max: 31 },
    nextBillingDate: { type: Date, required: true },
    notes: { type: String, default: "" },
    /** Money held in advance, applied automatically to the next invoices. */
    credit: { type: Number, default: 0, min: 0 },
    creditEntries: { type: [CreditEntrySchema], default: [] },
  },
  { timestamps: true },
);

SubscriberSchema.index({ status: 1, nextBillingDate: 1 });
SubscriberSchema.index({ name: "text", phone: "text", email: "text", connectionId: "text" });

export type SubscriberDoc = InferSchemaType<typeof SubscriberSchema>;

export const Subscriber: Model<SubscriberDoc> =
  models.Subscriber || model("Subscriber", SubscriberSchema);
