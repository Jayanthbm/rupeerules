import { getSupabaseClient } from "./supabaseClient";
import { getSyncState, saveSyncState, clearDirtyKeys, getSyncedSnapshot, saveSyncedSnapshot } from "./storePersistence";
import { loadAllData, saveAllData, cleanBreakdownItems, cleanActuals, STORAGE_KEY, isMonthDefaultLocked } from "../storage";
import { loadGoalsData, saveGoalsData, clearGoalsData } from "../goals";
import { isValidMonthKey, sanitizeActuals, sanitizeItemsMap } from "../validateStore";

/**
 * Pure LWW (Last-Write-Wins) union merge between local months and remote month rows.
 * When `dirtyKeys` is provided (Array/Set), only locally dirty months can overwrite remote;
 * clean local months always accept the remote row (prevents stale tabs / clock skew overwrites).
 */
export function mergeMonths(localMonths = {}, remoteRows = [], dirtyKeys = null) {
  const mergedMonths = { ...localMonths };
  const dirtyKeysToPush = [];
  const dirtySet = dirtyKeys ? new Set(dirtyKeys) : null;

  // Map remote rows by month_key
  const remoteMap = {};
  remoteRows.forEach((row) => {
    remoteMap[row.month_key] = row;
  });

  // 1. Process remote rows against local
  remoteRows.forEach((remote) => {
    const key = remote?.month_key;
    if (!isValidMonthKey(key)) return;
    const local = localMonths[key];
    const remoteSalary = Number(remote.salary);
    if (!Number.isFinite(remoteSalary) || remoteSalary < 0) return;
    const remoteActuals = sanitizeActuals(remote.actuals);
    const remoteItems = sanitizeItemsMap(remote.items);
    const remoteTime = typeof remote.client_updated_at === "number"
      ? remote.client_updated_at
      : new Date(remote.updated_at).getTime() || 0;

    if (!local) {
      // Remote only -> insert to local
      mergedMonths[key] = {
        salary: remoteSalary,
        actuals: remoteActuals,
        items: remoteItems,
        isLocked: remote.is_locked !== null && remote.is_locked !== undefined ? Boolean(remote.is_locked) : undefined,
        updatedAt: remoteTime || Date.now(),
      };
    } else if (dirtySet && !dirtySet.has(key)) {
      // Local month is clean (no unsynced edits) -> always trust remote
      mergedMonths[key] = {
        salary: remoteSalary,
        actuals: remoteActuals,
        items: remoteItems,
        isLocked: remote.is_locked !== null && remote.is_locked !== undefined ? Boolean(remote.is_locked) : local.isLocked,
        updatedAt: remoteTime || local.updatedAt || Date.now(),
      };
    } else {
      // Both exist (and local is dirty or dirty tracking omitted) -> LWW timestamp compare
      const localTime = local.updatedAt || 0;

      if (remoteTime > localTime) {
        // Remote is newer -> overwrite local
        mergedMonths[key] = {
          salary: remoteSalary,
          actuals: remoteActuals,
          items: remoteItems,
          isLocked: remote.is_locked !== null && remote.is_locked !== undefined ? Boolean(remote.is_locked) : local.isLocked,
          updatedAt: remoteTime,
        };
      } else if (localTime > remoteTime) {
        // Local is newer -> keep local & mark dirty to push
        dirtyKeysToPush.push(key);
      }
    }
  });

  // 2. Process local-only months (not in cloud yet)
  Object.keys(localMonths).forEach((key) => {
    if (!remoteMap[key]) {
      dirtyKeysToPush.push(key);
    }
  });

  return { mergedMonths, dirtyKeysToPush };
}

/** Build snapshot map carrying server `updated_at` alongside merged month payloads. */
function buildSnapshotWithServerTimes(mergedMonths, remoteRows = []) {
  const serverTimes = {};
  (remoteRows || []).forEach((row) => {
    if (row?.month_key) serverTimes[row.month_key] = row.updated_at || null;
  });
  const snapshot = {};
  Object.entries(mergedMonths || {}).forEach(([key, data]) => {
    snapshot[key] = {
      ...data,
      server_updated_at: serverTimes[key] || null,
    };
  });
  return snapshot;
}

/**
 * Perform a full sync cycle: Pull -> Merge -> Apply Local -> Push Dirty
 */
