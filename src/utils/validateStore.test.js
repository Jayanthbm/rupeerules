import { describe, it, expect } from "vitest";
import {
  isValidMonthKey,
  sanitizeActuals,
  sanitizeItemsMap,
  sanitizeMonthEntry,
  sanitizeMonthsMap,
} from "./validateStore";

describe("validateStore", () => {
  it("validates YYYY-MM month keys", () => {
    expect(isValidMonthKey("2026-01")).toBe(true);
    expect(isValidMonthKey("2026-12")).toBe(true);
    expect(isValidMonthKey("2026-00")).toBe(false);
    expect(isValidMonthKey("2026-13")).toBe(false);
    expect(isValidMonthKey("bad-key")).toBe(false);
  });

  it("drops non-finite actuals and malformed item lists", () => {
    expect(sanitizeActuals({ 1: 500, 2: "bad", 3: Infinity, 4: null, 5: 0 })).toEqual({ 1: 500, 5: 0 });
    expect(
      sanitizeItemsMap({
        1: [{ id: "a", name: "Rent", amount: 100 }, null, "bad", []],
        2: "not-an-array",
      })
    ).toEqual({
      1: [{ id: "a", name: "Rent", amount: 100 }],
    });
  });

  it("sanitizes month entries and rejects invalid salaries", () => {
    expect(sanitizeMonthEntry(null)).toBeNull();
    expect(sanitizeMonthEntry({ salary: -100 })).toBeNull();
    expect(sanitizeMonthEntry({ salary: "abc" })).toBeNull();
    expect(sanitizeMonthEntry({ salary: 100000, actuals: { 1: 50000 }, items: {} })).toEqual({
      salary: 100000,
      actuals: { 1: 50000 },
      items: {},
    });
  });

  it("filters invalid month keys from months map", () => {
    const clean = sanitizeMonthsMap({
      "2026-09": { salary: 100000, actuals: { 1: 50000 }, items: {} },
      "2026-99": { salary: 100000 },
      bogus: { salary: 100000 },
    });
    expect(Object.keys(clean)).toEqual(["2026-09"]);
  });
});
