/**
 * pnpm seed            → creates the company + first admin from SEED_* env vars (idempotent)
 * pnpm seed --demo     → also adds sample plans, subscribers, invoices, payments and expenses
 * pnpm seed --demo --fresh → wipes plans/subscribers/invoices/expenses first
 */
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB } from "../src/lib/db";
import { addDays, addMonthsAnchored, todayUTC } from "../src/lib/dates";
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

  // Company
  let company = await Company.findOne();
  if (!company) {
    company = await Company.create({ name: process.env.SEED_COMPANY_NAME || "My ISP" });
    console.log(`✓ Company created: ${company.name}`);
  } else {
    console.log(`• Company exists: ${company.name}`);
  }

  // Admin
  const email = (process.env.SEED_ADMIN_EMAIL || "admin@example.com").toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD || "Admin@12345";
  if (password.length < 8) throw new Error("SEED_ADMIN_PASSWORD must be at least 8 characters");
  const existing = await Admin.findOne({ email });
  if (!existing) {
    await Admin.create({
      name: process.env.SEED_ADMIN_NAME || "Admin",
      email,
      passwordHash: await bcrypt.hash(password, 12),
    });
    console.log(`✓ Admin created: ${email}`);
  } else {
    console.log(`• Admin exists: ${email} (password unchanged; use pnpm reset-password)`);
  }

  if (args.has("--demo")) await seedDemo();

  await mongoose.disconnect();
  console.log("Done.");
}

