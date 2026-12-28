import { calculateHealthScore, getHealthStatus } from "./healthScore";

/**
 * Utility to process multi-month raw data into aggregated reports format
 */
export function computeReportsData(months) {
  if (!months || typeof months !== "object") {
    return {
      monthlyBreakdowns: [],
      totalTrackedSpending: 0,
      avgSavingsRate: 0,
      activeMonthCount: 0,
    };
  }

  const monthKeys = Object.keys(months)
    .filter((key) => Number(months[key]?.salary) > 0)
    .sort();
  let trackedSalary = 0;
  let trackedSpending = 0;
  let trackedInvested = 0;
  let monthCount = 0;

  const list = monthKeys.map((key) => {
    const data = months[key] || {};
    const sal = data.salary || 0;
    const act = data.actuals || {};

    const essentials = Number(act[1]) || 0;
    const guiltFree = Number(act[2]) || 0;
    const debt = Number(act[3]) || 0;
    const goals = Number(act[4]) || 0;
    const wealth = Number(act[5]) || 0;

    // Wealth / Obligations actuals
    const maxEmi = Number(act[6]) || 0;
    const emergencyFund = Number(act[7]) || 0;
    const fireCorpus = Number(act[8]) || 0;

    const totalSpending = essentials + guiltFree + debt + goals + wealth;
    const livingExpenses = essentials + guiltFree + debt; // core living expenses (Rules 1 + 2 + 3)
    const nonNegotiableCosts = essentials + debt; // non-negotiable survival & debt costs for emergency buffer

    if (sal > 0) {
      trackedSalary += sal;
      trackedSpending += totalSpending;
      trackedInvested += (wealth + goals);
      monthCount++;
    }

    const savingsRate = sal > 0 ? Math.round(((goals + wealth) / sal) * 100) : 0;

    return {
      monthKey: key,
      salary: sal,
      essentials,
      guiltFree,
      debt,
      goals,
      wealth,
      maxEmi,
      emergencyFund,
      fireCorpus,
      livingExpenses,
      nonNegotiableCosts,
      targetEssentials: sal * 0.55,
      targetGuiltFree: sal * 0.05,
      targetDebt: sal * 0.10,
      targetGoals: sal * 0.15,
      targetWealth: sal * 0.15,
      targetMaxEmi: sal * 0.4,
      totalSpending,
      savingsRate,
      diff: sal - totalSpending,
    };
  });

  // Calculate rolling/history averages only for months with actual expenses recorded
  const monthsWithEmergencyData = list.filter((r) => r.nonNegotiableCosts > 0);
  const emergencyRecordedCount = monthsWithEmergencyData.length;

  // Emergency Fund Benchmark:
  // If >= 6 months recorded: Average non-negotiable expenses (Essentials + Debt) * 6
  // Otherwise: Salary * 6 fallback
  const hasEmergencyAvg = emergencyRecordedCount >= 6;
  const avgEmergencyExpense = hasEmergencyAvg
    ? Math.round(
        monthsWithEmergencyData.reduce((acc, r) => acc + r.nonNegotiableCosts, 0) /
          emergencyRecordedCount
      )
    : 0;

  const monthsWithLivingData = list.filter((r) => r.livingExpenses > 0);
  const livingRecordedCount = monthsWithLivingData.length;

  // FIRE Number Benchmark:
  // If >= 12 months recorded: 25x Annual Living Expenses (Avg Monthly Living Expenses * 12 * 25)
  // Otherwise: Salary * 120 (10x Annual Salary milestone fallback)
  const hasFireAvg = livingRecordedCount >= 12;
  const avgLivingExpense = hasFireAvg
    ? Math.round(
        monthsWithLivingData.reduce((acc, r) => acc + r.livingExpenses, 0) /
          livingRecordedCount
      )
    : 0;

  // Enhance rows with dynamic/adaptive benchmarks & source metadata
  const listWithTargets = list.map((r) => {
    const targetEmergency = hasEmergencyAvg
      ? avgEmergencyExpense * 6
      : (r.salary > 0 ? r.salary * 6 : 0);

    const targetFire = hasFireAvg
      ? avgLivingExpense * 12 * 25
      : (r.salary > 0 ? r.salary * 120 : 0);

    const monthRules = [
      { id: 1, actualRaw: r.essentials > 0 ? String(r.essentials) : "", actual: r.essentials, recommended: r.targetEssentials },
      { id: 2, actualRaw: r.guiltFree > 0 ? String(r.guiltFree) : "", actual: r.guiltFree, recommended: r.targetGuiltFree },
      { id: 3, actualRaw: r.debt > 0 ? String(r.debt) : "", actual: r.debt, recommended: r.targetDebt },
      { id: 4, actualRaw: r.goals > 0 ? String(r.goals) : "", actual: r.goals, recommended: r.targetGoals },
      { id: 5, actualRaw: r.wealth > 0 ? String(r.wealth) : "", actual: r.wealth, recommended: r.targetWealth },
      { id: 6, actualRaw: r.maxEmi > 0 ? String(r.maxEmi) : "", actual: r.maxEmi, recommended: r.targetMaxEmi },
      { id: 7, actualRaw: r.emergencyFund > 0 ? String(r.emergencyFund) : "", actual: r.emergencyFund, recommended: targetEmergency },
      { id: 8, actualRaw: r.fireCorpus > 0 ? String(r.fireCorpus) : "", actual: r.fireCorpus, recommended: targetFire },
    ];
    const healthScore = calculateHealthScore(monthRules, r.salary);
    const healthStatus = getHealthStatus(healthScore);

    return {
      ...r,
      targetEmergency,
      targetFire,
      healthScore,
      healthStatus,
      emergencySource: hasEmergencyAvg ? `6× Avg Essentials+Debt (₹${avgEmergencyExpense.toLocaleString("en-IN")}/mo)` : "6× Monthly Salary",
      fireSource: hasFireAvg ? `25× Annual Expenses (₹${avgLivingExpense.toLocaleString("en-IN")}/mo)` : "120× Monthly Salary (10× Annual)",
      isEmergencyAdaptive: hasEmergencyAvg,
      isFireAdaptive: hasFireAvg,
    };
  });

  const averageRate = monthCount > 0 && trackedSalary > 0
    ? Math.round((trackedInvested / trackedSalary) * 100)
    : 0;

  return {
    monthlyBreakdowns: listWithTargets,
    totalTrackedSpending: trackedSpending,
    avgSavingsRate: averageRate,
    activeMonthCount: monthCount,
    hasEmergencyAvg,
    hasFireAvg,
    avgEmergencyExpense,
    avgLivingExpense,
  };
}

