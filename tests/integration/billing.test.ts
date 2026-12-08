import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import type { Types } from "mongoose";
import { Invoice } from "@/models/Invoice";
import { Subscriber } from "@/models/Subscriber";
import {
  activateSubscriber,
  addCredit,
  billSubscriber,
  resumeBillingDate,
  runBilling,
  settleStatus,
  suspendUnpaid,
} from "@/server/billing";
import { d, day, resetDB, seedSubscriber, startDB, stopDB } from "../helpers/db";

before(startDB);
after(stopDB);
beforeEach(resetDB);

const reload = async (id: Types.ObjectId) => (await Subscriber.findById(id))!;
const invoicesOf = async (id: Types.ObjectId) =>
  Invoice.find({ subscriber: id }).sort({ periodStart: 1 });

describe("billSubscriber", () => {
  it("issues one invoice per started cycle, due on the billing day", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07" });
    const created = await billSubscriber(sub._id, d("2026-12-08"));
    assert.equal(created, 1);

    const [inv] = await invoicesOf(sub._id);
    assert.equal(day(inv.periodStart), "2026-12-07");
    assert.equal(day(inv.periodEnd), "2027-01-07");
    assert.equal(day(inv.issueDate), "2026-12-07");
    // No grace period: due the day it is issued.
    assert.equal(day(inv.dueDate), "2026-12-07");
    assert.equal(inv.status, "unpaid");
    assert.equal(day((await reload(sub._id)).nextBillingDate), "2027-01-07");
  });

  it("is safe to run twice on the same day", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07" });
    await billSubscriber(sub._id, d("2026-12-08"));
    const second = await billSubscriber(sub._id, d("2026-12-08"));
    assert.equal(second, 0);
    assert.equal((await invoicesOf(sub._id)).length, 1);
  });

  it("catches up on every missed cycle at once", async () => {
    const { sub } = await seedSubscriber({ start: "2026-09-07" });
    const created = await billSubscriber(sub._id, d("2026-12-08"));
    assert.equal(created, 4);
    assert.deepEqual(
      (await invoicesOf(sub._id)).map((i) => day(i.periodStart)),
      ["2026-09-07", "2026-10-07", "2026-11-07", "2026-12-07"],
    );
  });

  it("does not bill a subscriber who is not active", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07", status: "suspended" });
    assert.equal(await billSubscriber(sub._id, d("2026-12-08")), 0);
    assert.equal((await invoicesOf(sub._id)).length, 0);
  });

  it("spends credit on the invoice it has just created", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07", price: 1000 });
    await addCredit(sub._id, { amount: 1000, date: d("2026-12-01") });
    await billSubscriber(sub._id, d("2026-12-07"));

    const [inv] = await invoicesOf(sub._id);
    assert.equal(inv.status, "paid");
    assert.equal(inv.payments[0].method, "credit");
    assert.equal((await reload(sub._id)).credit, 0);
  });
});

describe("suspendUnpaid", () => {
  it("cuts off an active subscriber on the due date itself", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07" });
    await billSubscriber(sub._id, d("2026-12-07"));
    assert.equal(await suspendUnpaid(d("2026-12-07")), 1);
    assert.equal((await reload(sub._id)).status, "suspended");
  });

  it("leaves a subscriber alone before their due date", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07" });
    await billSubscriber(sub._id, d("2026-12-07"));
    assert.equal(await suspendUnpaid(d("2026-12-06")), 0);
    assert.equal((await reload(sub._id)).status, "active");
  });

  it("leaves a paid subscriber connected", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07" });
    await billSubscriber(sub._id, d("2026-12-07"));
    const [inv] = await invoicesOf(sub._id);
    inv.amountPaid = inv.amount;
    inv.status = "paid";
    await inv.save();
    assert.equal(await suspendUnpaid(d("2026-12-07")), 0);
    assert.equal((await reload(sub._id)).status, "active");
  });

  it("cuts off a part payer who still owes money", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07" });
    await billSubscriber(sub._id, d("2026-12-07"));
    const [inv] = await invoicesOf(sub._id);
    inv.amountPaid = 400;
    inv.status = settleStatus(inv.amount, inv.amountPaid);
    await inv.save();
    assert.equal(inv.status, "partial");
    assert.equal(await suspendUnpaid(d("2026-12-07")), 1);
  });

  it("does not resurrect or re-touch someone already inactive", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07", status: "inactive" });
    await Invoice.create({
      number: "INV-000001",
      subscriber: sub._id,
      planName: "Super-6",
      amount: 1000,
      periodStart: d("2026-12-07"),
      periodEnd: d("2027-01-07"),
      issueDate: d("2026-12-07"),
      dueDate: d("2026-12-07"),
      status: "unpaid",
    });
    assert.equal(await suspendUnpaid(d("2026-12-08")), 0);
    assert.equal((await reload(sub._id)).status, "inactive");
  });
});

