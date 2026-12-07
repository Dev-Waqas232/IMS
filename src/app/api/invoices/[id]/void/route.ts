import { requireAdmin } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { assertObjectId, handler, HttpError, ok, readJson } from "@/lib/http";
import { voidSchema } from "@/lib/validators";
import { Invoice } from "@/models/Invoice";
import { settleStatus } from "@/server/billing";

type Ctx = { params: Promise<{ id: string }> };

/** Void an invoice (cancel it). */
export const POST = handler<Ctx>(async (req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  assertObjectId(id);
  const { reason } = voidSchema.parse(await readJson(req));
  await connectDB();
  const invoice = await Invoice.findById(id);
  if (!invoice) throw new HttpError(404, "Invoice not found");
  if ((invoice.amountPaid ?? 0) > 0) {
    throw new HttpError(409, "Remove the recorded payments before voiding this invoice");
  }
  invoice.status = "void";
  invoice.voidReason = reason;
  await invoice.save();
  return ok({ ok: true });
});

/** Restore a voided invoice. */
export const DELETE = handler<Ctx>(async (_req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  assertObjectId(id);
  await connectDB();
  const invoice = await Invoice.findById(id);
  if (!invoice) throw new HttpError(404, "Invoice not found");
  invoice.status = settleStatus(invoice.amount, invoice.amountPaid ?? 0);
  invoice.voidReason = "";
  await invoice.save();
  return ok({ ok: true });
});
