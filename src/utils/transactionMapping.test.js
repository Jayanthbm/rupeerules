import { describe, it, expect } from "vitest";
import {
  getMonthDateBounds,
  summarizeByCategory,
  buildAutofillItems,
  normalizeMappingTarget,
  computeIncomeTotal,
} from "./transactionMapping";

describe("transactionMapping", () => {
  it("computes timezone-safe month bounds including December rollover", () => {
    expect(getMonthDateBounds("2026-12")).toEqual({
      start: "2026-12-01T00:00:00",
      end: "2027-01-01T00:00:00",
    });
    expect(getMonthDateBounds("2026-04")).toEqual({
      start: "2026-04-01T00:00:00",
      end: "2026-05-01T00:00:00",
    });
    expect(getMonthDateBounds("invalid")).toBeNull();
  });

  it("summarizes expense transactions by category descending", () => {
    const summary = summarizeByCategory([
      { category_id: "c1", categories: { name: "Bills" }, amount: 500 },
      { category_id: "c2", categories: { name: "Home" }, amount: 12000 },
      { category_id: "c1", categories: { name: "Bills" }, amount: 1500 },
      { category_id: "c3", categories: { name: "Bad" }, amount: -50 },
    ]);
    expect(summary).toEqual([
      { categoryId: "c2", categoryName: "Home", count: 1, total: 12000 },
      { categoryId: "c1", categoryName: "Bills", count: 2, total: 2000 },
    ]);
  });

  it("builds idempotent Rule 1 & Rule 2 items respecting user mapping", () => {
    const summaries = [
      { categoryId: "c_home", categoryName: "Home", count: 2, total: 14672 },
      { categoryId: "c_shop", categoryName: "Shopping", count: 4, total: 24527 },
      { categoryId: "c_loans", categoryName: "Loans", count: 1, total: 50000 },
    ];
    const mapping = { Home: 1, Shopping: 2, Loans: 0 };

    const result = buildAutofillItems(summaries, mapping);
    expect(result.rule1Total).toBe(14672);
    expect(result.rule2Total).toBe(24527);
    expect(result.rule1[0]).toMatchObject({
      id: "tx_cat_c_home",
      name: "Home",
      amount: "14672",
      source: "tx_autofill",
    });
    expect(result.rule2[0]).toMatchObject({
      id: "tx_cat_c_shop",
      name: "Shopping",
      amount: "24527",
      source: "tx_autofill",
    });
  });

  it("includes ₹0 categories when allCategories is provided", () => {
    const summary = summarizeByCategory(
      [{ category_id: "c1", categories: { name: "Bills" }, amount: 500 }],
      [
        { id: "c1", name: "Bills" },
        { id: "c2", name: "Travel" },
        { id: "c3", name: "Activities" },
      ]
    );
    expect(summary).toEqual([
      { categoryId: "c1", categoryName: "Bills", count: 1, total: 500 },
      { categoryId: "c3", categoryName: "Activities", count: 0, total: 0 },
      { categoryId: "c2", categoryName: "Travel", count: 0, total: 0 },
    ]);
  });

  it("computes selected income total cleanly", () => {
    const income = [
      { categoryId: "i1", categoryName: "Salary", count: 1, total: 144448 },
      { categoryId: "i2", categoryName: "Freelancing", count: 1, total: 15000 },
    ];
    expect(computeIncomeTotal(income, ["Salary"])).toBe(144448);
    expect(computeIncomeTotal(income, ["Salary", "Freelancing"])).toBe(159448);
    expect(computeIncomeTotal(income, [])).toBe(0);
  });

  it("normalizes mapping targets safely", () => {
    expect(normalizeMappingTarget(1)).toBe(1);
    expect(normalizeMappingTarget("2")).toBe(2);
    expect(normalizeMappingTarget(9)).toBe(0);
    expect(normalizeMappingTarget(undefined)).toBe(0);
  });
});
