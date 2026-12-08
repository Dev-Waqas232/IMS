import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addDays,
  addMonthsAnchored,
  daysInMonth,
  diffDays,
  monthKey,
  toDateOnly,
  todayUTC,
} from "@/lib/dates";

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const day = (x: Date) => x.toISOString().slice(0, 10);

describe("addMonthsAnchored", () => {
  it("keeps the anchor day month after month", () => {
    assert.equal(day(addMonthsAnchored(d("2026-12-08"), 1, 8)), "2027-01-08");
    assert.equal(day(addMonthsAnchored(d("2027-01-08"), 1, 8)), "2027-02-08");
  });

  it("clamps into short months without losing the anchor", () => {
    assert.equal(day(addMonthsAnchored(d("2027-01-31"), 1, 31)), "2027-02-28");
    // The anchor is remembered, so it climbs back out the following month.
    assert.equal(day(addMonthsAnchored(d("2027-02-28"), 1, 31)), "2027-03-31");
  });

  it("handles leap years", () => {
    assert.equal(day(addMonthsAnchored(d("2028-01-31"), 1, 31)), "2028-02-29");
    assert.equal(daysInMonth(2028, 1), 29);
  });

  it("rolls across a year boundary", () => {
    assert.equal(day(addMonthsAnchored(d("2026-12-15"), 1, 15)), "2027-01-15");
  });
});

describe("diffDays", () => {
  it("counts whole days, signed", () => {
    assert.equal(diffDays(d("2026-12-08"), d("2026-12-08")), 0);
    assert.equal(diffDays(d("2026-12-08"), d("2026-12-11")), 3);
    assert.equal(diffDays(d("2026-12-08"), d("2026-12-01")), -7);
  });

  it("ignores the time of day", () => {
    const morning = new Date("2026-12-08T06:30:00.000Z");
    const night = new Date("2026-12-09T23:59:00.000Z");
    assert.equal(diffDays(morning, night), 1);
  });
});

describe("toDateOnly", () => {
  it("accepts YYYY-MM-DD and strips time from dates", () => {
    assert.equal(day(toDateOnly("2026-12-08")), "2026-12-08");
    assert.equal(day(toDateOnly(new Date("2026-12-08T19:45:00.000Z"))), "2026-12-08");
  });
});

describe("todayUTC", () => {
  it("uses the app timezone, not the server's", () => {
    const previous = process.env.APP_TIMEZONE;
    process.env.APP_TIMEZONE = "Asia/Karachi";
    try {
      // 20:00 UTC on the 7th is already the 8th in Karachi (UTC+5).
      assert.equal(day(todayUTC(new Date("2026-12-07T20:00:00.000Z"))), "2026-12-08");
      assert.equal(day(todayUTC(new Date("2026-12-07T18:00:00.000Z"))), "2026-12-07");
    } finally {
      if (previous === undefined) delete process.env.APP_TIMEZONE;
      else process.env.APP_TIMEZONE = previous;
    }
  });

  it("always lands on UTC midnight", () => {
    assert.equal(todayUTC(new Date("2026-12-08T13:22:11.000Z")).toISOString().slice(10), "T00:00:00.000Z");
  });
});

describe("misc helpers", () => {
  it("addDays and monthKey", () => {
    assert.equal(day(addDays(d("2026-12-08"), 24)), "2027-01-01");
    assert.equal(monthKey(d("2026-12-08")), "2026-12");
  });
});
