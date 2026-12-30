import { useMemo, useState } from "react";
import NumberTicker from "./NumberTicker";
import GoldHoldingRow from "./GoldHoldingRow";
import EmergencyFundGroups from "./EmergencyFundGroups";
import { CURRENCY, formatMoney, badgeLabel } from "../utils/formatters";
import { getRuleFeedback } from "../utils/feedback";
import { projectFireMonths, formatFireYears } from "../utils/fireProjection";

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

export default function RuleCard({
  rule,
  item,
  onActualChange,
  ruleMap,
  breakdownList,
  onUpdateBreakdownItem,
  onAddBreakdownItem,
  onRemoveBreakdownItem,
  onSortBreakdownItems,
  onOpenAutofill,
  onRefreshAutofill,
  isRefreshingAutofill = false,
  lastAutofillSyncedAt = null,
  isLocked = false,
  activeMonth,
}) {
  const hasBreakdownOption = Boolean(rule.defaultItems);
  const [isBreakdownCollapsed, setIsBreakdownCollapsed] = useState(false);

  const hasActual = item.actualRaw !== "" && item.actualRaw !== undefined && item.actualRaw !== null;
  const feedback = hasActual ? getRuleFeedback(rule.id, item.status, item.actual, item.recommended) : null;

  const progressStyle = item.progress !== null
    ? {
        width: `${Math.min(item.progress, 100).toFixed(1)}%`,
        backgroundColor: item.status === "over" ? "#dc2626" : "#2563eb",
      }
    : {};

  const currentBreakdownList = breakdownList && breakdownList.length > 0
    ? breakdownList
    : (rule.defaultItems || []);

  const handleAmountBlur = () => {
    if (typeof onSortBreakdownItems === "function") {
      onSortBreakdownItems(rule.id);
    }
  };

  // Dynamic FIRE timeline: compound the current corpus and actual investing rate to the target.
  const fireProjection = useMemo(() => {
    if (rule.id !== 8 || item.recommended <= 0) return null;
    const investActual = ruleMap?.[5]?.actual || 0;
    const monthlyInvestment = investActual > 0 ? investActual : (ruleMap?.[5]?.recommended || 0);
    if (monthlyInvestment <= 0) return null;
    const months = projectFireMonths({
      target: item.recommended,
      corpus: item.actual,
      monthlyInvestment,
    });
    return { months, monthlyInvestment, usingActual: investActual > 0 };
  }, [rule.id, item.recommended, item.actual, ruleMap]);

  const fireTimelineText = useMemo(() => {
    if (!fireProjection) return null;
    if (fireProjection.months === 0) return "Target reached — financial independence achieved! 🎉";
    const label = formatFireYears(fireProjection.months);
    if (!label) return "Add a monthly investment (Rule 5) to see when you'd reach this target.";
    const source = fireProjection.usingActual ? "your actual investing rate" : "the recommended 15%";
    return `At ${formatMoney(fireProjection.monthlyInvestment)}/mo (${source}) and ~12% CAGR, you'd reach this target in ${label}.`;
  }, [fireProjection]);

  const efCoverage = useMemo(() => {
    if (rule.id !== 7 || item.actual <= 0) return null;
    const livingActual =
      (ruleMap?.[1]?.actual || 0) +
      (ruleMap?.[2]?.actual || 0) +
      (ruleMap?.[3]?.actual || 0);
    const monthlyBaseline = livingActual > 0 ? livingActual : (item.recommended > 0 ? item.recommended / 6 : 0);
    if (monthlyBaseline <= 0) return null;
    const months = item.actual / monthlyBaseline;
    return {
      months: months.toFixed(1),
      source: livingActual > 0 ? "living expenses" : "baseline budget",
    };
  }, [rule.id, item.actual, item.recommended, ruleMap]);

  return (
    <li className="mrc-rule" style={{ "--rule-color": rule.color, "--rule-bg": rule.bg }}>
      <div className="mrc-rule-head">
        <span className="mrc-rule-badge">
          {badgeLabel(rule.id)}
        </span>
        <div className="mrc-rule-title-block">
          <div className="mrc-rule-title-row">
            <h3 className="mrc-rule-title">{rule.title}</h3>
            {item.adaptiveBadge && (
              <span
                className="mrc-rule-adaptive-pill"
                style={{
                  backgroundColor: item.adaptiveBadge.bg,
                  color: item.adaptiveBadge.color,
                  borderColor: item.adaptiveBadge.color,
                }}
                title={item.adaptiveBadge.subtext}
              >
                {item.adaptiveBadge.icon} {item.adaptiveBadge.text}
              </span>
            )}
            {(rule.id === 1 || rule.id === 2) && !isLocked && typeof onOpenAutofill === "function" && (
              <>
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
                    onClick={onRefreshAutofill}
                    disabled={isRefreshingAutofill}
                    title="Refresh synced items from Transactions DB"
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
                    Synced {formatSyncAge(lastAutofillSyncedAt)}
                  </span>
                )}
              </>
            )}
          </div>
          <p className="mrc-rule-subtitle">
            {item.adaptiveBadge ? item.adaptiveBadge.subtext : rule.subtitle}
          </p>
        </div>
        <div className="mrc-rule-amount-block">
          <div className="mrc-rule-amount">
            <NumberTicker
              value={item.recommended}
              prefix={CURRENCY}
              duration={200}
            />
          </div>
        </div>
      </div>

      <div className="mrc-rule-note-wrap">
        {feedback ? (
          <p className={`mrc-rule-feedback mrc-feedback-${feedback.type}`}>
            <span className={`mrc-feedback-dot mrc-feedback-dot-${feedback.type}`} />
            {feedback.text}
          </p>
        ) : (
          <p className="mrc-rule-note">{rule.note}</p>
        )}
      </div>

      <div className="mrc-rule-track">
        <div className="mrc-progress">
          <div className="mrc-progress-bg" />
          <div className="mrc-progress-fill" style={progressStyle} />
        </div>

        {/* Itemized breakdown if enabled */}
        {hasBreakdownOption ? (
          <div className="mrc-breakdown-container">
            <div
              className="mrc-breakdown-subtotal-header"
              onClick={() => setIsBreakdownCollapsed((prev) => !prev)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  setIsBreakdownCollapsed((prev) => !prev);
                }
              }}
              title={isBreakdownCollapsed ? "Expand breakdown items" : "Collapse breakdown items"}
            >
              <div className="mrc-breakdown-header-left">
                <svg
                  className={`mrc-collapse-chevron ${isBreakdownCollapsed ? "mrc-chevron-collapsed" : ""}`}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  width="14"
                  height="14"
                >
                  <polyline points="6 9 12 15 18 9" />
                </svg>
                <span className="mrc-breakdown-header-label">
                  Itemized Subtotal ({currentBreakdownList.length} items):
                </span>
              </div>
              <div className="mrc-breakdown-header-val">
                <strong>{item.actual > 0 ? formatMoney(item.actual) : "₹0"}</strong>
                <span className="mrc-collapse-pill">
                  {isBreakdownCollapsed ? "Expand" : "Collapse"}
                </span>
              </div>
            </div>

            {!isBreakdownCollapsed && (
              <>
                {rule.id === 7 ? (
                  <EmergencyFundGroups
                    items={currentBreakdownList}
                    ruleId={rule.id}
                    isLocked={isLocked}
                    onUpdateBreakdownItem={onUpdateBreakdownItem}
                    onAddBreakdownItem={onAddBreakdownItem}
                    onRemoveBreakdownItem={onRemoveBreakdownItem}
                    onAmountBlur={handleAmountBlur}
                  />
                ) : (
                  <div className="mrc-breakdown-list">
                  {currentBreakdownList.map((subItem) => {
                    const isLinkedItem = subItem.isLinked || subItem.id === "w3_emergency";
                    const isAutofillItem =
                      subItem.source === "tx_autofill" ||
                      (typeof subItem.id === "string" && subItem.id.startsWith("tx_cat_"));
                    const isReadOnlyItem = isLinkedItem || isAutofillItem;
                    const isGoldHolding =
                      subItem.kind === "gold" ||
                      subItem.id === "w3_physical_gold" ||
                      subItem.id === "w3_digital_gold";
                    if (isGoldHolding) {
                      return (
                        <GoldHoldingRow
                          key={`${subItem.id}-gold-${activeMonth}`}
                          subItem={subItem}
                          ruleId={rule.id}
                          isLocked={isLocked}
                          activeMonth={activeMonth}
                          onUpdateBreakdownItem={onUpdateBreakdownItem}
                          onSortBreakdownItems={onSortBreakdownItems}
                        />
                      );
                    }
                    return (
                      <div
                        key={subItem.id}
                        className={`mrc-breakdown-row ${isReadOnlyItem ? "mrc-breakdown-row-linked" : ""}`}
                      >
                        <input
                          type="text"
                          className="mrc-breakdown-name-input"
                          value={subItem.name}
                          placeholder="Asset item (e.g. Mutual Funds)"
                          disabled={isLocked || isReadOnlyItem || subItem.isFixed}
                          onChange={(e) => onUpdateBreakdownItem(rule.id, subItem.id, "name", e.target.value)}
                          onBlur={handleAmountBlur}
                        />
                        {isLinkedItem && (
                          <span className="mrc-linked-source-badge" title="Auto-populated from Emergency Fund (Rule 7)">
                            ⚡ Auto-synced
                          </span>
                        )}
                        <div className={`mrc-breakdown-amount-wrap ${isReadOnlyItem ? "mrc-breakdown-amount-linked" : ""}`}>
                          <span className="mrc-actual-prefix">{CURRENCY}</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            className="mrc-breakdown-amount-input"
                            value={subItem.amount === "" ? "" : String(subItem.amount)}
                            placeholder={subItem.prevAmount > 0 ? `prev: ${formatMoney(subItem.prevAmount)}` : "0"}
                            disabled={isLocked || isReadOnlyItem}
                            title={
                              isLinkedItem
                                ? "Auto-synced from Emergency Fund rule"
                                : isAutofillItem
                                ? "Auto-filled from Transactions DB (click refresh to sync)"
                                : ""
                            }
                            onChange={(e) => onUpdateBreakdownItem(rule.id, subItem.id, "amount", e.target.value)}
                            onBlur={handleAmountBlur}
                          />
                        </div>
                        {!isReadOnlyItem && !subItem.isFixed && !isLocked && (
                          <button
                            type="button"
                            className="mrc-breakdown-del-btn"
                            onClick={() => onRemoveBreakdownItem(rule.id, subItem.id)}
                            title="Remove item"
                            aria-label="Remove item"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    );
                  })}
                  </div>
                )}

                <div className="mrc-breakdown-footer">
                  {!isLocked && (
                    <button
                      type="button"
                      className="mrc-breakdown-add-btn"
                      onClick={() => onAddBreakdownItem(rule.id)}
                    >
                      + Add item
                    </button>
                  )}

                  <div className="mrc-breakdown-total">
                    <span>Subtotal:</span>
                    <strong>{item.actual > 0 ? formatMoney(item.actual) : "₹0"}</strong>
                  </div>
                </div>
              </>
            )}
          </div>
        ) : (
          /* Single Total input */
          <div className="mrc-actual-row">
            <label className="mrc-actual-label">
              <span className="mrc-actual-dot" style={{ backgroundColor: rule.color }} />
              {rule.inputLabel || `Actually ${rule.id <= 5 ? "spend / save" : "have / carry"}:`}
            </label>
            <div className="mrc-actual-input-wrap">
              <span className="mrc-actual-prefix">{CURRENCY}</span>
              <input
                className="mrc-actual-input"
                type="text"
                inputMode="decimal"
                value={item.actualRaw === "" ? "" : String(item.actualRaw)}
                disabled={isLocked}
                onChange={(e) => onActualChange(rule.id, e.target.value)}
                placeholder="0"
                aria-label={`Actual ${rule.title}`}
              />
            </div>

            {item.actualRaw !== "" && item.actualRaw !== undefined && item.actualRaw !== null && (
              <div className={`mrc-diff mrc-diff-${item.status}`}>
                {(rule.id === 7 || rule.id === 8) ? (
                  item.actual >= item.recommended ? (
                    <>
                      <span className="mrc-diff-dot mrc-diff-dot-good" />
                      Fully funded
                    </>
                  ) : (
                    <>
                      <span className="mrc-diff-dot mrc-diff-dot-info" />
                      {formatMoney(item.recommended - item.actual)} to go
                    </>
                  )
                ) : (
                  <>
                    {item.status === "on-target" && (
                      <>
                        <span className="mrc-diff-dot mrc-diff-dot-good" />
                        On target
                      </>
                    )}
                    {item.status === "under" && (
                      <>
                        <span className="mrc-diff-dot mrc-diff-dot-info" />
                        {formatMoney(Math.abs(item.recommended - item.actual))} under target
                      </>
                    )}
                    {item.status === "over" && (
                      <>
                        <span className="mrc-diff-dot mrc-diff-dot-warn" />
                        +{formatMoney(Math.abs(item.recommended - item.actual))} over target
                      </>
                    )}
                    {item.status === "pending" && (
                      <span className="mrc-diff-dot mrc-diff-dot-neutral" />
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* Status difference badge for breakdown mode */}
        {hasBreakdownOption && item.actualRaw !== "" && item.actualRaw !== undefined && item.actualRaw !== null && (
          <div className="mrc-breakdown-diff-row">
            <div className={`mrc-diff mrc-diff-${item.status}`}>
              {(rule.id === 7 || rule.id === 8) ? (
                item.actual >= item.recommended ? (
                  <>
                    <span className="mrc-diff-dot mrc-diff-dot-good" />
                    Fully funded
                  </>
                ) : (
                  <>
                    <span className="mrc-diff-dot mrc-diff-dot-info" />
                    {formatMoney(item.recommended - item.actual)} to go
                  </>
                )
              ) : (
                <>
                  {item.status === "on-target" && (
                    <>
                      <span className="mrc-diff-dot mrc-diff-dot-good" />
                      On target
                    </>
                  )}
                  {item.status === "under" && (
                    <>
                      <span className="mrc-diff-dot mrc-diff-dot-info" />
                      {formatMoney(Math.abs(item.recommended - item.actual))} under target
                    </>
                  )}
                  {item.status === "over" && (
                    <>
                      <span className="mrc-diff-dot mrc-diff-dot-warn" />
                      +{formatMoney(Math.abs(item.recommended - item.actual))} over target
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {rule.id === 7 && efCoverage && (
          <div className="mrc-fire-estimate">
            <div className="mrc-fire-badge">🛡️ Coverage</div>
            <div className="mrc-fire-text">
              Covers <strong>{efCoverage.months} months</strong> of {efCoverage.source}.
            </div>
          </div>
        )}

        {rule.id === 8 && item.recommended > 0 && fireTimelineText && (
          <div className="mrc-fire-estimate">
            <div className="mrc-fire-badge">🔥 FIRE Projection</div>
            <div className="mrc-fire-text">
              {fireTimelineText}
            </div>
          </div>
        )}

        {(item.note || rule.note) && (
          <div className="mrc-rule-formula">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
              <circle cx="12" cy="12" r="10" />
            </svg>
            <span>{item.note || rule.note}</span>
          </div>
        )}
      </div>
    </li>
  );
}