describe("runBilling", () => {
  it("bills first, then cuts off whoever is still unpaid", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07" });
    const res = await runBilling(d("2026-12-07"));
    assert.equal(res.invoicesCreated, 1);
    assert.equal(res.suspended, 1);
    assert.equal((await reload(sub._id)).status, "suspended");
  });

  it("keeps a credit-covered customer connected through their billing day", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07", price: 1000 });
    await addCredit(sub._id, { amount: 1000, date: d("2026-12-01") });
    const res = await runBilling(d("2026-12-07"));
    assert.equal(res.invoicesCreated, 1);
    assert.equal(res.suspended, 0);
    assert.equal((await reload(sub._id)).status, "active");
  });
});

describe("activateSubscriber", () => {
  it("restarts the period on the day of reconnection and moves the billing day", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07" });
    await runBilling(d("2026-12-07")); // invoiced, unpaid, suspended

    const res = await activateSubscriber(sub._id, d("2026-12-08"));
    assert.equal(res?.rolled, true);

    const after = await reload(sub._id);
    assert.equal(after.status, "active");
    assert.equal(after.anchorDay, 8);
    assert.equal(day(after.nextBillingDate), "2027-01-08");

    const [inv] = await invoicesOf(sub._id);
    assert.equal(day(inv.periodStart), "2026-12-08");
    assert.equal(day(inv.periodEnd), "2027-01-08");
  });

  it("leaves the debt overdue — reconnecting is not forgiving it", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07" });
    await runBilling(d("2026-12-07"));
    await activateSubscriber(sub._id, d("2026-12-08"));

    const [inv] = await invoicesOf(sub._id);
    assert.equal(day(inv.dueDate), "2026-12-07");
    assert.equal(day(inv.issueDate), "2026-12-07");
    assert.equal(inv.status, "unpaid");
  });

  it("keeps the new billing day in the months that follow", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07" });
    await runBilling(d("2026-12-07"));
    await activateSubscriber(sub._id, d("2026-12-08"));
    // Pay it off so the next cycle is not cut short.
    const [first] = await invoicesOf(sub._id);
    first.amountPaid = first.amount;
    first.status = "paid";
    await first.save();

    await billSubscriber(sub._id, d("2027-01-08"));
    const all = await invoicesOf(sub._id);
    assert.equal(all.length, 2);
    assert.equal(day(all[1].periodStart), "2027-01-08");
    assert.equal(day(all[1].periodEnd), "2027-02-08");
  });

  it("rolls only the newest invoice, leaving real arrears alone", async () => {
    const { sub } = await seedSubscriber({ start: "2026-10-07" });
    await billSubscriber(sub._id, d("2026-12-07")); // Oct, Nov, Dec
    await suspendUnpaid(d("2026-12-07"));

    await activateSubscriber(sub._id, d("2026-12-20"));
    const all = await invoicesOf(sub._id);
    assert.equal(all.length, 3);
    assert.deepEqual(all.map((i) => day(i.periodStart)), [
      "2026-10-07",
      "2026-11-07",
      "2026-12-20",
    ]);
    // The months they really used still stand, still owed.
    assert.equal(all.filter((i) => i.status === "unpaid").length, 3);
  });

  it("starts a fresh period for a reconnection with nothing open", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07", status: "suspended" });
    const res = await activateSubscriber(sub._id, d("2026-12-20"));
    assert.equal(res?.rolled, true);
    assert.equal(res?.invoicesCreated, 1);

    const [inv] = await invoicesOf(sub._id);
    assert.equal(day(inv.periodStart), "2026-12-20");
    assert.equal(day(inv.periodEnd), "2027-01-20");
    assert.equal((await reload(sub._id)).anchorDay, 20);
  });

  it("does not hand out free days when the running period is already paid", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07" });
    await billSubscriber(sub._id, d("2026-12-07"));
    const [inv] = await invoicesOf(sub._id);
    inv.amountPaid = inv.amount;
    inv.status = "paid";
    await inv.save();
    await Subscriber.updateOne({ _id: sub._id }, { $set: { status: "suspended" } });

    const res = await activateSubscriber(sub._id, d("2026-12-15"));
    assert.equal(res?.rolled, false);

    const after = await reload(sub._id);
    assert.equal(after.status, "active");
    assert.equal(after.anchorDay, 7, "billing day untouched");
    assert.equal(day(after.nextBillingDate), "2027-01-07");
    assert.equal((await invoicesOf(sub._id)).length, 1, "no extra invoice");
  });

  it("keeps the month-end anchor when reconnecting on the 31st", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07" });
    await runBilling(d("2026-12-07"));
    await activateSubscriber(sub._id, d("2026-12-31"));

    const after = await reload(sub._id);
    assert.equal(after.anchorDay, 31);
    assert.equal(day(after.nextBillingDate), "2027-01-31");

    const [inv] = await invoicesOf(sub._id);
    inv.amountPaid = inv.amount;
    inv.status = "paid";
    await inv.save();
    await billSubscriber(sub._id, d("2027-01-31"));
    const all = await invoicesOf(sub._id);
    // February is short, so the cycle clamps and then climbs back out.
    assert.equal(day(all[1].periodEnd), "2027-02-28");
  });

  it("is a no-op on the schedule when run twice in a day", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07" });
    await runBilling(d("2026-12-07"));
    await activateSubscriber(sub._id, d("2026-12-08"));
    const res = await activateSubscriber(sub._id, d("2026-12-08"));
    assert.equal(res?.rolled, true);
    assert.equal(day((await reload(sub._id)).nextBillingDate), "2027-01-08");
    assert.equal((await invoicesOf(sub._id)).length, 1);
  });
});

