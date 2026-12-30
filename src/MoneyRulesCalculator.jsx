import { useState, useEffect, useRef, lazy, Suspense } from "react";
import { useDarkMode } from "./hooks/useDarkMode";
import { useMoneyRules } from "./hooks/useMoneyRules";
import { performFullSync, pushLocalToCloud } from "./utils/sync/syncEngine";
import { fetchMonthExpenseSummary } from "./utils/sync/transactionsApi";
import {
  buildAutofillItems,
  loadCategoryMapping,
  loadSelectedIncomeCategories,
  computeIncomeTotal,
} from "./utils/transactionMapping";
import { isBackupOverdue } from "./utils/storage";
import Header from "./components/Header";
import MonthPicker from "./components/MonthPicker";
import SalaryInput from "./components/SalaryInput";
import EmptyState from "./components/EmptyState";
import RulesTabSection from "./components/RulesTabSection";
import BackupModal from "./components/BackupModal";
import TransactionAutofillModal from "./components/TransactionAutofillModal";

const CanIBuySection = lazy(() => import("./components/CanIBuySection"));
const GoalsSection = lazy(() => import("./components/GoalsSection"));
const ReportsPage = lazy(() => import("./components/ReportsPage"));
const SyncPage = lazy(() => import("./components/SyncPage"));

const TAB_FOCUS_SYNC_COOLDOWN_MS = 60 * 1000;