export async function performFullSync(onReloadStore) {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: "Not configured" };

  const { data: userData } = await client.auth.getUser();
  if (!userData?.user) return { success: false, error: "Not logged in" };

  const userId = userData.user.id;

  try {
    // 1. Check if cloud DB was cleared elsewhere
    const { data: profile } = await client
      .from("rupee_rules_sync_profile")
      .select("cleared_at")
      .eq("user_id", userId)
      .maybeSingle();

    const syncState = getSyncState();
    if (profile?.cleared_at) {
      const remoteClearedTime = new Date(profile.cleared_at).getTime();
      const lastSeenCleared = syncState.clearedAt || 0;

      if (remoteClearedTime > lastSeenCleared) {
        // Cloud was cleared! Clear local state
        saveSyncState({ clearedAt: remoteClearedTime, lastSyncedAt: Date.now() });
        return { success: true, cleared: true };
      }
    }

    // 2. Pull remote month records & goals
    const [{ data: remoteRows, error: pullError }, { data: remoteGoals, error: goalsError }] = await Promise.all([
      client.from("rupee_rules_monthly_records").select("*").eq("user_id", userId),
      client.from("rupee_rules_goals").select("*").eq("user_id", userId).maybeSingle(),
    ]);

    if (pullError) throw pullError;
    if (goalsError) throw goalsError;

    // 3. Read & merge current local month store (dirty-only LWW protection)
    const localStore = loadAllData();
    const { mergedMonths, dirtyKeysToPush } = mergeMonths(localStore.months, remoteRows || [], syncState.dirtyKeys || []);

    const updatedStore = { ...localStore, months: mergedMonths };
    saveAllData(updatedStore);
    saveSyncedSnapshot(buildSnapshotWithServerTimes(mergedMonths, remoteRows));

    // Only reload React UI if user is not actively typing in an input field
    const activeEl = document.activeElement;
    const isTyping = activeEl && (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA");
    if (!isTyping && typeof onReloadStore === "function") {
      onReloadStore(updatedStore);
    }

    // 4. Merge & sync Goals row
    const localGoals = loadGoalsData();
    if (remoteGoals?.data) {
      const remoteTime = typeof remoteGoals.client_updated_at === "number"
        ? remoteGoals.client_updated_at
        : new Date(remoteGoals.updated_at).getTime() || 0;
      const localTime = localGoals.updatedAt || 0;

      if (remoteTime > localTime) {
        saveGoalsData({ ...remoteGoals.data, updatedAt: remoteTime });
      } else if (localTime > remoteTime) {
        // Push local goals to cloud
        await client.from("rupee_rules_goals").upsert({
          user_id: userId,
          data: localGoals,
          client_updated_at: localGoals.updatedAt || Date.now(),
        }, { onConflict: "user_id" });
      }
    } else if (localGoals) {
      // First push of goals to cloud
      await client.from("rupee_rules_goals").upsert({
        user_id: userId,
        data: localGoals,
        client_updated_at: localGoals.updatedAt || Date.now(),
      }, { onConflict: "user_id" });
    }
    clearDirtyKeys("goals");

    // 5. Push local dirty/newer months to cloud
    const state = getSyncState();
    const allDirtyKeys = Array.from(new Set([...state.dirtyKeys, ...dirtyKeysToPush]));

    for (const key of allDirtyKeys) {
      if (key === "goals") continue;
      const monthData = mergedMonths[key];
      if (!monthData) {
        clearDirtyKeys(key);
        continue;
      }

      const salaryVal = Number(monthData.salary) || 0;
      if (salaryVal <= 0) {
        clearDirtyKeys(key);
        continue;
      }

      const payload = {
        user_id: userId,
        month_key: key,
        salary: salaryVal,
        actuals: cleanActuals(monthData.actuals || {}),
        items: cleanBreakdownItems(monthData.items || {}, true),
        is_locked: isMonthDefaultLocked(key, monthData),
        client_updated_at: typeof monthData.updatedAt === "number" ? monthData.updatedAt : Date.now(),
      };

      const { error: upsertError } = await client
        .from("rupee_rules_monthly_records")
        .upsert(payload, { onConflict: "user_id,month_key", ignoreDuplicates: false })
        .select();

      if (upsertError) {
        throw upsertError;
      }
      clearDirtyKeys(key);
    }

    saveSyncState({ lastSyncedAt: Date.now() });
    return { success: true, count: Object.keys(mergedMonths).length };
  } catch (err) {
    console.error("Sync error:", err);
    return { success: false, error: err.message };
  }
}

