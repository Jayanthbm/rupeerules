import { describe, it, expect } from "vitest";
import { normalizeEmergencyGroup, groupEmergencyItems } from "./emergencyFund";

describe("normalizeEmergencyGroup", () => {
  it("keeps valid group keys", () => {
    expect(normalizeEmergencyGroup("fd")).toBe("fd");
    expect(normalizeEmergencyGroup("savings")).toBe("savings");
    expect(normalizeEmergencyGroup("others")).toBe("others");
  });

  it("falls back to others for missing or invalid values", () => {
    expect(normalizeEmergencyGroup(undefined)).toBe("others");
    expect(normalizeEmergencyGroup(null)).toBe("others");
    expect(normalizeEmergencyGroup("")).toBe("others");
    expect(normalizeEmergencyGroup("crypto")).toBe("others");
  });
});

describe("groupEmergencyItems", () => {
  it("returns all 3 sections in order even when empty", () => {
    const groups = groupEmergencyItems([]);
    expect(groups.map((g) => g.key)).toEqual(["fd", "savings", "others"]);
    expect(groups.every((g) => g.items.length === 0 && g.total === 0)).toBe(true);
  });

  it("places legacy items without group in Others by default", () => {
    const groups = groupEmergencyItems([
      { id: "w2_bank", name: "Bank Savings / FDs", amount: "100000" },
      { id: "w2_liquid", name: "Liquid Mutual Funds", amount: "50000" },
    ]);
    const others = groups.find((g) => g.key === "others");
    expect(others.items).toHaveLength(2);
    expect(others.total).toBe(150000);
    expect(groups.find((g) => g.key === "fd").total).toBe(0);
    expect(groups.find((g) => g.key === "savings").total).toBe(0);
  });

  it("computes read-only subtotals per section accurately", () => {
    const groups = groupEmergencyItems([
      { id: "1", name: "SBI FD", amount: "200000", group: "fd" },
      { id: "2", name: "HDFC FD", amount: 50000, group: "fd" },
      { id: "3", name: "Savings Acct", amount: "75000", group: "savings" },
      { id: "4", name: "Cash", amount: "", group: "others" },
      { id: "5", name: "Arbitrage", amount: "25000", group: "others" },
    ]);

    expect(groups.find((g) => g.key === "fd").total).toBe(250000);
    expect(groups.find((g) => g.key === "savings").total).toBe(75000);
    expect(groups.find((g) => g.key === "others").total).toBe(25000);
  });
});
