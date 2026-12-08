import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { cutoffInvoiceFilter, OPEN_INVOICE_STATUSES } from "@/lib/billing";
import { addMonthsAnchored, todayUTC } from "@/lib/dates";
import { Company } from "@/models/Company";
import { Invoice } from "@/models/Invoice";
import { Plan } from "@/models/Plan";
import { Subscriber } from "@/models/Subscriber";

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
          // No grace period: payment is due on the billing day itself.
          dueDate: periodStart,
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
  if (created > 0 && (sub.credit ?? 0) > 0) await applyCreditToOpenInvoices(sub._id, today);
  return created;
}

/** The parts of an invoice document activateSubscriber needs to re-date it. */
type InvoiceDocLike = {
  _id: Types.ObjectId;
  periodStart: Date;
  periodEnd: Date;
  save: () => Promise<unknown>;
};

type CreditMeta = {
  amount: number;
  date?: Date;
  method?: string;
  reference?: string;
  note?: string;
  adminId?: string | null;
};

/**
 * Spends a subscriber's available credit on their open invoices, oldest first.
 * Each application is recorded both as an invoice payment (method "credit") and
 * as an "applied" entry on the subscriber's credit ledger.
 */
export async function applyCreditToOpenInvoices(
  subscriberId: string | Types.ObjectId,
  today = todayUTC(),
  adminId: string | null = null,
) {
  await connectDB();
  const sub = await Subscriber.findById(subscriberId);
  if (!sub || (sub.credit ?? 0) <= 0) return { applied: 0, invoicesSettled: 0 };

  const open = await Invoice.find({
    subscriber: sub._id,
    status: { $in: [...OPEN_INVOICE_STATUSES] },
  }).sort({ periodStart: 1 });

  let applied = 0;
  let invoicesSettled = 0;
  for (const inv of open) {
    if ((sub.credit ?? 0) <= 0) break;
    const balance = inv.amount - (inv.amountPaid ?? 0);
    if (balance <= 0) continue;
    const take = Math.min(balance, sub.credit ?? 0);
    inv.payments.push({
      amount: take,
      method: "credit",
      date: today,
      reference: "",
      note: "Applied from advance credit",
      recordedBy: adminId,
    });
    inv.amountPaid = (inv.amountPaid ?? 0) + take;
    inv.status = settleStatus(inv.amount, inv.amountPaid);
    await inv.save();

    sub.credit = (sub.credit ?? 0) - take;
    sub.creditEntries.push({
      amount: take,
      kind: "applied",
      date: today,
      method: "credit",
      invoice: inv._id,
      invoiceNumber: inv.number,
      recordedBy: adminId,
    });
    applied += take;
    if (inv.status === "paid") invoicesSettled++;
  }
  await sub.save();
  return { applied, invoicesSettled };
}

/** Takes money in advance, then immediately spends it on anything already open. */
export async function addCredit(subscriberId: string | Types.ObjectId, meta: CreditMeta) {
  await connectDB();
  const sub = await Subscriber.findById(subscriberId);
  if (!sub) return null;
  const date = meta.date ?? todayUTC();
  sub.credit = (sub.credit ?? 0) + meta.amount;
  sub.creditEntries.push({
    amount: meta.amount,
    kind: "in",
    date,
    method: meta.method ?? "cash",
    reference: meta.reference ?? "",
    note: meta.note ?? "",
    recordedBy: meta.adminId ?? null,
  });
  await sub.save();
  const result = await applyCreditToOpenInvoices(sub._id, date, meta.adminId ?? null);
  const after = await Subscriber.findById(sub._id, { credit: 1 }).lean();
  return { ...result, credit: after?.credit ?? 0 };
}

/**
 * Puts an application of credit back in the subscriber's hands. Used when a
 * credit-funded invoice payment is deleted: the invoice balance reopens, so the
 * money has to return to the credit pot instead of vanishing. It is deliberately
 * NOT re-applied here — that would immediately settle the invoice again.
 */
export async function returnCredit(
  subscriberId: string | Types.ObjectId,
  meta: {
    amount: number;
    date?: Date;
    invoice?: Types.ObjectId | null;
    invoiceNumber?: string;
    note?: string;
    adminId?: string | null;
  },
) {
  if (meta.amount <= 0) return null;
  await connectDB();
  const sub = await Subscriber.findById(subscriberId);
  if (!sub) return null;
  sub.credit = (sub.credit ?? 0) + meta.amount;
  sub.creditEntries.push({
    amount: meta.amount,
    kind: "returned",
    date: meta.date ?? todayUTC(),
    method: "credit",
    reference: "",
    note: meta.note ?? "",
    invoice: meta.invoice ?? null,
    invoiceNumber: meta.invoiceNumber ?? "",
    recordedBy: meta.adminId ?? null,
  });
  await sub.save();
  return { credit: sub.credit };
}

