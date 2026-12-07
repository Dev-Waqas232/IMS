import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

export const SUBSCRIBER_STATUSES = ["active", "suspended", "inactive"] as const;
export type SubscriberStatus = (typeof SUBSCRIBER_STATUSES)[number];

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
  },
  { timestamps: true },
);

SubscriberSchema.index({ status: 1, nextBillingDate: 1 });
SubscriberSchema.index({ name: "text", phone: "text", email: "text", connectionId: "text" });

export type SubscriberDoc = InferSchemaType<typeof SubscriberSchema>;

export const Subscriber: Model<SubscriberDoc> =
  models.Subscriber || model("Subscriber", SubscriberSchema);
