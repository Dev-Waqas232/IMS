import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import type { Types } from "mongoose";
import { todayUTC } from "@/lib/dates";
import { Charge } from "@/models/Charge";
import { Expense } from "@/models/Expense";
import { Invoice } from "@/models/Invoice";
import { Subscriber } from "@/models/Subscriber";
import { billSubscriber, suspendUnpaid } from "@/server/billing";
import { allocateToCharges, chargeBalance, payCharge, recordChargeCost } from "@/server/charges";
import { chargeBalancesFor, listCharges, openChargesFor } from "@/server/queries/charges";
import { monthlySeries } from "@/server/queries/reports";
import { getSubscriber, listSubscribers } from "@/server/queries/subscribers";
import { d, resetDB, seedSubscriber, startDB, stopDB } from "../helpers/db";

before(startDB);
after(stopDB);
beforeEach(resetDB);

const makeCharge = (subscriber: Types.ObjectId, over: Record<string, unknown> = {}) =>
  Charge.create({
    subscriber,
    title: "TP-Link router",
    amount: 3000,
    date: d("2026-12-01"),
    ...over,
  });

describe("payCharge", () => {
  it("records a part payment and leaves the rest owing", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07" });
    const charge = await makeCharge(sub._id);

    const res = await payCharge(charge._id, { amount: 1000, date: d("2026-12-10") });
    assert.equal(res?.applied, 1000);
    assert.equal(res?.balance, 2000);
    assert.equal(res?.status, "partial");

    const after = await Charge.findById(charge._id);
    assert.equal(after?.amountPaid, 1000);
    assert.equal(after?.payments.length, 1);
  });

  it("settles the charge when the balance is covered", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07" });
    const charge = await makeCharge(sub._id);
    await payCharge(charge._id, { amount: 1000, date: d("2026-12-10") });
    const res = await payCharge(charge._id, { amount: 2000, date: d("2027-01-10") });
    assert.equal(res?.status, "paid");
    assert.equal(res?.balance, 0);
  });

  it("never takes more than the charge is worth", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07" });
    const charge = await makeCharge(sub._id, { amount: 1000 });
    const res = await payCharge(charge._id, { amount: 5000, date: d("2026-12-10") });
    assert.equal(res?.applied, 1000, "the surplus is left for the caller to place");
    assert.equal((await Charge.findById(charge._id))?.amountPaid, 1000);
  });

  it("refuses to touch a void charge", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07" });
    const charge = await makeCharge(sub._id, { status: "void" });
    const res = await payCharge(charge._id, { amount: 500, date: d("2026-12-10") });
    assert.equal(res?.applied, 0);
  });
});

describe("allocateToCharges", () => {
  it("pays the charges it is pointed at, in order", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07" });
    const router = await makeCharge(sub._id, { title: "Router", amount: 3000 });
    const cable = await makeCharge(sub._id, { title: "Cable", amount: 1000 });

    const res = await allocateToCharges(
      sub._id,
      [
        { charge: String(cable._id), amount: 1000 },
        { charge: String(router._id), amount: 500 },
      ],
      { date: d("2026-12-10") },
    );
    assert.equal(res.applied, 1500);
    assert.deepEqual(res.settled, [String(cable._id)]);
    assert.equal((await Charge.findById(router._id))?.status, "partial");
  });

  it("caps each allocation at what that charge still owes", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07" });
    const charge = await makeCharge(sub._id, { amount: 1000 });
    const res = await allocateToCharges(
      sub._id,
      [{ charge: String(charge._id), amount: 4000 }],
      { date: d("2026-12-10") },
    );
    assert.equal(res.applied, 1000);
  });

  it("will not pay another customer's charge", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07" });
    const other = await Subscriber.create({
      name: "Someone Else",
      phone: "03009999999",
      plan: sub.plan,
      startDate: d("2026-12-01"),
      anchorDay: 1,
      nextBillingDate: d("2027-01-01"),
    });
    const theirs = await makeCharge(other._id);

    const res = await allocateToCharges(sub._id, [{ charge: String(theirs._id), amount: 1000 }], {
      date: d("2026-12-10"),
    });
    assert.equal(res.applied, 0);
    assert.equal((await Charge.findById(theirs._id))?.amountPaid, 0);
  });

  it("records which invoice the money came in on", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07" });
    const charge = await makeCharge(sub._id);
    const invoiceId = sub._id; // any id: the field is only a back-reference
    await allocateToCharges(sub._id, [{ charge: String(charge._id), amount: 500 }], {
      date: d("2026-12-10"),
      invoice: invoiceId,
    });
    const after = await Charge.findById(charge._id);
    assert.equal(String(after?.payments[0].invoice), String(invoiceId));
  });
});

