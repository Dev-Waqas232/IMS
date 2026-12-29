/**
 * pnpm clear-data --confirm
 *   Deletes every operational record — plans, subscribers, invoices, charges and
 *   expenses — and resets the invoice counter.
 *
 * pnpm clear-data --confirm --only subscribers,invoices,charges
 *   Deletes just those collections. Use when plans or expenses should survive.
 *
 * Admins and the company settings document (name, logo, currency, billing
 * preferences, expense categories) are always kept. Pass --keep-counter to leave
 * the invoice number where it is instead of restarting at INV-000001.
 * This cannot be undone.
 */
import mongoose from "mongoose";
import { connectDB } from "../src/lib/db";
import { Admin } from "../src/models/Admin";
import { Charge } from "../src/models/Charge";
import { Company } from "../src/models/Company";
import { Expense } from "../src/models/Expense";
import { Invoice } from "../src/models/Invoice";
import { Plan } from "../src/models/Plan";
import { Subscriber } from "../src/models/Subscriber";

const argv = process.argv.slice(2);
const args = new Set(argv);

/** Just enough of a Mongoose model to count and wipe a collection. */
type Wipeable = { countDocuments: () => Promise<number>; deleteMany: (filter: object) => Promise<unknown> };

const TARGETS: Record<string, Wipeable> = {
  plans: Plan,
  subscribers: Subscriber,
  invoices: Invoice,
  charges: Charge,
  expenses: Expense,
};
type Target = keyof typeof TARGETS;

/** `--only a,b` narrows the wipe; with no flag everything goes. */
function selected(): Target[] {
  const i = argv.indexOf("--only");
  const names = Object.keys(TARGETS) as Target[];
  if (i === -1) return names;
  const asked = (argv[i + 1] ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const unknown = asked.filter((a) => !names.includes(a as Target));
  if (!asked.length || unknown.length) {
    throw new Error(`--only takes any of: ${names.join(", ")}${unknown.length ? ` (got "${unknown.join(", ")}")` : ""}`);
  }
  return asked as Target[];
}

async function main() {
  const targets = selected();
  await connectDB();
  console.log("✓ Connected to MongoDB");

  const counts = Object.fromEntries(
    await Promise.all(targets.map(async (t) => [t, await TARGETS[t].countDocuments()] as const)),
  ) as Record<Target, number>;
  console.log(`About to delete: ${targets.map((t) => `${counts[t]} ${t}`).join(", ")}.`);
  const kept = (Object.keys(TARGETS) as Target[]).filter((t) => !targets.includes(t));
  if (kept.length) console.log(`Keeping: ${kept.join(", ")}.`);

  if (!args.has("--confirm")) {
    console.log("\nNothing deleted. Re-run with --confirm to proceed.");
    return;
  }

  for (const t of targets) await TARGETS[t].deleteMany({});
  console.log(`✓ Deleted: ${targets.join(", ")}`);

  // Only meaningful once the invoices themselves are gone.
  if (targets.includes("invoices") && !args.has("--keep-counter")) {
    await Company.updateOne({}, { $set: { invoiceSeq: 0 } });
    console.log("✓ Invoice counter reset — numbering restarts at INV-000001");
  }

  const admins = await Admin.find().select("email").lean();
  const company = await Company.findOne().lean();
  console.log(`• Kept company: ${company?.name ?? "—"} (settings and expense categories intact)`);
  console.log(`• Kept ${admins.length} admin${admins.length === 1 ? "" : "s"}: ${admins.map((a) => a.email).join(", ")}`);
}

main()
  .catch((err) => {
    console.error("✗", err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
