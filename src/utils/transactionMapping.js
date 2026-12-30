export const TX_MAPPING_STORAGE_KEY = "rupeerules_tx_category_mapping_v1";
export const TX_INCOME_CATEGORIES_KEY = "rupeerules_tx_income_categories_v1";
export const DEFAULT_INCOME_CATEGORIES = ["Salary"];

export function loadSelectedIncomeCategories() {
  try {
    const raw = localStorage.getItem(TX_INCOME_CATEGORIES_KEY);
    if (raw === null) return [...DEFAULT_INCOME_CATEGORIES];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === "string") : [...DEFAULT_INCOME_CATEGORIES];
  } catch {
    return [...DEFAULT_INCOME_CATEGORIES];
  }
}

export function saveSelectedIncomeCategories(categories) {
  try {
    localStorage.setItem(TX_INCOME_CATEGORIES_KEY, JSON.stringify(Array.isArray(categories) ? categories : []));
  } catch {
    // Ignore storage quota errors
  }
}

export function computeIncomeTotal(incomeSummaries = [], selectedNames = []) {
  const selected = new Set(selectedNames || []);
  if (selected.size === 0) return 0;
  let total = 0;
  for (const cat of incomeSummaries || []) {
    if (cat && selected.has(cat.categoryName) && cat.total > 0) {
      total += Math.round(cat.total);
    }
  }
  return total;
}

/** Default starting mapping — user can override any category in the Auto-fill modal. */
export const DEFAULT_CATEGORY_MAPPING = {
  // Rule 1 — Essential Expenses
  Home: 1,
  Bills: 1,
  Commute: 1,
  Fuel: 1,
  Food: 1,
  Health: 1,
  Insurance: 1,
  Repairs: 1,
  Taxes: 1,
  "Family Transfers": 1,
  // Rule 2 — Guilt-Free Money
  Restaurant: 2,
  Shopping: 2,
  Entertainment: 2,
  Subscriptions: 2,
  Activities: 2,
  Events: 2,
  Sports: 2,
  Personal: 2,
  // Ignored by default (user can enable anytime)
  Loans: 0,
  "Home Improvements": 0,
  Travel: 0,
  Stay: 0,
  Gifts: 0,
  Contributions: 0,
  Others: 0,
};

/** Normalize a mapping value to 1 (Essential), 2 (Guilt-Free), or 0 (Ignore). */
export function normalizeMappingTarget(val) {
  const n = Number(val);
  if (n === 1 || n === 2) return n;
  return 0;
}

export function loadCategoryMapping() {
  try {
    const raw = localStorage.getItem(TX_MAPPING_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CATEGORY_MAPPING };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ...DEFAULT_CATEGORY_MAPPING };
    }
    const merged = { ...DEFAULT_CATEGORY_MAPPING };
    for (const [k, v] of Object.entries(parsed)) {
      merged[k] = normalizeMappingTarget(v);
    }
    return merged;
  } catch {
    return { ...DEFAULT_CATEGORY_MAPPING };
  }
}

export function saveCategoryMapping(mapping) {
  try {
    localStorage.setItem(TX_MAPPING_STORAGE_KEY, JSON.stringify(mapping || {}));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Group expense transactions by category, sorted descending by total amount (then name).
 * When `allCategories` is provided, categories with ₹0 spending are included too.
 * Each row: { categoryId, categoryName, count, total }.
 */
export function summarizeByCategory(transactions = [], allCategories = []) {
  const map = new Map();
  for (const cat of allCategories || []) {
    if (!cat || !cat.id) continue;
    map.set(cat.id, {
      categoryId: cat.id,
      categoryName: cat.name || "Uncategorized",
      count: 0,
      total: 0,
    });
  }
  for (const tx of transactions || []) {
    if (!tx) continue;
    const amt = Number(tx.amount);
    if (!Number.isFinite(amt) || amt <= 0) continue;
    const catId = tx.category_id || "uncategorized";
    const catName = tx.categoryName || tx.categories?.name || "Uncategorized";
    const existing = map.get(catId) || { categoryId: catId, categoryName: catName, count: 0, total: 0 };
    existing.count += 1;
    existing.total = Math.round((existing.total + amt) * 100) / 100;
    map.set(catId, existing);
  }
  return Array.from(map.values()).sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    return a.categoryName.localeCompare(b.categoryName);
  });
}

/**
 * Build Rule 1 (Essential) and Rule 2 (Guilt-Free) breakdown items from
 * summarized categories and the user's mapping ({ [categoryName]: 1 | 2 | 0 }).
 */
export function buildAutofillItems(categorySummaries = [], mapping = {}) {
  const rule1 = [];
  const rule2 = [];
  let rule1Total = 0;
  let rule2Total = 0;

  for (const cat of categorySummaries || []) {
    if (!cat || cat.total <= 0) continue;
    const target = normalizeMappingTarget(
      mapping[cat.categoryName] !== undefined ? mapping[cat.categoryName] : DEFAULT_CATEGORY_MAPPING[cat.categoryName]
    );
    if (target === 0) continue;

    const item = {
      id: `tx_cat_${cat.categoryId}`,
      name: cat.categoryName,
      amount: String(Math.round(cat.total)),
      source: "tx_autofill",
      categoryId: cat.categoryId,
    };

    if (target === 1) {
      rule1.push(item);
      rule1Total += Math.round(cat.total);
    } else if (target === 2) {
      rule2.push(item);
      rule2Total += Math.round(cat.total);
    }
  }

  return { rule1, rule2, rule1Total, rule2Total };
}

/** Compute [startIso, endIso) string bounds for a YYYY-MM month key (timezone-safe). */
export function getMonthDateBounds(monthKey) {
  const [yStr, mStr] = String(monthKey || "").split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  if (!Number.isFinite(y) || !Number.isFinite(m) || m < 1 || m > 12) return null;
  const start = `${y}-${String(m).padStart(2, "0")}-01T00:00:00`;
  const nextY = m === 12 ? y + 1 : y;
  const nextM = m === 12 ? 1 : m + 1;
  const end = `${nextY}-${String(nextM).padStart(2, "0")}-01T00:00:00`;
  return { start, end };
}
