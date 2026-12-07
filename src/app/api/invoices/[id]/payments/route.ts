import { requireAdmin } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { toDateOnly } from "@/lib/dates";
import { assertObjectId, handler, HttpError, ok, readJson } from "@/lib/http";
import { paymentSchema } from "@/lib/validators";
import { Invoice } from "@/models/Invoice";
import { addCredit, settleStatus } from "@/server/billing";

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

  let credit = 0;
  let settled = 0;
  if (excess > 0) {
    const res = await addCredit(invoice.subscriber, {
      amount: excess,
      date,
      method: data.method,
      reference: data.reference,
      note: data.note || `Overpayment on ${invoice.number}`,
      adminId: admin.id,
    });
    credit = res?.credit ?? 0;
    settled = res?.invoicesSettled ?? 0;
  }

  return ok({ ok: true, status: invoice.status, applied, excess, credit, invoicesSettled: settled });
});
