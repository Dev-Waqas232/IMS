import { requireAdmin } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { toDateOnly } from "@/lib/dates";
import { assertObjectId, handler, HttpError, ok, readJson } from "@/lib/http";
import { capAllocations } from "@/lib/billing";
import { paymentSchema } from "@/lib/validators";
import { Invoice } from "@/models/Invoice";
import { Subscriber } from "@/models/Subscriber";
import { activateSubscriber, addCredit, settleStatus } from "@/server/billing";
import { allocateToCharges } from "@/server/charges";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handler<Ctx>(async (req, { params }) => {
  const admin = await requireAdmin();
  const { id } = await params;
  assertObjectId(id);
  const data = paymentSchema.parse(await readJson(req));
  await connectDB();
  const invoice = await Invoice.findById(id);
  if (!invoice) throw new HttpError(404, "Invoice not found");
  if (invoice.status === "void") throw new HttpError(409, "Cannot record a payment on a void invoice");

  const balance = invoice.amount - (invoice.amountPaid ?? 0);
  if (balance <= 0) throw new HttpError(409, "This invoice is already paid");

  const date = toDateOnly(data.date);
  // Anything beyond this invoice's balance is kept as credit and spent on the
  // subscriber's other open invoices (oldest first), then on future ones.
  const applied = Math.min(data.amount, balance);
  const excess = Math.max(0, data.amount - applied);

  invoice.payments.push({ ...data, amount: applied, date, recordedBy: admin.id });
  invoice.amountPaid = (invoice.amountPaid ?? 0) + applied;
  invoice.status = settleStatus(invoice.amount, invoice.amountPaid);
  await invoice.save();

  // Money beyond the invoice can be pointed at the customer's open charges
  // (a router, an install job). Whatever is left over still becomes credit.
  let toCharges = 0;
  let chargesSettled = 0;
  let spare = excess;
  if (spare > 0 && data.allocations.length) {
    const { capped } = capAllocations(spare, data.allocations);
    const res = await allocateToCharges(invoice.subscriber, capped, {
      date,
      method: data.method,
      reference: data.reference,
      note: data.note || `Paid with ${invoice.number}`,
      invoice: invoice._id,
      adminId: admin.id,
    });
    toCharges = res.applied;
    chargesSettled = res.settled.length;
    // Allocations are capped per charge too, so anything they could not absorb
    // falls through to credit rather than disappearing.
    spare = excess - toCharges;
  }

  let credit = 0;
  let settled = 0;
  const excessToCredit = spare;
  if (excessToCredit > 0) {
    const res = await addCredit(invoice.subscriber, {
      amount: excessToCredit,
      date,
      method: data.method,
      reference: data.reference,
      note: data.note || `Overpayment on ${invoice.number}`,
      adminId: admin.id,
    });
    credit = res?.credit ?? 0;
    settled = res?.invoicesSettled ?? 0;
  }

  // A disconnected customer paying up is also asking to be switched back on, and
  // their new period starts the day the money came in. Only a fully settled
  // invoice does this — a part payment leaves them off.
  let reactivated = false;
  let newPeriodStart: Date | null = null;
  if (invoice.status === "paid") {
    const sub = await Subscriber.findById(invoice.subscriber, { status: 1 }).lean();
    if (sub && sub.status === "suspended") {
      const res = await activateSubscriber(invoice.subscriber, date, { invoice });
      reactivated = true;
      newPeriodStart = res?.periodStart ?? null;
    }
  }

  return ok({
    ok: true,
    status: invoice.status,
    applied,
    excess,
    credit,
    toCharges,
    chargesSettled,
    excessToCredit,
    invoicesSettled: settled,
    reactivated,
    newPeriodStart: newPeriodStart ? newPeriodStart.toISOString() : null,
  });
});
