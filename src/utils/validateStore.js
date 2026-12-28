const MONTH_KEY_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isValidMonthKey(key) {
  return typeof key === "string" && MONTH_KEY_RE.test(key);
}

export function sanitizeActuals(actuals) {
  if (!actuals || typeof actuals !== "object" || Array.isArray(actuals)) return {};
  const out = {};
  for (const [k, v] of Object.entries(actuals)) {
    if (v === "" || v === null || v === undefined) continue;
    const num = Number(v);
    if (Number.isFinite(num)) {
      out[k] = num;
    }
  }
  return out;
}

export function sanitizeItemsMap(items) {
  if (!items || typeof items !== "object" || Array.isArray(items)) return {};
  const out = {};
  for (const [ruleId, list] of Object.entries(items)) {
    if (!Array.isArray(list)) continue;
    out[ruleId] = list.filter((it) => it && typeof it === "object" && !Array.isArray(it));
  }
  return out;
}

/**
 * Validate and normalize a single month record. Returns null if invalid.
 */
export function sanitizeMonthEntry(entry) {
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) return null;
  const salary = Number(entry.salary);
  if (!Number.isFinite(salary) || salary < 0) return null;

  return {
    ...entry,
    salary,
    actuals: sanitizeActuals(entry.actuals),
    items: sanitizeItemsMap(entry.items),
  };
}

/**
 * Validate and normalize a full `months` dictionary keyed by YYYY-MM.
 */
export function sanitizeMonthsMap(months) {
  if (!months || typeof months !== "object" || Array.isArray(months)) return {};
  const validated = {};
  for (const [key, entry] of Object.entries(months)) {
    if (!isValidMonthKey(key)) continue;
    const clean = sanitizeMonthEntry(entry);
    if (clean) validated[key] = clean;
  }
  return validated;
}