/**
 * Force Re-sync: Clears local storage and pulls fresh copy from Supabase
 */
export async function forceReSyncFromCloud(onReloadStore) {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: "Not configured" };

  const { data: userData } = await client.auth.getUser();
  if (!userData?.user) return { success: false, error: "Not logged in" };

  const userId = userData.user.id;

  try {
    // 1. Pull remote records & goals directly
    const [{ data: remoteRows, error: pullError }, { data: remoteGoals, error: goalsError }] = await Promise.all([
      client.from("rupee_rules_monthly_records").select("*").eq("user_id", userId),
      client.from("rupee_rules_goals").select("*").eq("user_id", userId).maybeSingle(),
    ]);

    if (pullError) throw pullError;
    if (goalsError) throw goalsError;

    if (remoteGoals?.data) {
      saveGoalsData({ ...remoteGoals.data, updatedAt: new Date(remoteGoals.updated_at).getTime() || Date.now() });
    }

    // 2. Build local months map strictly from remote rows
    const freshMonths = {};
    (remoteRows || []).forEach((remote) => {
      freshMonths[remote.month_key] = {
        salary: Number(remote.salary) || 0,
        actuals: remote.actuals || {},
        items: remote.items || {},
        isLocked: remote.is_locked !== null && remote.is_locked !== undefined ? Boolean(remote.is_locked) : undefined,
        updatedAt: new Date(remote.updated_at).getTime() || Date.now(),
      };
    });

    const localStore = loadAllData();
    const updatedStore = { ...localStore, months: freshMonths };

    saveAllData(updatedStore);
    saveSyncedSnapshot(buildSnapshotWithServerTimes(freshMonths, remoteRows));
    saveSyncState({ dirtyKeys: [], lastSyncedAt: Date.now() });

    if (typeof onReloadStore === "function") {
      onReloadStore(updatedStore);
    }

    return { success: true, count: Object.keys(freshMonths).length };
  } catch (err) {
    console.error("Force re-sync error:", err);
    return { success: false, error: err.message };
  }
}

/**
 * Clear Database data + Local Storage
 */
export async function clearDatabaseAndLocal() {
  const client = getSupabaseClient();
  if (client) {
    const { data: userData } = await client.auth.getUser();
    if (userData?.user) {
      const userId = userData.user.id;
      const nowIso = new Date().toISOString();

      // 1. Delete rows in Supabase
      await client.from("rupee_rules_monthly_records").delete().eq("user_id", userId);
      await client.from("rupee_rules_goals").delete().eq("user_id", userId);

      // 2. Mark clear profile
      await client.from("rupee_rules_sync_profile").upsert({
        user_id: userId,
        cleared_at: nowIso,
      });
    }
  }

  // 3. Clear local storage
  localStorage.removeItem(STORAGE_KEY);
  clearGoalsData();
  saveSyncState({ dirtyKeys: [], clearedAt: Date.now() });
}

/**
 * Silent Push: Pushes specific edited month (or all if omitted) and goals to Supabase WITHOUT re-rendering local React state
 */