describe("credit", () => {
  it("holds an advance and spends it on open invoices oldest first", async () => {
    const { sub } = await seedSubscriber({ start: "2026-10-07", price: 1000 });
    await billSubscriber(sub._id, d("2026-12-07")); // three months owed

    const res = await addCredit(sub._id, { amount: 2500, date: d("2026-12-08") });
    assert.equal(res?.invoicesSettled, 2);
    // Everything that can go against an open invoice does, including the part
    // payment on the third, so nothing is left sitting in the credit pot.
    assert.equal(res?.credit, 0);

    const all = await invoicesOf(sub._id);
    assert.deepEqual(all.map((i) => i.status), ["paid", "paid", "partial"]);
    assert.equal(all[2].amountPaid, 500);
  });

  it("records what it spends on the subscriber's ledger", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07", price: 1000 });
    await billSubscriber(sub._id, d("2026-12-07"));
    await addCredit(sub._id, { amount: 1500, date: d("2026-12-08") });

    const after = await reload(sub._id);
    assert.equal(after.credit, 500);
    assert.deepEqual(after.creditEntries.map((e) => e.kind), ["in", "applied"]);
    assert.equal(after.creditEntries[1].amount, 1000);
  });
});

describe("settleStatus", () => {
  it("maps paid amounts onto stored statuses", () => {
    assert.equal(settleStatus(1000, 0), "unpaid");
    assert.equal(settleStatus(1000, 400), "partial");
    assert.equal(settleStatus(1000, 1000), "paid");
    assert.equal(settleStatus(1000, 1200), "paid");
    assert.equal(settleStatus(0, 0), "paid", "a free plan is settled on issue");
  });
});

describe("resumeBillingDate", () => {
  it("skips cycles that were never served, for back-dated starts", () => {
    assert.equal(day(resumeBillingDate(d("2026-06-07"), 7, d("2026-12-08"))), "2026-12-07");
  });

  it("leaves a future date alone", () => {
    assert.equal(day(resumeBillingDate(d("2027-01-07"), 7, d("2026-12-08"))), "2027-01-07");
  });
});