/**
 * Reconnects a subscriber and starts a fresh period from `today`.
 *
 * This is the "activate now, pay later" case: the customer's period lapsed, they
 * ring up on the 8th and ask to be switched back on. Service restarts that day,
 * so the billing day moves to the 8th permanently and the period they are being
 * given runs 8th → 8th. The invoice keeps its original issueDate/dueDate, so an
 * unpaid one stays overdue — reconnecting is not forgiving the debt.
 *
 * Which invoice gets re-dated:
 *  - `opts.invoice` when the caller has one in hand (the payment route passes the
 *    invoice that was just settled);
 *  - otherwise the newest still-open invoice, i.e. the one covering the period
 *    that lapsed. Older arrears are left alone — that service was really used.
 *  - with no invoice at all, a lapsed schedule is pulled to today so billing
 *    issues one invoice for the new period; a period already paid for and still
 *    running is left untouched, so nobody gets free days for being suspended.
 */
export async function activateSubscriber(
  subscriberId: string | Types.ObjectId,
  today = todayUTC(),
  opts: { invoice?: InvoiceDocLike } = {},
) {
  await connectDB();
  const sub = await Subscriber.findById(subscriberId);
  if (!sub) return null;

  const anchorDay = today.getUTCDate();
  const periodEnd = addMonthsAnchored(today, 1, anchorDay);
  const target =
    opts.invoice ??
    (await Invoice.findOne({
      subscriber: sub._id,
      status: { $in: [...OPEN_INVOICE_STATUSES] },
    }).sort({ periodStart: -1 }));

  let rolled = false;
  if (target) {
    if (target.periodStart.getTime() === today.getTime()) {
      rolled = true; // already starts today
    } else {
      // The unique index on subscriber+periodStart would reject a collision.
      const clash = await Invoice.exists({
        subscriber: sub._id,
        periodStart: today,
        _id: { $ne: target._id },
      });
      if (!clash) {
        target.periodStart = today;
        target.periodEnd = periodEnd;
        await target.save();
        rolled = true;
      }
    }
    if (rolled) {
      sub.anchorDay = anchorDay;
      sub.nextBillingDate = periodEnd;
    }
  } else if (sub.nextBillingDate.getTime() <= today.getTime()) {
    sub.anchorDay = anchorDay;
    sub.nextBillingDate = today;
    rolled = true;
  }

  sub.status = "active";
  await sub.save();
  const invoicesCreated = await billSubscriber(sub._id, today);
  return {
    rolled,
    invoicesCreated,
    anchorDay: sub.anchorDay,
    periodStart: rolled ? today : null,
    nextBillingDate: sub.nextBillingDate,
  };
}

/**
 * Cuts off active subscribers whose invoice is due and unpaid. There is no grace
 * period, so this bites on the billing day itself: the cron issues the invoice,
 * spends any credit on it, and whoever is still short loses service that morning.
 */
export async function suspendUnpaid(today = todayUTC()) {
  await connectDB();
  const rows = await Invoice.aggregate<{ _id: Types.ObjectId }>([
    { $match: cutoffInvoiceFilter(today) },
    { $group: { _id: "$subscriber" } },
  ]);
  const ids = rows.map((r) => r._id);
  if (!ids.length) return 0;
  const res = await Subscriber.updateMany(
    { _id: { $in: ids }, status: "active" },
    { $set: { status: "suspended" } },
  );
  return res.modifiedCount ?? 0;
}

/** Bills every active subscriber whose cycle has started, then cuts off whoever is unpaid. Used by the daily cron. */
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
  // Runs after billing so today's invoice (and any credit applied to it) counts.
  const suspended = await suspendUnpaid(today);
  return {
    date: today.toISOString().slice(0, 10),
    subscribersChecked: due.length,
    invoicesCreated: invoices,
    suspended,
    errors,
  };
}

/**
 * Moves a billing date forward to the start of the cycle that contains `today`,
 * skipping cycles that were never served. Used for back-dated subscriber starts,
 * so creating a customer with a start date months ago does not bill every month
 * in between.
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
