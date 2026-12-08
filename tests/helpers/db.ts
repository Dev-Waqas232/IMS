/**
 * Spins up a throwaway in-memory MongoDB for the integration suites.
 * Nothing here ever touches a real database: the URI is generated per run.
 */
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { Charge } from "@/models/Charge";
import { Company } from "@/models/Company";
import { Expense } from "@/models/Expense";
import { Invoice } from "@/models/Invoice";
import { Plan } from "@/models/Plan";
import { Subscriber } from "@/models/Subscriber";

let server: MongoMemoryServer | null = null;

export async function startDB() {
  server = await MongoMemoryServer.create();
  process.env.MONGODB_URI = server.getUri();
  await mongoose.connect(process.env.MONGODB_URI);
  // The duplicate-period guard is an index, so it has to exist for the tests
  // that lean on it.
  await Promise.all([Invoice.syncIndexes(), Subscriber.syncIndexes()]);
}

export async function stopDB() {
  await mongoose.disconnect();
  await server?.stop();
  server = null;
}

export async function resetDB() {
  await Promise.all([
    Invoice.deleteMany({}),
    Subscriber.deleteMany({}),
    Plan.deleteMany({}),
    Company.deleteMany({}),
    Charge.deleteMany({}),
    Expense.deleteMany({}),
  ]);
}

export const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
export const day = (date: Date | string) => new Date(date).toISOString().slice(0, 10);

/** A company, a plan and one subscriber whose first cycle starts on `start`. */
export async function seedSubscriber(opts: {
  start: string;
  price?: number;
  status?: "active" | "suspended" | "inactive";
}) {
  await Company.create({ name: "Test ISP" });
  const plan = await Plan.create({
    name: "Super-6",
    price: opts.price ?? 1000,
    downloadMbps: 6,
    uploadMbps: 3,
    isActive: true,
  });
  const start = d(opts.start);
  const sub = await Subscriber.create({
    name: "Test Customer",
    phone: "03001234567",
    plan: plan._id,
    status: opts.status ?? "active",
    startDate: start,
    anchorDay: start.getUTCDate(),
    nextBillingDate: start,
  });
  return { plan, sub };
}
