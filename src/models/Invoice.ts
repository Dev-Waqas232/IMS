import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

export const INVOICE_STATUSES = ["unpaid", "partial", "paid", "void"] as const;
export const PAYMENT_METHODS = ["cash", "bank", "card", "mobile_wallet", "other", "credit"] as const;

const PaymentSchema = new Schema(
  {
    amount: { type: Number, required: true, min: 0 },
    method: { type: String, enum: PAYMENT_METHODS, default: "cash" },
    date: { type: Date, required: true },
    reference: { type: String, default: "" },
    note: { type: String, default: "" },
    recordedBy: { type: Schema.Types.ObjectId, ref: "Admin", default: null },
  },
  { timestamps: true },
);

const InvoiceSchema = new Schema(
  {
    number: { type: String, required: true, unique: true },
    subscriber: { type: Schema.Types.ObjectId, ref: "Subscriber", required: true },
    planName: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    periodStart: { type: Date, required: true },
    periodEnd: { type: Date, required: true },
    issueDate: { type: Date, required: true },
    dueDate: { type: Date, required: true },
    status: { type: String, enum: INVOICE_STATUSES, default: "unpaid" },
    amountPaid: { type: Number, default: 0 },
    payments: { type: [PaymentSchema], default: [] },
    voidReason: { type: String, default: "" },
  },
  { timestamps: true },
);

InvoiceSchema.index({ subscriber: 1, periodStart: 1 }, { unique: true });
InvoiceSchema.index({ status: 1, dueDate: 1 });
InvoiceSchema.index({ "payments.date": 1 });

export type InvoiceDoc = InferSchemaType<typeof InvoiceSchema>;

export const Invoice: Model<InvoiceDoc> = models.Invoice || model("Invoice", InvoiceSchema);
