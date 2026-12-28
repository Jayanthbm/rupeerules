import { describe, it, expect } from "vitest";
import { reducer } from "./useMoneyRules";

describe("useMoneyRules reducer", () => {
  it("preserves actuals when salary changes in SET_SALARY_COMMIT", () => {
    const state = {
      store: { activeMonth: "2026-09", months: {} },
      salary: 100000,
      actuals: { 1: 50000, 7: 200000 },
      breakdownItems: { 1: [{ id: "s1_rent", name: "Rent", amount: "50000" }] },
    };

    const next = reducer(state, { type: "SET_SALARY_COMMIT", value: "120,000" });
    expect(next.salary).toBe(120000);
    expect(next.actuals).toEqual({ 1: 50000, 7: 200000 });
    expect(next.breakdownItems).toEqual(state.breakdownItems);
  });

  it("defaults new Rule 7 items to the others group", () => {
    const state = {
      store: { activeMonth: "2026-09", months: {} },
      salary: 100000,
      actuals: {},
      breakdownItems: { 7: [] },
    };

    const next = reducer(state, { type: "ADD_ITEM", ruleId: 7 });
    expect(next.breakdownItems[7]).toHaveLength(1);
    expect(next.breakdownItems[7][0].group).toBe("others");
  });

  it("applies batched UPDATE_ITEM patch atomically and recomputes totals", () => {
    const state = {
      store: { activeMonth: "2026-09", months: {} },
      salary: 100000,
      actuals: { 8: 0 },
      breakdownItems: {
        8: [{ id: "w3_physical_gold", name: "Physical Gold", amount: 0, kind: "gold" }],
      },
    };

    const next = reducer(state, {
      type: "UPDATE_ITEM",
      ruleId: 8,
      itemId: "w3_physical_gold",
      patch: { amount: "1,50,000", grams: "10", purity: 22, ratePerGram: 15000, rateAt: 1700000000000 },
    });

    const gold = next.breakdownItems[8][0];
    expect(gold.amount).toBe("150000");
    expect(gold.grams).toBe("10");
    expect(gold.purity).toBe(22);
    expect(gold.ratePerGram).toBe(15000);
    expect(next.actuals[8]).toBe(150000);
  });

  it("restores a removed item at its original index and updates actuals", () => {
    const state = {
      store: { activeMonth: "2026-09", months: {} },
      salary: 100000,
      actuals: { 1: 40000 },
      breakdownItems: {
        1: [{ id: "s1_rent", name: "Rent", amount: "40000" }],
      },
    };

    const next = reducer(state, {
      type: "RESTORE_ITEM",
      ruleId: 1,
      index: 0,
      item: { id: "s1_groceries", name: "Groceries", amount: "10000" },
    });

    expect(next.breakdownItems[1]).toHaveLength(2);
    expect(next.breakdownItems[1][0].id).toBe("s1_groceries");
    expect(next.actuals[1]).toBe(50000);
  });
});