describe("charge balances", () => {
  it("adds up only what is still open", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07" });
    await makeCharge(sub._id, { amount: 3000 });
    await makeCharge(sub._id, { amount: 1000, amountPaid: 1000, status: "paid" });
    await makeCharge(sub._id, { amount: 5000, status: "void" });

    assert.equal(await chargeBalance(sub._id), 3000);
    const map = await chargeBalancesFor([sub._id]);
    assert.equal(map.get(String(sub._id)), 3000);
  });

  it("lists open charges oldest first, for the payment screen", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07" });
    await makeCharge(sub._id, { title: "Newer", date: d("2026-12-05") });
    await makeCharge(sub._id, { title: "Older", date: d("2026-11-01") });
    await makeCharge(sub._id, { title: "Done", date: d("2026-10-01"), amountPaid: 3000, status: "paid" });

    const open = await openChargesFor(String(sub._id));
    assert.deepEqual(open.map((c) => c.title), ["Older", "Newer"]);
    assert.equal(open[0].balance, 3000);
  });

  it("is zero for a subscriber with nothing on the slate", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07" });
    assert.equal(await chargeBalance(sub._id), 0);
    assert.deepEqual(await openChargesFor(String(sub._id)), []);
  });
});

describe("listCharges", () => {
  it("totals what was billed, collected and is still out", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07" });
    await makeCharge(sub._id, { amount: 3000, amountPaid: 1000, status: "partial" });
    await makeCharge(sub._id, { amount: 1000, amountPaid: 1000, status: "paid" });

    const res = await listCharges({});
    assert.equal(res.total, 2);
    assert.equal(res.totals.billed, 4000);
    assert.equal(res.totals.collected, 2000);
    assert.equal(res.totals.outstanding, 2000);
  });

  it("filters to outstanding only", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07" });
    await makeCharge(sub._id, { title: "Open", amount: 3000 });
    await makeCharge(sub._id, { title: "Settled", amount: 1000, amountPaid: 1000, status: "paid" });

    const res = await listCharges({ status: "outstanding" });
    assert.deepEqual(res.items.map((c) => c.title), ["Open"]);
  });

  it("finds charges by the customer who owes them", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07" });
    await makeCharge(sub._id, { title: "Router" });
    const res = await listCharges({ q: "Test Customer" });
    assert.equal(res.items.length, 1);
    assert.equal(res.items[0].subscriber?.name, "Test Customer");
  });
});

describe("recordChargeCost", () => {
  it("writes the cost to us as a company expense", async () => {
    const expense = await recordChargeCost({
      title: "Router (for customer)",
      amount: 2200,
      category: "Equipment",
      date: d("2026-12-01"),
    });
    assert.ok(expense);
    const saved = await Expense.findById(expense!._id);
    assert.equal(saved?.amount, 2200);
    assert.equal(saved?.category, "Equipment");
  });

  it("writes nothing when no cost was entered", async () => {
    const expense = await recordChargeCost({
      title: "Labour only",
      amount: 0,
      category: "Equipment",
      date: d("2026-12-01"),
    });
    assert.equal(expense, null);
    assert.equal(await Expense.countDocuments({}), 0);
  });
});

describe("charges and the rest of the system", () => {
  it("never disconnects anybody — service follows the monthly invoice only", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07" });
    await billSubscriber(sub._id, d("2026-12-07"));
    const [invoice] = await Invoice.find({ subscriber: sub._id });
    invoice.amountPaid = invoice.amount;
    invoice.status = "paid";
    await invoice.save();
    // A big unpaid charge sitting on the account.
    await makeCharge(sub._id, { amount: 9000 });

    assert.equal(await suspendUnpaid(d("2027-01-01")), 0);
    assert.equal((await Subscriber.findById(sub._id))?.status, "active");
  });

  it("counts into the customer's outstanding balance", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07", price: 1000 });
    await billSubscriber(sub._id, d("2026-12-07")); // 1000 owed on the invoice
    await makeCharge(sub._id, { amount: 3000 }); // plus 3000 for a router

    const detail = await getSubscriber(String(sub._id));
    assert.equal(detail?.totals.balance, 4000, "invoice + charge");
    assert.equal(detail?.totals.charges, 3000);
    assert.equal(detail?.subscriber.chargeBalance, 3000);

    const list = await listSubscribers({});
    assert.equal(list.items[0].balance, 4000);
  });

  it("drops out of the balance as the charge is paid off", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07", price: 1000 });
    await billSubscriber(sub._id, d("2026-12-07"));
    const charge = await makeCharge(sub._id, { amount: 3000 });

    await payCharge(charge._id, { amount: 3000, date: d("2026-12-20") });
    const detail = await getSubscriber(String(sub._id));
    assert.equal(detail?.totals.charges, 0);
    assert.equal(detail?.totals.balance, 1000, "only the invoice is left");
  });

  it("keeps a void charge out of the balance entirely", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07" });
    await makeCharge(sub._id, { amount: 5000, status: "void" });
    const detail = await getSubscriber(String(sub._id));
    assert.equal(detail?.totals.charges, 0);
  });

  it("shows charge money as collected revenue, apart from subscriptions", async () => {
    const { sub } = await seedSubscriber({ start: "2026-12-07", price: 1000 });
    const charge = await makeCharge(sub._id, { amount: 3000 });
    await payCharge(charge._id, { amount: 3000, date: todayUTC() });

    const series = await monthlySeries(2);
    const thisMonth = series[series.length - 1];
    assert.equal(thisMonth.charges, 3000);
    assert.equal(thisMonth.collected, 0, "subscription revenue stays its own number");
    assert.equal(thisMonth.profit, 3000 - thisMonth.expenses);
  });
});
