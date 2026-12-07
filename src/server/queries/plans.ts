import { connectDB } from "@/lib/db";
import { Plan } from "@/models/Plan";
import { Subscriber } from "@/models/Subscriber";
import type { PlanDTO } from "@/types";

export async function listPlans(opts: { activeOnly?: boolean } = {}): Promise<PlanDTO[]> {
  await connectDB();
  const [plans, counts] = await Promise.all([
    Plan.find(opts.activeOnly ? { isActive: true } : {})
      .sort({ isActive: -1, price: 1 })
      .lean(),
    Subscriber.aggregate<{ _id: unknown; count: number }>([
      { $match: { status: { $ne: "inactive" } } },
      { $group: { _id: "$plan", count: { $sum: 1 } } },
    ]),
  ]);
  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
  return plans.map((p) => ({
    id: String(p._id),
    name: p.name,
    downloadMbps: p.downloadMbps,
    uploadMbps: p.uploadMbps,
    dataCapGB: p.dataCapGB ?? null,
    price: p.price,
    description: p.description ?? "",
    isActive: p.isActive ?? true,
    subscriberCount: countMap.get(String(p._id)) ?? 0,
  }));
}
