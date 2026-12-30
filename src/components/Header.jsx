import { useState, useRef, useEffect } from "react";
import { getSyncState } from "../utils/sync/storePersistence";

function formatRelativeTime(ts) {
  if (!ts) return "Never";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 10) return "Just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  return `${diffHr}h ago`;
}

export default function Header({
  darkMode,
  currentView,
  syncStatus = "synced", // 'synced' | 'syncing' | 'offline'
  syncError = null,
  onToggleDarkMode,
  onOpenCalculator,
  onOpenReports,
  onOpenGoals,
  onOpenCanIBuy,
  onOpenSync,
  onSyncNow,
  onOpenBackup,
  backupOverdue = false,
}) {
  const [showSyncPopover, setShowSyncPopover] = useState(false);
  const [syncMeta, setSyncMeta] = useState(() => getSyncState());
  const popoverRef = useRef(null);

  useEffect(() => {
    if (!showSyncPopover) return;
    const handleClickOutside = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        setShowSyncPopover(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showSyncPopover]);

  const handleToggleSyncPopover = () => {
    setSyncMeta(getSyncState());
    setShowSyncPopover((prev) => !prev);
  };
  const isCalculator = currentView === "calculator";
  const isReports = currentView === "reports";
  const isGoals = currentView === "goals";
  const isCanIBuy = currentView === "canibuy";
  const isSync = currentView === "sync";

  const dirtyKeys = getSyncState().dirtyKeys || [];
  const hasUnsynced = dirtyKeys.length > 0;

  const getSyncBadge = () => {
    if (syncStatus === "syncing") return { color: "#eab308", label: "Syncing..." };
    if (syncStatus === "offline") return { color: "#dc2626", label: "Offline" };
    if (hasUnsynced) return { color: "#eab308", label: "Unsynced changes" };
    return { color: "#22c55e", label: "Synced" };
  };

  const badge = getSyncBadge();

  return (
    <header className="mrc-header">
      <div className="mrc-brand">
        <div className="mrc-logo">
          <span className="mrc-logo-mark">₹</span>
          <span className="mrc-logo-text">RupeeRules</span>
        </div>
        <p className="mrc-tagline">smart money rules for your take-home pay</p>
      </div>
      <div className="mrc-header-actions">
        {/* 1. Calculator */}
        <button
          type="button"
          className={`mrc-header-icon-btn ${isCalculator ? "mrc-header-btn-active" : ""}`}
          onClick={onOpenCalculator}
          title="Money Rules Calculator"
          aria-label="Calculator"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="17" height="17">
            <rect x="4" y="2" width="16" height="20" rx="2" />
            <line x1="8" y1="6" x2="16" y2="6" />
            <line x1="8" y1="10" x2="16" y2="10" />
            <line x1="8" y1="14" x2="16" y2="14" />
            <line x1="8" y1="18" x2="16" y2="18" />
          </svg>
          <span className="mrc-btn-text-desktop">Calculator</span>
        </button>

        {/* 2. Reports */}
        <button
          type="button"
          className={`mrc-header-icon-btn ${isReports ? "mrc-header-btn-active" : ""}`}
          onClick={onOpenReports}
          title="Monthly Reports & Trends"
          aria-label="Reports"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="17" height="17">
            <line x1="18" y1="20" x2="18" y2="10" />
            <line x1="12" y1="20" x2="12" y2="4" />
            <line x1="6" y1="20" x2="6" y2="14" />
          </svg>
          <span className="mrc-btn-text-desktop">Reports</span>
        </button>

        {/* 3. Goals */}
        <button
          type="button"
          className={`mrc-header-icon-btn ${isGoals ? "mrc-header-btn-active" : ""}`}
          onClick={onOpenGoals}
          title="Financial Goals"
          aria-label="Goals"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="17" height="17">
            <circle cx="12" cy="12" r="10" />
            <circle cx="12" cy="12" r="6" />
            <circle cx="12" cy="12" r="2" />
          </svg>
          <span className="mrc-btn-text-desktop">Goals</span>
        </button>

        {/* 4. Can I Buy */}
        <button
          type="button"
          className={`mrc-header-icon-btn ${isCanIBuy ? "mrc-header-btn-active" : ""}`}
          onClick={onOpenCanIBuy}
          title="Can I buy this? — purchase advisor"
          aria-label="Can I buy"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="17" height="17">
            <circle cx="9" cy="21" r="1" />
            <circle cx="20" cy="21" r="1" />
            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
          </svg>
          <span className="mrc-btn-text-desktop">Can I buy?</span>
        </button>

        {/* 5. Cloud Sync */}
        <div className="mrc-sync-popover-anchor" ref={popoverRef}>
          <button
            type="button"
            className={`mrc-header-icon-btn ${isSync ? "mrc-header-btn-active" : ""}`}
            onClick={handleToggleSyncPopover}
            title={`Cloud Sync (${badge.label})`}
            aria-label="Cloud Sync"
            aria-expanded={showSyncPopover}
            style={{ position: "relative" }}
          >
            <div style={{ position: "relative", display: "inline-flex" }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="17" height="17">
                <path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z" />
              </svg>
              <span
                style={{
                  position: "absolute",
                  top: "-2px",
                  right: "-3px",
                  width: "7px",
                  height: "7px",
                  borderRadius: "50%",
                  backgroundColor: badge.color,
                  boxShadow: `0 0 4px ${badge.color}`,
                }}
              />
            </div>
            <span className="mrc-btn-text-desktop">Sync</span>
          </button>

          {showSyncPopover && (
            <div className="mrc-sync-popover" role="dialog" aria-label="Sync status">
              <div className="mrc-sync-popover-row">
                <span className="mrc-sync-popover-status">
                  <span className="mrc-sync-popover-dot" style={{ backgroundColor: badge.color }} />
                  {badge.label}
                </span>
                <span className="mrc-sync-popover-time">{formatRelativeTime(syncMeta.lastSyncedAt)}</span>
              </div>
              <div className="mrc-sync-popover-meta">
                {syncError ? (
                  <span style={{ color: "#dc2626" }}>{syncError}</span>
                ) : (syncMeta.dirtyKeys || []).length > 0 ? (
                  `${syncMeta.dirtyKeys.length} unsynced: ${syncMeta.dirtyKeys.join(", ")}`
                ) : (
                  "All local edits synced"
                )}
              </div>
              <div className="mrc-sync-popover-actions">
                {typeof onSyncNow === "function" && (
                  <button
                    type="button"
                    className="mrc-sync-popover-btn mrc-sync-popover-btn-primary"
                    disabled={syncStatus === "syncing"}
                    onClick={() => {
                      onSyncNow();
                      setShowSyncPopover(false);
                    }}
                  >
                    {syncStatus === "syncing" ? "Syncing…" : "Sync now"}
                  </button>
                )}
                <button
                  type="button"
                  className="mrc-sync-popover-btn"
                  onClick={() => {
                    setShowSyncPopover(false);
                    onOpenSync();
                  }}
                >
                  Settings
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 6. Backup */}
        <button
          type="button"
          className="mrc-header-icon-btn"
          onClick={onOpenBackup}
          title={backupOverdue ? "Backup overdue (>30 days since last export)" : "Backup and restore data"}
          aria-label="Backup"
          style={{ position: "relative" }}
        >
          <div style={{ position: "relative", display: "inline-flex" }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="17" height="17">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            {backupOverdue && (
              <span
                style={{
                  position: "absolute",
                  top: "-2px",
                  right: "-3px",
                  width: "7px",
                  height: "7px",
                  borderRadius: "50%",
                  backgroundColor: "#d97706",
                  boxShadow: "0 0 4px #d97706",
                }}
              />
            )}
          </div>
          <span className="mrc-btn-text-desktop">Backup</span>
        </button>

        {/* 6. Theme Switcher */}
        <button
          type="button"
          className="mrc-dark-toggle"
          onClick={onToggleDarkMode}
          aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
          title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
        >
          {darkMode ? (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
              <circle cx="12" cy="5" r="5" />
              <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          )}
        </button>
      </div>
    </header>
  );
}

