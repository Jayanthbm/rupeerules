import { loadGoalsData, saveGoalsData, clearGoalsData } from "./goals.js";
import { sanitizeMonthsMap } from "./validateStore.js";

export const STORAGE_KEY = "rupeerules_store_v2";
export const LEGACY_STORAGE_KEY = "mrc_state_v1";
export const LAST_EXPORT_KEY = "rupeerules_last_exported_at";
export const BACKUP_REMINDER_MS = 30 * 24 * 60 * 60 * 1000;

export function getLastExportedAt() {
  try {
    const val = Number(localStorage.getItem(LAST_EXPORT_KEY));
    return Number.isFinite(val) && val > 0 ? val : null;
  } catch {
    return null;
  }
}

export function isBackupOverdue(hasData = true, now = Date.now()) {
  if (!hasData) return false;
  const last = getLastExportedAt();
  if (!last) return true;
  return now - last > BACKUP_REMINDER_MS;
}

/** Format Date object to YYYY-MM string */
export function getCurrentMonthKey(d = new Date()) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

/** Format YYYY-MM to human-friendly string (e.g. Sep 2026) */
export function formatMonthLabel(monthKey) {
  if (!monthKey || !monthKey.includes("-")) return monthKey;
  const [year, month] = monthKey.split("-");
  const date = new Date(Number(year), Number(month) - 1, 1);
  return date.toLocaleString("en-IN", { month: "short", year: "numeric" });
}

/** Determine if a month is locked by default based on salary and month key */
export function isMonthDefaultLocked(monthKey, monthData) {
  const salary = Number(monthData?.salary) || 0;
  if (salary === 0) return false;

  if (typeof monthData?.isLocked === "boolean") {
    return monthData.isLocked;
  }

  const currentKey = getCurrentMonthKey();
  return monthKey < currentKey;
}


/** Clean up empty values in actuals map */
export function cleanActuals(actuals) {
  if (!actuals || typeof actuals !== "object") return {};
  const cleaned = {};
  for (const [id, val] of Object.entries(actuals)) {
    if (val !== 0 && val !== "" && val !== undefined && val !== null) {
      cleaned[id] = val;
    }
  }
  return cleaned;
}

/** Clean up empty breakdown rows (must have non-empty amount or name) */
export function cleanBreakdownItems(items, forSync = false) {
  if (!items || typeof items !== "object") return {};
  const cleaned = {};
  for (const [ruleId, list] of Object.entries(items)) {
    if (Array.isArray(list)) {
      cleaned[ruleId] = list.filter((it) => {
        if (!it) return false;
        if (forSync) {
          // Before syncing to cloud: item MUST have a valid non-empty amount string/number
          return it.amount !== "" && it.amount !== undefined && it.amount !== null && Number(it.amount) !== 0;
        }
        return it.name || it.amount || (it.id && it.id.startsWith("custom_"));
      });
    }
  }
  return cleaned;
}

/** Load store supporting multi-month with legacy v1 migration */
export function loadAllData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.months === "object") {
        return parsed;
      }
    }

    // Check legacy v1 data to migrate
    const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      if (legacy && (typeof legacy.salary === "number" || typeof legacy.actuals === "object")) {
        const currentMonth = getCurrentMonthKey();
        const migrated = {
          activeMonth: currentMonth,
          months: {
            [currentMonth]: {
              salary: legacy.salary || 0,
              actuals: legacy.actuals || {},
              items: legacy.items || {},
              updatedAt: legacy.updatedAt || Date.now(),
            },
          },
        };
        saveAllData(migrated);
        return migrated;
      }
    }
  } catch {
    // Ignore corrupt store
  }

  const defaultMonth = getCurrentMonthKey();
  return {
    activeMonth: defaultMonth,
    months: {},
  };
}

export function saveAllData(store) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

export function exportBackupJSON() {
  const data = loadAllData();
  const goals = loadGoalsData();

  // Filter out any months without salary entered
  const cleanedMonths = {};
  if (data.months && typeof data.months === "object") {
    for (const [key, monthData] of Object.entries(data.months)) {
      if (Number(monthData?.salary) > 0) {
        cleanedMonths[key] = monthData;
      }
    }
  }

  const payload = {
    appName: "RupeeRules",
    version: 3,
    exportedAt: new Date().toISOString(),
    data: {
      ...data,
      months: cleanedMonths,
    },
    goals,
  };
  try {
    localStorage.setItem(LAST_EXPORT_KEY, String(Date.now()));
  } catch {
    // Ignore storage quota errors
  }
  return JSON.stringify(payload, null, 2);
}

export function importBackupJSON(jsonString) {
  try {
    const parsed = JSON.parse(jsonString);
    if (!parsed) throw new Error("Invalid JSON format");

    let monthsData = null;
    let activeMonth = getCurrentMonthKey();

    if (parsed.data && parsed.data.months) {
      monthsData = parsed.data.months;
      activeMonth = parsed.data.activeMonth || activeMonth;
    } else if (parsed.months) {
      monthsData = parsed.months;
      activeMonth = parsed.activeMonth || activeMonth;
    } else if (typeof parsed.salary === "number") {
      // Single month snapshot
      monthsData = {
        [activeMonth]: {
          salary: parsed.salary,
          actuals: parsed.actuals || {},
          items: parsed.items || {},
          updatedAt: Date.now(),
        },
      };
    }

    if (!monthsData || typeof monthsData !== "object" || Array.isArray(monthsData)) {
      throw new Error("Missing valid financial records in backup");
    }

    const validatedMonths = sanitizeMonthsMap(monthsData);

    if (Object.keys(validatedMonths).length === 0) {
      throw new Error("No valid month records found in backup");
    }

    const newStore = {
      activeMonth,
      months: validatedMonths,
    };

    saveAllData(newStore);

    if (parsed.goals && typeof parsed.goals === "object" && !Array.isArray(parsed.goals)) {
      saveGoalsData(parsed.goals);
    } else {
      clearGoalsData();
    }

    return { success: true, count: Object.keys(validatedMonths).length };
  } catch (err) {
    return { success: false, error: err.message || "Failed to parse import file" };
  }
}

export function clearSavedState() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(LEGACY_STORAGE_KEY);
    localStorage.removeItem("mrc_darkmode");
    localStorage.removeItem("mrc_canibuy_state_v1");
    localStorage.removeItem("rupeerules_sync_state_v1");
    localStorage.removeItem("rupeerules_synced_snapshot_v1");
    clearGoalsData();
  } catch {
    // Ignore errors
  }
}

