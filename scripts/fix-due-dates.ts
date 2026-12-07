/**
 * pnpm fix-due-dates --confirm
 *
 * One-off backfill: invoices created before the grace period was removed carry
 * `dueDate = issueDate + 7 days`. This resets `dueDate` to `issueDate` so old
 * invoices match the current rule (payment is due on the billing day).
 * Idempotent — only touches invoices where the two dates differ.
 */
import mongoose from "mongoose";
import { connectDB } from "../src/lib/db";
import { Invoice } from "../src/models/Invoice";

const args = new Set(process.argv.slice(2));
const d = (v: Date) => v.toISOString().slice(0, 10);

async function main() {
  await connectDB();
  console.log("✓ Connected to MongoDB");

  const stale = await Invoice.find({ $expr: { $ne: ["$dueDate", "$issueDate"] } })
    .sort({ number: 1 })
    .lean();

  if (stale.length === 0) {
    console.log("Nothing to fix — every invoice is already due on its issue date.");
    return;
  }

  console.log(`\n${stale.length} invoice${stale.length === 1 ? "" : "s"} to correct:`);
  for (const i of stale) console.log(`  ${i.number}  due ${d(i.dueDate)} → ${d(i.issueDate)}`);

  if (!args.has("--confirm")) {
    console.log("\nNothing changed. Re-run with --confirm to apply:\n  pnpm fix-due-dates --confirm");
    return;
  }

  let updated = 0;
  for (const i of stale) {
    const res = await Invoice.updateOne({ _id: i._id }, { $set: { dueDate: i.issueDate } });
    updated += res.modifiedCount;
  }
  console.log(`\n✓ Updated ${updated} invoice${updated === 1 ? "" : "s"}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
