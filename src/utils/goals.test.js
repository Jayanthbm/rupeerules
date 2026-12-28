import { describe, it, expect } from "vitest";
import { DEFAULT_GOALS_DATA, computeGoalStatuses } from "./goals";

describe("computeGoalStatuses", () => {
  it("does not double-count Emergency Fund synced into Rule 8 for totalAssets and netWorth", () => {
    const actuals = { 7: 500000, 8: 1500000 };
    const breakdownItems = {
      8: [
        { id: "w3_emergency", name: "Emergency Fund", amount: 500000, isLinked: true },
        { id: "w3_mf", name: "Mutual Funds", amount: 1000000 },
      ],
    };

    const result = computeGoalStatuses(DEFAULT_GOALS_DATA, actuals, breakdownItems, 100000, {});
    expect(result.metrics.totalAssets).toBe(1500000);
    expect(result.metrics.netWorth).toBe(1500000);
  });

  it("uses monthly living expenses (Rules 1-3) instead of Emergency Fund corpus for G7", () => {
    const goalsData = {
      ...DEFAULT_GOALS_DATA,
      passiveIncome: { checked: true, monthlyAmount: "65000" },
    };
    const storeMonths = {
      "2026-01": { salary: 100000, actuals: { 1: 45000, 2: 5000, 3: 10000, 7: 600000 } },
      "2026-02": { salary: 100000, actuals: { 1: 50000, 2: 5000, 3: 5000, 7: 650000 } },
    };

    const result = computeGoalStatuses(goalsData, { 7: 650000 }, {}, 100000, storeMonths);
    expect(result.metrics.avgEmergencyExpense).toBe(60000);
    expect(result.statuses.g7.done).toBe(true);
    expect(result.statuses.g7.progress).toBe(1);
  });

  it("does not mark Zero EMI (G10) as done when Rule 6 is blank", () => {
    const storeMonths = {
      "2026-01": { salary: 100000, actuals: { 1: 50000, 6: 20000 } },
    };

    const blankEmi = computeGoalStatuses(DEFAULT_GOALS_DATA, { 1: 50000 }, {}, 100000, storeMonths);
    expect(blankEmi.statuses.g10.done).toBe(false);

    const explicitZero = computeGoalStatuses(DEFAULT_GOALS_DATA, { 1: 50000, 6: 0 }, {}, 100000, storeMonths);
    expect(explicitZero.statuses.g10.done).toBe(true);
  });
});
