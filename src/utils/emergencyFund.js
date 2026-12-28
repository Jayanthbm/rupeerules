import { EMERGENCY_FUND_GROUPS, DEFAULT_EMERGENCY_GROUP } from "../rules";

const VALID_GROUP_KEYS = new Set(EMERGENCY_FUND_GROUPS.map((g) => g.key));

/** Normalize any item's group key, falling back to "others" for legacy/missing values. */
export function normalizeEmergencyGroup(group) {
  return VALID_GROUP_KEYS.has(group) ? group : DEFAULT_EMERGENCY_GROUP;
}

/**
 * Partition Rule 7 (Emergency Fund) breakdown items into the 3 ordered sub-sections
 * and compute a read-only subtotal for each section.
 */
export function groupEmergencyItems(items = []) {
  const buckets = new Map();
  for (const def of EMERGENCY_FUND_GROUPS) {
    buckets.set(def.key, { ...def, items: [], total: 0 });
  }

  for (const item of items || []) {
    if (!item) continue;
    const key = normalizeEmergencyGroup(item.group);
    const bucket = buckets.get(key);
    bucket.items.push(item);
    const amt = Number(item.amount);
    if (item.amount !== "" && item.amount !== undefined && item.amount !== null && Number.isFinite(amt)) {
      bucket.total += amt;
    }
  }

  return EMERGENCY_FUND_GROUPS.map((def) => buckets.get(def.key));
}
