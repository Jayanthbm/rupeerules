import { useState, useEffect, useRef, lazy, Suspense } from "react";
import { useDarkMode } from "./hooks/useDarkMode";
import { useMoneyRules } from "./hooks/useMoneyRules";
import { performFullSync, pushLocalToCloud } from "./utils/sync/syncEngine";
import { isBackupOverdue } from "./utils/storage";
import Header from "./components/Header";
import MonthPicker from "./components/MonthPicker";
import SalaryInput from "./components/SalaryInput";
import EmptyState from "./components/EmptyState";
import RulesTabSection from "./components/RulesTabSection";
import BackupModal from "./components/BackupModal";

const CanIBuySection = lazy(() => import("./components/CanIBuySection"));
const GoalsSection = lazy(() => import("./components/GoalsSection"));
const ReportsPage = lazy(() => import("./components/ReportsPage"));
const SyncPage = lazy(() => import("./components/SyncPage"));

const TAB_FOCUS_SYNC_COOLDOWN_MS = 60 * 1000;

export default function MoneyRulesCalculator() {
  const [darkMode, setDarkMode] = useDarkMode();
  const [currentView, setCurrentView] = useState("calculator"); // 'calculator' | 'canibuy' | 'reports' | 'goals' | 'sync'
  const [showBackup, setShowBackup] = useState(false);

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

  return (
    <div className="mrc-shell" data-theme={darkMode ? "dark" : "light"}>
      <Header
        darkMode={darkMode}
        currentView={currentView}
        syncStatus={syncStatus}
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
          />

          <SalaryInput
            monthlySalary={monthlySalary}
            salaryTransition={salaryTransition}
            onSalaryChange={handleSalaryChange}
            onSalaryCommit={handleSalaryCommit}
            rulesWithAmounts={rulesWithAmounts}
            isLocked={isLocked}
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


