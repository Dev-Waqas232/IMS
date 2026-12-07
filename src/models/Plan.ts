import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const PlanSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    downloadMbps: { type: Number, required: true, min: 0 },
    uploadMbps: { type: Number, required: true, min: 0 },
    dataCapGB: { type: Number, default: null }, // null = unlimited
    price: { type: Number, required: true, min: 0 },
    description: { type: String, default: "", trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export type PlanDoc = InferSchemaType<typeof PlanSchema>;

export const Plan: Model<PlanDoc> = models.Plan || model("Plan", PlanSchema);
