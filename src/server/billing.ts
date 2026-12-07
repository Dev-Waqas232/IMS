import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { addDays, addMonthsAnchored, todayUTC } from "@/lib/dates";
import { Company } from "@/models/Company";
import { Invoice } from "@/models/Invoice";
import { Plan } from "@/models/Plan";
import { Subscriber } from "@/models/Subscriber";
import { getCompany } from "@/server/queries/company";

/** Atomically reserves the next invoice number, e.g. INV-000042. */
async function nextInvoiceNumber() {
  const company = await Company.findOneAndUpdate(
    {},
    { $inc: { invoiceSeq: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  ).lean();
  const prefix = company?.invoicePrefix || "INV";
  return `${prefix}-${String(company?.invoiceSeq ?? 1).padStart(6, "0")}`;
}

/**
 * Generates any invoices due for one subscriber up to `today`, advancing nextBillingDate.
 * Safe to call repeatedly (unique index on subscriber+periodStart).
 */
export async function billSubscriber(subscriberId: string | Types.ObjectId, today = todayUTC()) {
  await connectDB();
  const company = await getCompany();
  const sub = await Subscriber.findById(subscriberId);
  if (!sub || sub.status !== "active") return 0;
  const plan = await Plan.findById(sub.plan).lean();
  if (!plan) return 0;

  let created = 0;
  let guard = 0;
  while (sub.nextBillingDate.getTime() <= today.getTime() && guard < 36) {
    guard++;
    const periodStart = sub.nextBillingDate;
    const periodEnd = addMonthsAnchored(periodStart, 1, sub.anchorDay);
    const exists = await Invoice.exists({ subscriber: sub._id, periodStart });
    if (!exists) {
      try {
        await Invoice.create({
          number: await nextInvoiceNumber(),
          subscriber: sub._id,
          planName: plan.name,
          amount: plan.price,
          periodStart,
          periodEnd,
          issueDate: periodStart,
          dueDate: addDays(periodStart, company.dueDays ?? 7),
          status: plan.price > 0 ? "unpaid" : "paid",
        });
        created++;
      } catch (err) {
        // Concurrent run already created it — ignore duplicate key.
        if (!(typeof err === "object" && err && "code" in err && err.code === 11000)) throw err;
      }
    }
    sub.nextBillingDate = periodEnd;
  }
  await sub.save();
  return created;
}

/** Bills every active subscriber whose cycle has started. Used by the daily cron. */
export async function runBilling(today = todayUTC()) {
  await connectDB();
  const due = await Subscriber.find(
    { status: "active", nextBillingDate: { $lte: today } },
    { _id: 1 },
  ).lean();
  let invoices = 0;
  const errors: string[] = [];
  for (const s of due) {
    try {
      invoices += await billSubscriber(s._id, today);
    } catch (e) {
      errors.push(`${s._id}: ${(e as Error).message}`);
    }
  }
  return { date: today.toISOString().slice(0, 10), subscribersChecked: due.length, invoicesCreated: invoices, errors };
}

/**
 * When a subscriber is re-activated, skip cycles missed while suspended:
 * move nextBillingDate forward to the start of the cycle that contains today.
 */
export function resumeBillingDate(nextBillingDate: Date, anchorDay: number, today = todayUTC()) {
  let d = nextBillingDate;
  let guard = 0;
  while (addMonthsAnchored(d, 1, anchorDay).getTime() <= today.getTime() && guard < 600) {
    d = addMonthsAnchored(d, 1, anchorDay);
    guard++;
  }
  return d;
}

/** Recomputes stored status from payments. */
export function settleStatus(amount: number, amountPaid: number): "unpaid" | "partial" | "paid" {
  if (amountPaid >= amount) return "paid";
  if (amountPaid > 0) return "partial";
  return "unpaid";
}
