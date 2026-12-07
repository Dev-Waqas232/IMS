import { requireAdmin } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { assertObjectId, handler, HttpError, ok } from "@/lib/http";
import { Invoice } from "@/models/Invoice";
import { returnCredit, settleStatus } from "@/server/billing";

type Ctx = { params: Promise<{ id: string; paymentId: string }> };

export const DELETE = handler<Ctx>(async (_req, { params }) => {
  const admin = await requireAdmin();
  const { id, paymentId } = await params;
  assertObjectId(id);
  assertObjectId(paymentId);
  await connectDB();
  const invoice = await Invoice.findById(id);
  if (!invoice) throw new HttpError(404, "Invoice not found");
  const payment = invoice.payments.id(paymentId);
  if (!payment) throw new HttpError(404, "Payment not found");
  // A payment funded from the subscriber's credit has to give the money back,
  // otherwise reopening the balance would silently destroy it.
  const fromCredit = payment.method === "credit" ? payment.amount : 0;
  payment.deleteOne();
  invoice.amountPaid = invoice.payments.reduce((a, p) => a + p.amount, 0);
  if (invoice.status !== "void") invoice.status = settleStatus(invoice.amount, invoice.amountPaid);
  await invoice.save();
  let credit: number | null = null;
  if (fromCredit > 0) {
    const res = await returnCredit(invoice.subscriber, {
      amount: fromCredit,
      invoice: invoice._id,
      invoiceNumber: invoice.number,
      note: `Returned from deleted payment on ${invoice.number}`,
      adminId: admin.id,
    });
    credit = res?.credit ?? null;
  }
  return ok({ ok: true, returnedToCredit: fromCredit, credit });
});
