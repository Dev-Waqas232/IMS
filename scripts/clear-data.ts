/**
 * pnpm clear-data --confirm
 *
 * Deletes every operational record — plans, subscribers, invoices and expenses —
 * and resets the invoice counter. Admins and the company settings document
 * (name, logo, currency, billing preferences, expense categories) are kept.
 * This cannot be undone.
 */
import mongoose from "mongoose";
import { connectDB } from "../src/lib/db";
import { Admin } from "../src/models/Admin";
import { Company } from "../src/models/Company";
import { Expense } from "../src/models/Expense";
import { Invoice } from "../src/models/Invoice";
import { Plan } from "../src/models/Plan";
import { Subscriber } from "../src/models/Subscriber";

const args = new Set(process.argv.slice(2));

async function main() {
  await connectDB();
  console.log("✓ Connected to MongoDB");

  const counts = {
    plans: await Plan.countDocuments(),
    subscribers: await Subscriber.countDocuments(),
    invoices: await Invoice.countDocuments(),
    expenses: await Expense.countDocuments(),
  };
  console.log(
    `About to delete: ${counts.plans} plans, ${counts.subscribers} subscribers, ` +
      `${counts.invoices} invoices, ${counts.expenses} expenses.`,
  );

  if (!args.has("--confirm")) {
    console.log("\nNothing deleted. Re-run with --confirm to proceed:\n  pnpm clear-data --confirm");
    return;
  }

  await Promise.all([Invoice.deleteMany({}), Subscriber.deleteMany({}), Plan.deleteMany({}), Expense.deleteMany({})]);
  await Company.updateOne({}, { $set: { invoiceSeq: 0 } });

  const admins = await Admin.find().select("email").lean();
  const company = await Company.findOne().lean();
  console.log("✓ Plans, subscribers, invoices and expenses deleted");
  console.log("✓ Invoice counter reset to 0");
  console.log(`• Kept company: ${company?.name ?? "—"} (settings and expense categories intact)`);
  console.log(`• Kept ${admins.length} admin${admins.length === 1 ? "" : "s"}: ${admins.map((a) => a.email).join(", ")}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
