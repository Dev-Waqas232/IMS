import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { INVOICE_STATUSES, PAYMENT_METHODS } from "@/models/Invoice";

/**
 * A one-off thing a customer owes for outside their subscription: a router, a
 * reel of cable, an installation job. It is money the customer owes us, so it
 * never belongs in the Expense collection (that is the company's own spending).
 *
 * Charges settle on their own. They are deliberately kept out of Invoice.amount
 * so the billing cycle, the cutoff rule and the period maths stay untouched, and
 * an unpaid router never disconnects anybody.
 */
export const CHARGE_STATUSES = INVOICE_STATUSES;

const ChargePaymentSchema = new Schema(
  {
    amount: { type: Number, required: true, min: 0 },
    method: { type: String, enum: PAYMENT_METHODS, default: "cash" },
    date: { type: Date, required: true },
    reference: { type: String, default: "" },
    note: { type: String, default: "" },
    /** Set when the money arrived as part of an invoice payment. */
    invoice: { type: Schema.Types.ObjectId, ref: "Invoice", default: null },
    recordedBy: { type: Schema.Types.ObjectId, ref: "Admin", default: null },
  },
  { timestamps: true },
);

const ChargeSchema = new Schema(
  {
    subscriber: { type: Schema.Types.ObjectId, ref: "Subscriber", required: true },
    title: { type: String, required: true, trim: true },
    note: { type: String, default: "", trim: true },
    amount: { type: Number, required: true, min: 0 },
    date: { type: Date, required: true },
    status: { type: String, enum: CHARGE_STATUSES, default: "unpaid" },
    amountPaid: { type: Number, default: 0 },
    payments: { type: [ChargePaymentSchema], default: [] },
    /** What the hardware or job cost us, and the company expense it created. */
    costAmount: { type: Number, default: 0, min: 0 },
    costExpense: { type: Schema.Types.ObjectId, ref: "Expense", default: null },
    voidReason: { type: String, default: "" },
  },
  { timestamps: true },
);

ChargeSchema.index({ subscriber: 1, date: -1 });
ChargeSchema.index({ status: 1, date: -1 });
ChargeSchema.index({ "payments.date": 1 });

export type ChargeDoc = InferSchemaType<typeof ChargeSchema>;

export const Charge: Model<ChargeDoc> = models.Charge || model("Charge", ChargeSchema);
