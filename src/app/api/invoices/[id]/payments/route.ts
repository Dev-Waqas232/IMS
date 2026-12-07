import { requireAdmin } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { toDateOnly } from "@/lib/dates";
import { assertObjectId, handler, HttpError, ok, readJson } from "@/lib/http";
import { paymentSchema } from "@/lib/validators";
import { Invoice } from "@/models/Invoice";
import { settleStatus } from "@/server/billing";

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
  if (data.amount > balance + 0.0001) {
    throw new HttpError(422, `Amount exceeds the remaining balance (${balance})`);
  }

  invoice.payments.push({ ...data, date: toDateOnly(data.date), recordedBy: admin.id });
  invoice.amountPaid = (invoice.amountPaid ?? 0) + data.amount;
  invoice.status = settleStatus(invoice.amount, invoice.amountPaid);
  await invoice.save();
  return ok({ ok: true, status: invoice.status });
});
