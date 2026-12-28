import { describe, it, expect } from "vitest";
import { mergeMonths } from "./syncEngine";

describe("mergeMonths", () => {
  it("inserts remote-only months preferring client_updated_at", () => {
    const { mergedMonths, dirtyKeysToPush } = mergeMonths({}, [
      {
        month_key: "2026-09",
        salary: 120000,
        actuals: { 1: 50000 },
        items: {},
        is_locked: true,
        client_updated_at: 1700000000000,
        updated_at: "2026-09-20T00:00:00.000Z",
      },
    ]);

    expect(mergedMonths["2026-09"].salary).toBe(120000);
    expect(mergedMonths["2026-09"].updatedAt).toBe(1700000000000);
    expect(mergedMonths["2026-09"].isLocked).toBe(true);
    expect(dirtyKeysToPush).toEqual([]);
  });

  it("marks local-only months dirty to push", () => {
    const { mergedMonths, dirtyKeysToPush } = mergeMonths(
      { "2026-10": { salary: 100000, actuals: {}, items: {}, updatedAt: 500 } },
      []
    );
    expect(mergedMonths["2026-10"].salary).toBe(100000);
    expect(dirtyKeysToPush).toEqual(["2026-10"]);
  });

  it("resolves conflicts using LWW timestamps", () => {
    const localMonths = {
      "2026-08": { salary: 90000, actuals: {}, items: {}, updatedAt: 1000 },
      "2026-09": { salary: 110000, actuals: {}, items: {}, updatedAt: 3000 },
    };
    const remoteRows = [
      { month_key: "2026-08", salary: 95000, actuals: {}, items: {}, client_updated_at: 2000 },
      { month_key: "2026-09", salary: 105000, actuals: {}, items: {}, client_updated_at: 2000 },
    ];

    const { mergedMonths, dirtyKeysToPush } = mergeMonths(localMonths, remoteRows);
    expect(mergedMonths["2026-08"].salary).toBe(95000); // remote wins
    expect(mergedMonths["2026-09"].salary).toBe(110000); // local wins
    expect(dirtyKeysToPush).toEqual(["2026-09"]);
  });

  it("preserves undefined isLocked when remote is_locked is null so past months stay default-locked", () => {
    const { mergedMonths } = mergeMonths({}, [
      {
        month_key: "2026-01",
        salary: 100000,
        actuals: {},
        items: {},
        is_locked: null,
        client_updated_at: 1000,
      },
    ]);
    expect(mergedMonths["2026-01"].isLocked).toBeUndefined();
  });

  it("always accepts remote for clean local months when dirtyKeys tracking is enabled", () => {
    const localMonths = {
      "2026-11": { salary: 100000, actuals: { 7: 601795 }, items: {}, updatedAt: 9999 },
      "2026-12": { salary: 100000, actuals: { 7: 602000 }, items: {}, updatedAt: 5000 },
    };
    const remoteRows = [
      { month_key: "2026-11", salary: 100000, actuals: { 7: 600770 }, items: {}, client_updated_at: 2000 },
      { month_key: "2026-12", salary: 100000, actuals: { 7: 600770 }, items: {}, client_updated_at: 2000 },
    ];

    const { mergedMonths, dirtyKeysToPush } = mergeMonths(localMonths, remoteRows, ["2026-12"]);
    // 2026-11 is clean -> accepts remote even with older timestamp
    expect(mergedMonths["2026-11"].actuals[7]).toBe(600770);
    // 2026-12 is dirty and newer -> keeps local and queues push
    expect(mergedMonths["2026-12"].actuals[7]).toBe(602000);
    expect(dirtyKeysToPush).toEqual(["2026-12"]);
  });
});
