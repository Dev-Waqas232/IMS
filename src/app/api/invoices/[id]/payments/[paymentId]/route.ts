import { requireAdmin } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { assertObjectId, handler, HttpError, ok } from "@/lib/http";
import { Invoice } from "@/models/Invoice";
import { settleStatus } from "@/server/billing";

type Ctx = { params: Promise<{ id: string; paymentId: string }> };

export const DELETE = handler<Ctx>(async (_req, { params }) => {
  await requireAdmin();
  const { id, paymentId } = await params;
  assertObjectId(id);
  assertObjectId(paymentId);
  await connectDB();
  const invoice = await Invoice.findById(id);
  if (!invoice) throw new HttpError(404, "Invoice not found");
  const payment = invoice.payments.id(paymentId);
  if (!payment) throw new HttpError(404, "Payment not found");
  payment.deleteOne();
  invoice.amountPaid = invoice.payments.reduce((a, p) => a + p.amount, 0);
  if (invoice.status !== "void") invoice.status = settleStatus(invoice.amount, invoice.amountPaid);
  await invoice.save();
  return ok({ ok: true });
});