export default function MoneyRulesCalculator() {
  const [darkMode, setDarkMode] = useDarkMode();
  const [currentView, setCurrentView] = useState("calculator"); // 'calculator' | 'canibuy' | 'reports' | 'goals' | 'sync'
  const [showBackup, setShowBackup] = useState(false);
  const [showAutofill, setShowAutofill] = useState(false);
  const [isRefreshingAutofill, setIsRefreshingAutofill] = useState(false);
  const [selectedIncomeCats, setSelectedIncomeCats] = useState(() => loadSelectedIncomeCategories());
  const isSalaryReadOnly = selectedIncomeCats.length > 0;
  const [lastAutofillSyncedAt, setLastAutofillSyncedAt] = useState(() => {
    try {
      const val = Number(localStorage.getItem("rupeerules_tx_last_synced_at"));
      return Number.isFinite(val) && val > 0 ? val : null;
    } catch {
      return null;
    }
  });

  const recordAutofillSyncedAt = () => {
    const now = Date.now();
    setLastAutofillSyncedAt(now);
    try {
      localStorage.setItem("rupeerules_tx_last_synced_at", String(now));
    } catch {
      // Ignore storage quota errors
    }
  };

  const {
    store,
    activeMonth,
    monthlySalary,
    salaryTransition,
    activeTab,
    setActiveTab,
    switchMonth,
    copyFromMonth,
    reloadFromStore,
    handleSalaryChange,
    handleSalaryCommit,
    updateActual,
    updateBreakdownItem,
    addBreakdownItem,
    removeBreakdownItem,
    restoreBreakdownItem,
    applyAutofillItems,
    sortBreakdownItems,
    handleClearAll,
    rulesWithAmounts,
    ruleMap,
    breakdownItems,
    actuals,
    salary,
    isLocked,
    toggleMonthLock,
  } = useMoneyRules();

  const [syncStatus, setSyncStatus] = useState("syncing"); // 'synced' | 'syncing' | 'offline'
  const [syncError, setSyncError] = useState(null);
  const justPulledRef = useRef(false);
  const pendingPushMonthRef = useRef(null);

  // Helper: pull from cloud and guard the resulting reload so we never re-push what we just pulled
  const runCloudPullRef = useRef(null);
  useEffect(() => {
    let lastCheck = Date.now();
    let cancelled = false;

    const runPull = () => {
      setSyncStatus("syncing");
      performFullSync((nextStore) => {
        justPulledRef.current = true;
        reloadFromStore(nextStore);
      }).then((res) => {
        if (!cancelled) {
          setSyncStatus(res.success ? "synced" : "offline");
          setSyncError(res.success ? null : (res.error || "Sync failed"));
        }
      });
    };

    runCloudPullRef.current = runPull;
    runPull();

    const flushPendingOnHide = () => {
      const monthToFlush = pendingPushMonthRef.current;
      if (monthToFlush) {
        pendingPushMonthRef.current = null;
        pushLocalToCloud(monthToFlush);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushPendingOnHide();
      } else if (document.visibilityState === "visible" && Date.now() - lastCheck > TAB_FOCUS_SYNC_COOLDOWN_MS) {
        lastCheck = Date.now();
        runPull();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", flushPendingOnHide);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", flushPendingOnHide);
    };
  }, [reloadFromStore]);

  // 2. Silent background push (Local -> Cloud) on store edit (debounced 2s)
  // Skips pull-triggered reloads and flushes pending edits immediately when switching months.
  const isFirstRender = useRef(true);
  const lastPushedMonthRef = useRef(activeMonth);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      lastPushedMonthRef.current = activeMonth;
      return;
    }
    if (justPulledRef.current) {
      justPulledRef.current = false;
      lastPushedMonthRef.current = activeMonth;
      return;
    }
    const handlePushResult = (res) => {
      if (res.conflict && typeof runCloudPullRef.current === "function") {
        runCloudPullRef.current();
      } else {
        setSyncStatus(res.success ? "synced" : "offline");
        setSyncError(res.success ? null : (res.error || "Sync failed"));
      }
    };
    if (lastPushedMonthRef.current !== activeMonth) {
      const monthToFlush = pendingPushMonthRef.current;
      pendingPushMonthRef.current = null;
      lastPushedMonthRef.current = activeMonth;
      if (monthToFlush) {
        pushLocalToCloud(monthToFlush).then(handlePushResult);
      }
      return;
    }
    pendingPushMonthRef.current = activeMonth;
    setSyncStatus("syncing");
    const monthForPush = activeMonth;
    const timer = setTimeout(async () => {
      pendingPushMonthRef.current = null;
      const res = await pushLocalToCloud(monthForPush);
      handlePushResult(res);
    }, 2000);

    return () => clearTimeout(timer);
  }, [store, activeMonth, breakdownItems, actuals, salary]);

  const [deletedToast, setDeletedToast] = useState(null); // { ruleId, item, index }
  const undoTimerRef = useRef(null);

  const handleRemoveWithUndo = (ruleId, itemId) => {
    const list = breakdownItems?.[ruleId] || [];
    const index = list.findIndex((it) => it.id === itemId);
    const removed = index >= 0 ? list[index] : null;
    removeBreakdownItem(ruleId, itemId);
    if (!removed) return;

    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setDeletedToast({ ruleId, item: removed, index });
    undoTimerRef.current = setTimeout(() => {
      setDeletedToast(null);
    }, 5000);
  };

  const handleUndoDelete = () => {
    if (!deletedToast) return;
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    restoreBreakdownItem(deletedToast.ruleId, deletedToast.item, deletedToast.index);
    setDeletedToast(null);
  };

  useEffect(() => () => {
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
  }, []);

  const handleManualSyncNow = () => {
    if (typeof runCloudPullRef.current === "function") {
      runCloudPullRef.current();
    }
  };

  const autoRefreshedTxMonthRef = useRef(null);

  const handleRefreshAutofill = async (monthOverride) => {
    const targetMonth = typeof monthOverride === "string" ? monthOverride : activeMonth;
    if (isRefreshingAutofill) return;
    setIsRefreshingAutofill(true);
    try {
      const res = await fetchMonthExpenseSummary(targetMonth);
      if (res.success) {
        const { rule1, rule2 } = buildAutofillItems(res.summaries, loadCategoryMapping());
        const incomeCats = loadSelectedIncomeCategories();
        const incomeTotal = computeIncomeTotal(res.incomeSummaries || [], incomeCats);
        const opts = { replaceAll: false };
        if (incomeCats.length > 0 && incomeTotal > 0) opts.salary = incomeTotal;
        applyAutofillItems(rule1, rule2, opts);
        recordAutofillSyncedAt();
      }
    } finally {
      setIsRefreshingAutofill(false);
    }
  };

  // 3. Auto-refresh Transactions DB autofill once on page load / month open (when unlocked & enabled)
  useEffect(() => {
    if (isLocked || autoRefreshedTxMonthRef.current === activeMonth) return;
    const hasAutofill = [...(breakdownItems?.[1] || []), ...(breakdownItems?.[2] || [])].some(
      (it) => it && (it.source === "tx_autofill" || (typeof it.id === "string" && it.id.startsWith("tx_cat_")))
    );
    if (!hasAutofill) return;

    autoRefreshedTxMonthRef.current = activeMonth;
    let cancelled = false;
    fetchMonthExpenseSummary(activeMonth).then((res) => {
      if (cancelled || !res.success) return;
      const { rule1, rule2 } = buildAutofillItems(res.summaries, loadCategoryMapping());
      const incomeCats = loadSelectedIncomeCategories();
      const incomeTotal = computeIncomeTotal(res.incomeSummaries || [], incomeCats);
      const opts = { replaceAll: false };
      if (incomeCats.length > 0 && incomeTotal > 0) opts.salary = incomeTotal;
      applyAutofillItems(rule1, rule2, opts);
      recordAutofillSyncedAt();
    });

    return () => {
      cancelled = true;
    };
  }, [activeMonth, isLocked, breakdownItems, applyAutofillItems]);

  return (
    <div className="mrc-shell" data-theme={darkMode ? "dark" : "light"}>
      <Header
        darkMode={darkMode}
        currentView={currentView}
        syncStatus={syncStatus}
        syncError={syncError}
        onToggleDarkMode={() => setDarkMode((prev) => !prev)}
        onOpenCalculator={() => setCurrentView("calculator")}
        onOpenReports={() => setCurrentView("reports")}
        onOpenGoals={() => setCurrentView("goals")}
        onOpenCanIBuy={() => setCurrentView("canibuy")}
        onOpenSync={() => setCurrentView("sync")}
        onSyncNow={handleManualSyncNow}
        onOpenBackup={() => setShowBackup(true)}
        backupOverdue={isBackupOverdue(Object.keys(store?.months || {}).length > 0)}
      />

      {currentView === "reports" ? (
        <Suspense fallback={null}>
          <ReportsPage
            store={store}
            onBackToCalculator={() => setCurrentView("calculator")}
          />
        </Suspense>
      ) : currentView === "canibuy" ? (
        <Suspense fallback={null}>
          <CanIBuySection
            salary={salary}
            salaryTransition={salaryTransition}
            actuals={actuals}
            emergencyFundTarget={ruleMap?.[7]?.recommended || 0}
          />
        </Suspense>
      ) : currentView === "goals" ? (
        <Suspense fallback={null}>
          <GoalsSection
            salary={salaryTransition}
            actuals={actuals}
            breakdownItems={breakdownItems}
            storeMonths={store?.months || {}}
            onNavigateToCalculator={() => setCurrentView("calculator")}
          />
        </Suspense>
      ) : currentView === "sync" ? (
        <Suspense fallback={null}>
          <SyncPage onReloadStore={reloadFromStore} />
        </Suspense>
      ) : (
        <>
          <MonthPicker
            activeMonth={activeMonth}
            onSwitchMonth={switchMonth}
            onCopyPrevious={copyFromMonth}
            months={store.months}
            isLocked={isLocked}
            onToggleLock={toggleMonthLock}
            onOpenAutofill={() => setShowAutofill(true)}
            onRefreshAutofill={handleRefreshAutofill}
            isRefreshingAutofill={isRefreshingAutofill}
            lastAutofillSyncedAt={lastAutofillSyncedAt}
          />

          <SalaryInput
            monthlySalary={monthlySalary}
            salaryTransition={salaryTransition}
            onSalaryChange={handleSalaryChange}
            onSalaryCommit={handleSalaryCommit}
            rulesWithAmounts={rulesWithAmounts}
            isLocked={isLocked}
            isSalaryReadOnly={isSalaryReadOnly}
          />

          {salaryTransition === 0 ? (
            <EmptyState />
          ) : (
            <RulesTabSection
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              salary={salaryTransition}
              ruleMap={ruleMap}
              breakdownItems={breakdownItems}
              onActualChange={updateActual}
              onUpdateBreakdownItem={updateBreakdownItem}
              onAddBreakdownItem={addBreakdownItem}
              onRemoveBreakdownItem={handleRemoveWithUndo}
              onSortBreakdownItems={sortBreakdownItems}
              onClearAll={handleClearAll}
              isLocked={isLocked}
              activeMonth={activeMonth}
            />
          )}
        </>
      )}

      <BackupModal
        isOpen={showBackup}
        onClose={() => setShowBackup(false)}
        onDataImported={reloadFromStore}
      />

      <TransactionAutofillModal
        isOpen={showAutofill}
        onClose={() => setShowAutofill(false)}
        activeMonth={activeMonth}
        onIncomeSelectionChange={setSelectedIncomeCats}
        onApplyAutofill={(r1, r2, opts) => {
          applyAutofillItems(r1, r2, opts);
          recordAutofillSyncedAt();
        }}
      />

      {deletedToast && (
        <div className="mrc-undo-toast" role="status" aria-live="polite">
          <span>
            Removed <strong>{deletedToast.item.name || "item"}</strong>
          </span>
          <button type="button" className="mrc-undo-toast-btn" onClick={handleUndoDelete}>
            Undo
          </button>
          <button
            type="button"
            className="mrc-undo-toast-close"
            aria-label="Dismiss"
            onClick={() => setDeletedToast(null)}
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}


