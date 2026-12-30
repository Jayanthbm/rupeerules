import { formatMonthLabel, getCurrentMonthKey } from "../utils/storage";

function formatSyncAge(ts) {
  if (!ts) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 10) return "Just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(ts).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export default function MonthPicker({
  activeMonth,
  onSwitchMonth,
  onCopyPrevious,
  months,
  isLocked,
  onToggleLock,
  onOpenAutofill,
  onRefreshAutofill,
  isRefreshingAutofill = false,
  lastAutofillSyncedAt = null,
}) {
  const [yearStr, monthStr] = activeMonth.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);

  const prevMonthDate = new Date(year, month - 2, 1);
  const prevMonthKey = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, "0")}`;

  const nextMonthDate = new Date(year, month, 1);
  const nextMonthKey = `${nextMonthDate.getFullYear()}-${String(nextMonthDate.getMonth() + 1).padStart(2, "0")}`;

  // Capped at current calendar month + 1 month
  const currentKey = getCurrentMonthKey();
  const [cYearStr, cMonthStr] = currentKey.split("-");
  const maxFutureDate = new Date(Number(cYearStr), Number(cMonthStr), 1);
  const maxFutureKey = `${maxFutureDate.getFullYear()}-${String(maxFutureDate.getMonth() + 1).padStart(2, "0")}`;
  const isNextDisabled = nextMonthKey > maxFutureKey;

  const hasPreviousMonthData = Boolean(months?.[prevMonthKey]?.salary > 0 || Object.keys(months?.[prevMonthKey]?.actuals || {}).length > 0);
  const isCurrentMonthEmpty = !months?.[activeMonth]?.salary && Object.keys(months?.[activeMonth]?.actuals || {}).length === 0;

  const activeSalary = Number(months?.[activeMonth]?.salary) || 0;
  const isSalaryEmpty = activeSalary === 0;

  return (
    <div className="mrc-month-picker">
      <div className="mrc-month-nav">
        <button
          type="button"
          className="mrc-month-btn"
          onClick={() => onSwitchMonth(prevMonthKey)}
          title={`Go to ${formatMonthLabel(prevMonthKey)}`}
          aria-label="Previous month"
        >
          ‹
        </button>

        <div className="mrc-month-display">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
          <span className="mrc-month-name">{formatMonthLabel(activeMonth)}</span>
        </div>

        <button
          type="button"
          className="mrc-month-btn"
          onClick={() => onSwitchMonth(nextMonthKey)}
          disabled={isNextDisabled}
          title={isNextDisabled ? "Cannot navigate beyond next month" : `Go to ${formatMonthLabel(nextMonthKey)}`}
          aria-label="Next month"
          style={isNextDisabled ? { opacity: 0.3, cursor: "not-allowed" } : {}}
        >
          ›
        </button>
      </div>

      <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end" }}>
        {/* Single Transactions DB Auto-fill & Sync Control (before Editable/Locked) */}
        {!isLocked && typeof onOpenAutofill === "function" && (
          <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
            <button
              type="button"
              className="mrc-breakdown-toggle-btn"
              onClick={onOpenAutofill}
              title="Auto-fill Essential & Guilt-Free items from Supabase transactions"
            >
              ⚡ Auto-fill
            </button>
            {typeof onRefreshAutofill === "function" && (
              <button
                type="button"
                className={`mrc-gold-refresh-btn${isRefreshingAutofill ? " mrc-gold-refresh-btn-loading" : ""}`}
                onClick={() => onRefreshAutofill()}
                disabled={isRefreshingAutofill}
                title="Refresh Essential & Guilt-Free from Transactions DB"
                aria-label="Refresh from Transactions DB"
                style={{ width: "26px", height: "26px" }}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  width="13"
                  height="13"
                >
                  <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                  <polyline points="21 3 21 9 15 9" />
                </svg>
              </button>
            )}
            {lastAutofillSyncedAt && (
              <span
                style={{ fontSize: "11px", color: "var(--mrc-text-muted)", whiteSpace: "nowrap" }}
                title={`Last synced from Transactions DB at ${new Date(lastAutofillSyncedAt).toLocaleString("en-IN")}`}
              >
                {formatSyncAge(lastAutofillSyncedAt)}
              </span>
            )}
          </div>
        )}

        {/* Lock / Unlock Toggle Button */}
        <button
          type="button"
          className={`mrc-lock-btn ${isLocked ? "mrc-lock-btn-locked" : "mrc-lock-btn-unlocked"}`}
          onClick={onToggleLock}
          title={
            isSalaryEmpty
              ? "Salary is empty — month remains editable"
              : isLocked
              ? "Click to Unlock and edit this month"
              : "Click to Lock this month (Read-Only)"
          }
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            padding: "5px 10px",
            fontSize: "0.8rem",
            fontWeight: "600",
            borderRadius: "6px",
            border: "1px solid var(--mrc-border)",
            background: isLocked ? "rgba(220, 38, 38, 0.1)" : "rgba(34, 197, 94, 0.1)",
            color: isLocked ? "#dc2626" : "#16a34a",
            cursor: "pointer",
            transition: "all 0.2s ease",
          }}
        >
          <span>{isLocked ? "🔒 Locked" : "🔓 Editable"}</span>
        </button>

        {hasPreviousMonthData && isCurrentMonthEmpty && !isLocked && (
          <button
            type="button"
            className="mrc-copy-prev-btn"
            onClick={() => onCopyPrevious(prevMonthKey)}
            title={`Copy allocations from ${formatMonthLabel(prevMonthKey)}`}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="13" height="13">
              <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </svg>
            Copy from {formatMonthLabel(prevMonthKey)}
          </button>
        )}
      </div>
    </div>
  );
}

