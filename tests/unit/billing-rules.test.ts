import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  capAllocations,
  cutoffInvoiceFilter,
  getInvoiceDisplayStatus,
  isPastCutoff,
  lastPaymentDate,
  OPEN_INVOICE_STATUSES,
  type CutoffInvoice,
} from "@/lib/billing";

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const TODAY = d("2026-12-08");

const inv = (over: Partial<CutoffInvoice> = {}): CutoffInvoice => ({
  status: "unpaid",
  dueDate: d("2026-12-08"),
  amount: 1000,
  amountPaid: 0,
  ...over,
});

describe("isPastCutoff", () => {
  it("bites on the due date itself — there is no grace period", () => {
    assert.equal(isPastCutoff(inv({ dueDate: d("2026-12-08") }), TODAY), true);
  });

  it("is true for anything already past due", () => {
    assert.equal(isPastCutoff(inv({ dueDate: d("2026-12-01") }), TODAY), true);
  });

  it("is false before the due date", () => {
    assert.equal(isPastCutoff(inv({ dueDate: d("2026-12-09") }), TODAY), false);
    assert.equal(isPastCutoff(inv({ dueDate: d("2027-01-08") }), TODAY), false);
  });

  it("is true for a part payment that still owes money", () => {
    assert.equal(isPastCutoff(inv({ status: "partial", amountPaid: 400 }), TODAY), true);
  });

  it("is false once the invoice is settled, however it was settled", () => {
    assert.equal(isPastCutoff(inv({ status: "paid", amountPaid: 1000 }), TODAY), false);
    // Defensive: amountPaid covers the amount but the stored status lags behind.
    assert.equal(isPastCutoff(inv({ status: "unpaid", amountPaid: 1000 }), TODAY), false);
    assert.equal(isPastCutoff(inv({ status: "unpaid", amountPaid: 1200 }), TODAY), false);
  });

  it("ignores void invoices", () => {
    assert.equal(isPastCutoff(inv({ status: "void", dueDate: d("2026-01-01") }), TODAY), false);
  });

  it("accepts an ISO string due date, as the DTOs carry", () => {
    assert.equal(isPastCutoff(inv({ dueDate: "2026-12-08T00:00:00.000Z" }), TODAY), true);
    assert.equal(isPastCutoff(inv({ dueDate: "2026-12-20T00:00:00.000Z" }), TODAY), false);
  });

  it("ignores the time of day on today", () => {
    assert.equal(isPastCutoff(inv(), new Date("2026-12-08T23:30:00.000Z")), true);
  });
});

describe("cutoffInvoiceFilter", () => {
  it("matches the predicate: open statuses, due on or before today", () => {
    const f = cutoffInvoiceFilter(TODAY);
    assert.deepEqual(f.status.$in, ["unpaid", "partial"]);
    assert.equal(f.dueDate.$lte, TODAY);
  });

  it("covers exactly the statuses that can still owe money", () => {
    // If a status is ever added to OPEN_INVOICE_STATUSES, the predicate has to
    // agree with it, or service and the UI would drift apart.
    for (const status of OPEN_INVOICE_STATUSES) {
      assert.equal(isPastCutoff(inv({ status, amountPaid: 0 }), TODAY), true, status);
    }
    for (const status of ["paid", "void"] as const) {
      assert.equal(isPastCutoff(inv({ status }), TODAY), false, status);
      assert.equal(cutoffInvoiceFilter(TODAY).status.$in.includes(status as never), false, status);
    }
  });
});

describe("getInvoiceDisplayStatus", () => {
  const show = (over: Partial<CutoffInvoice>) => getInvoiceDisplayStatus(inv(over), TODAY);

  it("reads due today on the billing day", () => {
    const s = show({ dueDate: d("2026-12-08") });
    assert.equal(s.status, "due_soon");
    assert.equal(s.label, "Due today");
    assert.equal(s.daysLeft, 0);
  });

  it("counts the days once late", () => {
    const s = show({ dueDate: d("2026-12-05") });
    assert.equal(s.status, "overdue");
    assert.equal(s.tone, "red");
    assert.match(s.detail, /3 days late/);
  });

  it("flags a part payment in the detail line", () => {
    assert.match(show({ status: "partial", amountPaid: 400, dueDate: d("2026-12-05") }).detail, /Partial/);
  });

  it("is green once paid and gray once void", () => {
    assert.equal(show({ status: "paid", amountPaid: 1000 }).tone, "green");
    assert.equal(show({ status: "void" }).tone, "gray");
  });

  it("warns inside the warning window and stays neutral outside it", () => {
    assert.equal(getInvoiceDisplayStatus(inv({ dueDate: d("2026-12-10") }), TODAY, 3).status, "due_soon");
    assert.equal(getInvoiceDisplayStatus(inv({ dueDate: d("2026-12-20") }), TODAY, 3).status, "pending");
  });

  it("agrees with isPastCutoff on every boundary day", () => {
    for (const [due, expected] of [
      ["2026-12-06", true],
      ["2026-12-07", true],
      ["2026-12-08", true],
      ["2026-12-09", false],
    ] as const) {
      const info = getInvoiceDisplayStatus(inv({ dueDate: d(due) }), TODAY);
      assert.equal(isPastCutoff(inv({ dueDate: d(due) }), TODAY), expected, due);
      assert.equal((info.daysLeft ?? 1) <= 0, expected, due);
    }
  });
});

describe("lastPaymentDate", () => {
  it("returns the latest payment date", () => {
    const got = lastPaymentDate([
      { date: "2026-12-02T00:00:00.000Z" },
      { date: "2026-12-11T00:00:00.000Z" },
      { date: "2026-12-07T00:00:00.000Z" },
    ]);
    assert.equal(got?.slice(0, 10), "2026-12-11");
  });

  it("is null when nothing has been paid", () => {
    assert.equal(lastPaymentDate([]), null);
  });
});

describe("capAllocations", () => {
  const a = (charge: string, amount: number) => ({ charge, amount });

  it("hands out exactly what was asked for when there is enough", () => {
    const { capped, leftover } = capAllocations(1500, [a("r", 1000), a("w", 500)]);
    assert.deepEqual(capped, [a("r", 1000), a("w", 500)]);
    assert.equal(leftover, 0);
  });

  it("stops when the money runs out, in the order given", () => {
    const { capped, leftover } = capAllocations(1200, [a("r", 1000), a("w", 500)]);
    assert.deepEqual(capped, [a("r", 1000), a("w", 200)]);
    assert.equal(leftover, 0);
  });

  it("leaves the remainder for credit", () => {
    const { capped, leftover } = capAllocations(2000, [a("r", 1000)]);
    assert.deepEqual(capped, [a("r", 1000)]);
    assert.equal(leftover, 1000);
  });

  it("allocates nothing when there is no extra", () => {
    assert.deepEqual(capAllocations(0, [a("r", 1000)]), { capped: [], leftover: 0 });
  });

  it("ignores junk amounts rather than inventing money", () => {
    const { capped, leftover } = capAllocations(500, [a("r", -100), a("w", 300)]);
    assert.deepEqual(capped, [a("w", 300)]);
    assert.equal(leftover, 200);
  });
});