async function seedDemo() {
  if (args.has("--fresh")) {
    await Promise.all([Plan.deleteMany({}), Subscriber.deleteMany({}), Invoice.deleteMany({}), Expense.deleteMany({})]);
    await Company.updateOne({}, { invoiceSeq: 0 });
    console.log("✓ Cleared demo collections");
  } else if ((await Subscriber.countDocuments()) > 0) {
    console.log("• Subscribers already exist, skipping demo data (use --demo --fresh to reset)");
    return;
  }

  const company = (await Company.findOne())!;
  const dueDays = company.dueDays ?? 7;
  const today = todayUTC();

  const plans = await Plan.insertMany([
    { name: "Starter 10", downloadMbps: 10, uploadMbps: 5, dataCapGB: 200, price: 1500, description: "Browsing, email and SD streaming." },
    { name: "Home 25", downloadMbps: 25, uploadMbps: 10, dataCapGB: null, price: 2500, description: "Unlimited data for small families." },
    { name: "Family 50", downloadMbps: 50, uploadMbps: 20, dataCapGB: null, price: 3800, description: "HD streaming on multiple devices." },
    { name: "Business 100", downloadMbps: 100, uploadMbps: 50, dataCapGB: null, price: 7500, description: "Priority support and static IP." },
  ]);
  console.log(`✓ ${plans.length} plans`);

  const names = [
    "Ali Raza", "Ayesha Khan", "Bilal Ahmed", "Fatima Noor", "Hamza Iqbal", "Hina Siddiqui", "Imran Shah",
    "Kashif Mehmood", "Mariam Javed", "Noman Tariq", "Omer Farooq", "Rabia Aslam", "Saad Hussain", "Sana Malik",
    "Talha Rehman", "Usman Ghani", "Zainab Ali", "Zubair Akhtar",
  ];
  const areas = ["Gulberg", "DHA Phase 5", "Model Town", "Johar Town", "Bahria Town", "Cantt"];

  let seq = company.invoiceSeq ?? 0;
  const nextNo = () => `${company.invoicePrefix || "INV"}-${String(++seq).padStart(6, "0")}`;

  let invoiceCount = 0;
  for (let i = 0; i < names.length; i++) {
    const plan = plans[i % plans.length];
    // Started between 1 and 8 months ago, on varied days (incl. 29–31 to exercise clamping)
    const monthsAgo = 1 + (i % 8);
    const day = [1, 5, 10, 15, 20, 28, 29, 30, 31][i % 9];
    const startDate = addMonthsAnchored(today, -monthsAgo, day);
    const status = i === 16 ? "suspended" : i === 17 ? "inactive" : "active";

    const sub = await Subscriber.create({
      name: names[i],
      phone: `0300-${String(1000000 + i * 7919).slice(0, 7)}`,
      email: `${names[i].toLowerCase().replace(/\s+/g, ".")}@example.com`,
      area: areas[i % areas.length],
      address: `House ${10 + i}, Street ${1 + (i % 9)}`,
      connectionId: `PPPOE-${1000 + i}`,
      plan: plan._id,
      status,
      startDate,
      anchorDay: day,
      nextBillingDate: startDate,
    });

    // Back-fill invoices for each elapsed cycle
    let periodStart = startDate;
    while (periodStart.getTime() <= today.getTime()) {
      const periodEnd = addMonthsAnchored(periodStart, 1, day);
      const dueDate = addDays(periodStart, dueDays);
      const isLatest = periodEnd.getTime() > today.getTime();
      // Older invoices mostly paid; recent ones mixed so every status shows up
      const roll = (i * 31 + periodStart.getUTCMonth() * 7) % 10;
      let paid = 0;
      if (!isLatest) paid = roll < 8 ? plan.price : roll < 9 ? Math.round(plan.price / 2) : 0;
      else paid = roll < 3 ? plan.price : roll < 4 ? Math.round(plan.price / 2) : 0;

      const payDate = addDays(periodStart, Math.min(dueDays, 1 + (roll % 6)));
      const payments = paid > 0 && payDate.getTime() <= today.getTime()
        ? [{ amount: paid, method: ["cash", "bank", "mobile_wallet"][roll % 3], date: payDate }]
        : [];
      const amountPaid = payments.reduce((a, p) => a + p.amount, 0);

      await Invoice.create({
        number: nextNo(),
        subscriber: sub._id,
        planName: plan.name,
        amount: plan.price,
        periodStart,
        periodEnd,
        issueDate: periodStart,
        dueDate,
        payments,
        amountPaid,
        status: amountPaid >= plan.price ? "paid" : amountPaid > 0 ? "partial" : "unpaid",
      });
      invoiceCount++;
      periodStart = periodEnd;
    }
    sub.nextBillingDate = periodStart;
    await sub.save();
  }
  await Company.updateOne({}, { invoiceSeq: seq });
  console.log(`✓ ${names.length} subscribers, ${invoiceCount} invoices`);

  const expenseTemplates = [
    { title: "Upstream bandwidth", category: "Bandwidth", amount: 18000, vendor: "PTCL" },
    { title: "Staff salaries", category: "Salaries", amount: 25000, vendor: "" },
    { title: "Office rent", category: "Rent", amount: 8000, vendor: "Landlord" },
    { title: "Electricity bill", category: "Utilities", amount: 3500, vendor: "LESCO" },
  ];
  const expenses = [];
  for (let m = 0; m < 8; m++) {
    const base = addMonthsAnchored(today, -m, 3);
    if (base.getTime() > today.getTime()) continue;
    for (const t of expenseTemplates) expenses.push({ ...t, date: base, paymentMethod: "bank" });
    if (m % 2 === 0) expenses.push({ title: "ONU devices", category: "Equipment", amount: 6000 + m * 500, vendor: "Huawei distributor", date: addDays(base, 7), paymentMethod: "cash" });
    if (m % 3 === 0) expenses.push({ title: "Fiber repair", category: "Maintenance", amount: 2200, vendor: "", date: addDays(base, 12), paymentMethod: "cash" });
  }
  await Expense.insertMany(expenses.filter((e) => e.date.getTime() <= today.getTime()));
  console.log(`✓ ${expenses.length} expenses`);
}

main().catch(async (err) => {
  console.error("✗ Seed failed:", err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
