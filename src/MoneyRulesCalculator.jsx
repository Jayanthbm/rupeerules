import { useState, useEffect, useRef, lazy, Suspense } from "react";
import { useDarkMode } from "./hooks/useDarkMode";
import { useMoneyRules } from "./hooks/useMoneyRules";
import { performFullSync, pushLocalToCloud } from "./utils/sync/syncEngine";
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

  // 1. Always pull from cloud on App Load / refresh (and on tab return after cooldown)
  useEffect(() => {
    let lastCheck = Date.now();
    let cancelled = false;

    const runPull = () => {
      setSyncStatus("syncing");
      performFullSync(reloadFromStore).then((res) => {
        if (!cancelled) {
          setSyncStatus(res.success ? "synced" : "offline");
        }
      });
    };

    runPull();

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible" && Date.now() - lastCheck > TAB_FOCUS_SYNC_COOLDOWN_MS) {
        lastCheck = Date.now();
        runPull();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [reloadFromStore]);

  // 2. Silent background push (Local -> Cloud) on store edit (debounced 2s)
  // Flushes any pending push immediately when switching months so previous-month edits aren't lost.
  const isFirstRender = useRef(true);
  const lastPushedMonthRef = useRef(activeMonth);
  const pendingPushMonthRef = useRef(null);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      lastPushedMonthRef.current = activeMonth;
      return;
    }
    if (lastPushedMonthRef.current !== activeMonth) {
      const monthToFlush = pendingPushMonthRef.current;
      pendingPushMonthRef.current = null;
      lastPushedMonthRef.current = activeMonth;
      if (monthToFlush) {
        pushLocalToCloud(monthToFlush).then((res) => {
          setSyncStatus(res.success ? "synced" : "offline");
        });
      }
      return;
    }
    pendingPushMonthRef.current = activeMonth;
    setSyncStatus("syncing");
    const monthForPush = activeMonth;
    const timer = setTimeout(async () => {
      pendingPushMonthRef.current = null;
      const res = await pushLocalToCloud(monthForPush);
      setSyncStatus(res.success ? "synced" : "offline");
    }, 2000);

    return () => clearTimeout(timer);
  }, [store, activeMonth, breakdownItems, actuals, salary]);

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
        onOpenBackup={() => setShowBackup(true)}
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
              onRemoveBreakdownItem={removeBreakdownItem}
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
    </div>
  );
}