export async function pushLocalToCloud(targetMonthKey) {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: "Not configured" };

  const { data: sessionData } = await client.auth.getSession();
  if (!sessionData?.session?.user) return { success: false, error: "Not logged in" };

  const userId = sessionData.session.user.id;

  try {
    const localStore = loadAllData();
    const localGoals = loadGoalsData();
    const months = localStore.months || {};

    // Determine which keys to push: strictly targetMonthKey if provided, else all local months
    const keysToPush = targetMonthKey
      ? (months[targetMonthKey] ? [targetMonthKey] : [])
      : Object.keys(months);

    if (keysToPush.length > 0) {
      // 1a. Read last known synced snapshot from localStorage (0 network GET requests!)
      const syncedSnapshotMap = getSyncedSnapshot();

      const payloadsToPush = [];
      const updatedSnapshotMap = {};

      for (const key of keysToPush) {
        const monthData = months[key];
        const salaryVal = Number(monthData?.salary) || 0;

        // Skip syncing to cloud if salary is not entered (0 or missing)
        if (salaryVal <= 0) {
          clearDirtyKeys(key);
          continue;
        }

        const cleanedItems = cleanBreakdownItems(monthData.items || {}, true);
        const cleanedActuals = cleanActuals(monthData.actuals || {});

        const payload = {
          user_id: userId,
          month_key: key,
          salary: salaryVal,
          actuals: cleanedActuals,
          items: cleanedItems,
          is_locked: isMonthDefaultLocked(key, monthData),
          client_updated_at: typeof monthData.updatedAt === "number" ? monthData.updatedAt : Date.now(),
        };

        // Deep equality check against local synced snapshot: skip push if unchanged
        // Normalize is_locked / isLocked because pull snapshots use camelCase while push snapshots use snake_case
        const synced = syncedSnapshotMap[key];
        if (synced) {
          const syncedLockedRaw = synced.is_locked !== undefined ? synced.is_locked : synced.isLocked;
          const syncedLocked = typeof syncedLockedRaw === "boolean" ? syncedLockedRaw : isMonthDefaultLocked(key, synced);
          const isSalarySame = Number(synced.salary) === payload.salary;
          const isLockedSame = syncedLocked === payload.is_locked;
          const isActualsSame = JSON.stringify(synced.actuals || {}) === JSON.stringify(payload.actuals);
          const isItemsSame = JSON.stringify(synced.items || {}) === JSON.stringify(payload.items);

          if (isSalarySame && isLockedSame && isActualsSame && isItemsSame) {
            // Already matches cloud snapshot: clear stale dirty flag and skip network request
            clearDirtyKeys(key);
            continue;
          }
        }

        payloadsToPush.push(payload);
        updatedSnapshotMap[key] = payload;
      }

      if (payloadsToPush.length > 0) {
        // Pre-push guard: verify Supabase doesn't have a newer server timestamp for these months
        const targetKeys = payloadsToPush.map((p) => p.month_key);
        const { data: serverRows, error: checkErr } = await client
          .from("rupee_rules_monthly_records")
          .select("month_key, updated_at")
          .eq("user_id", userId)
          .in("month_key", targetKeys);

        if (!checkErr && Array.isArray(serverRows)) {
          const hasRemoteNewer = serverRows.some((row) => {
            const known = syncedSnapshotMap[row.month_key]?.server_updated_at;
            if (!known || !row.updated_at) return false;
            return new Date(row.updated_at).getTime() > new Date(known).getTime();
          });

          if (hasRemoteNewer) {
            return { success: false, conflict: true, error: "Remote has newer changes" };
          }
        }

        // Upsert modified rows in 1 single HTTP POST call
        const { data: upsertedRows, error: pushErr } = await client
          .from("rupee_rules_monthly_records")
          .upsert(payloadsToPush, { onConflict: "user_id,month_key", ignoreDuplicates: false })
          .select();

        if (pushErr) throw pushErr;

        // Attach fresh server_updated_at to local snapshot cache and clear dirty flags
        (upsertedRows || []).forEach((row) => {
          if (updatedSnapshotMap[row.month_key]) {
            updatedSnapshotMap[row.month_key].server_updated_at = row.updated_at || null;
          }
        });
        saveSyncedSnapshot(updatedSnapshotMap);
        // Only clear dirty flag if no newer local edit happened while this push was in flight
        const latestStore = loadAllData();
        const keysSafeToClear = targetKeys.filter((k) => {
          const sentTime = updatedSnapshotMap[k]?.client_updated_at || 0;
          const currentLocalTime = latestStore.months?.[k]?.updatedAt || 0;
          return currentLocalTime <= sentTime;
        });
        if (keysSafeToClear.length > 0) {
          clearDirtyKeys(keysSafeToClear);
        }
      }
    }

    // 2. Push local goals only during full sync (when targetMonthKey is not passed)
    if (!targetMonthKey && localGoals) {
      await client.from("rupee_rules_goals").upsert({
        user_id: userId,
        data: localGoals,
        client_updated_at: localGoals.updatedAt || Date.now(),
      }, { onConflict: "user_id" });
    }

    saveSyncState({ lastSyncedAt: Date.now() });
    return { success: true };
  } catch (err) {
    console.error("Silent push error:", err);
    return { success: false, error: err.message };
  }
}

