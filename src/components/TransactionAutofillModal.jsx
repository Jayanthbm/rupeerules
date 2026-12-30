import { useEffect, useMemo, useState } from "react";
import { formatMoney } from "../utils/formatters";
import { formatMonthLabel } from "../utils/storage";
import { fetchMonthExpenseSummary } from "../utils/sync/transactionsApi";
import {
  DEFAULT_CATEGORY_MAPPING,
  buildAutofillItems,
  loadCategoryMapping,
  saveCategoryMapping,
  normalizeMappingTarget,
} from "../utils/transactionMapping";

export default function TransactionAutofillModal({
  isOpen,
  onClose,
  activeMonth,
  onApplyAutofill,
}) {
  const [fetchState, setFetchState] = useState({ key: null, summaries: [], txCount: 0, error: null });
  const [mapping, setMapping] = useState(() => loadCategoryMapping());
  const [replaceAll, setReplaceAll] = useState(false);

  const requestKey = isOpen ? activeMonth : null;
  const loading = Boolean(isOpen && fetchState.key !== requestKey);
  const summaries = useMemo(
    () => (loading ? [] : fetchState.summaries),
    [loading, fetchState.summaries]
  );
  const txCount = loading ? 0 : fetchState.txCount;
  const error = loading ? null : fetchState.error;

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    fetchMonthExpenseSummary(activeMonth).then((res) => {
      if (cancelled) return;
      if (res.success) {
        setFetchState({ key: activeMonth, summaries: res.summaries, txCount: res.txCount, error: null });
      } else {
        setFetchState({ key: activeMonth, summaries: [], txCount: 0, error: res.error });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [isOpen, activeMonth]);

  const preview = useMemo(
    () => buildAutofillItems(summaries, mapping),
    [summaries, mapping]
  );

  if (!isOpen) return null;

  const handleMappingChange = (categoryName, targetVal) => {
    const nextVal = normalizeMappingTarget(targetVal);
    setMapping((prev) => {
      const updated = { ...prev, [categoryName]: nextVal };
      saveCategoryMapping(updated);
      return updated;
    });
  };

  const handleApply = () => {
    onApplyAutofill(preview.rule1, preview.rule2, { replaceAll });
    onClose();
  };

  return (
    <div className="mrc-modal-overlay" onClick={onClose}>
      <div
        className="mrc-modal-content"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Auto-fill from Transactions"
      >
        <div className="mrc-modal-header">
          <div className="mrc-modal-title-group">
            <h2>Auto-fill — {formatMonthLabel(activeMonth)}</h2>
          </div>
          <button type="button" className="mrc-modal-close-btn" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <div style={{ padding: "16px 24px", display: "flex", flexDirection: "column", gap: "14px" }}>
          <p style={{ margin: 0, fontSize: "13px", color: "var(--mrc-text-muted)" }}>
            Choose which expense categories from your transactions DB go to <strong>Essential (Rule 1)</strong>,{" "}
            <strong>Guilt-Free (Rule 2)</strong>, or <strong>Ignore</strong>. Your choices are saved automatically.
          </p>

          {loading ? (
            <div style={{ padding: "24px", textAlign: "center", color: "var(--mrc-text-muted)", fontSize: "13px" }}>
              Loading {formatMonthLabel(activeMonth)} transactions from Supabase…
            </div>
          ) : error ? (
            <div
              style={{
                padding: "12px",
                borderRadius: "8px",
                background: "rgba(220, 38, 38, 0.1)",
                color: "#dc2626",
                fontSize: "13px",
              }}
            >
              {error}
            </div>
          ) : summaries.length === 0 ? (
            <div style={{ padding: "24px", textAlign: "center", color: "var(--mrc-text-muted)", fontSize: "13px" }}>
              No expense transactions found for {formatMonthLabel(activeMonth)}.
            </div>
          ) : (
            <>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "10px",
                }}
              >
                <div
                  style={{
                    padding: "10px 12px",
                    borderRadius: "8px",
                    border: "1px solid var(--mrc-border)",
                    background: "rgba(37, 99, 235, 0.08)",
                  }}
                >
                  <div style={{ fontSize: "11px", fontWeight: 700, color: "#2563eb" }}>
                    Essential (Rule 1 · {preview.rule1.length} categories)
                  </div>
                  <div style={{ fontSize: "17px", fontWeight: 700, color: "var(--mrc-text)" }}>
                    {formatMoney(preview.rule1Total)}
                  </div>
                </div>
                <div
                  style={{
                    padding: "10px 12px",
                    borderRadius: "8px",
                    border: "1px solid var(--mrc-border)",
                    background: "rgba(124, 58, 237, 0.08)",
                  }}
                >
                  <div style={{ fontSize: "11px", fontWeight: 700, color: "#7c3aed" }}>
                    Guilt-Free (Rule 2 · {preview.rule2.length} categories)
                  </div>
                  <div style={{ fontSize: "17px", fontWeight: 700, color: "var(--mrc-text)" }}>
                    {formatMoney(preview.rule2Total)}
                  </div>
                </div>
              </div>

              <div
                style={{
                  maxHeight: "320px",
                  overflowY: "auto",
                  border: "1px solid var(--mrc-border)",
                  borderRadius: "8px",
                }}
              >
                {summaries.map((cat) => {
                  const selected = normalizeMappingTarget(
                    mapping[cat.categoryName] !== undefined
                      ? mapping[cat.categoryName]
                      : DEFAULT_CATEGORY_MAPPING[cat.categoryName]
                  );
                  return (
                    <div
                      key={cat.categoryId}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "10px",
                        padding: "8px 12px",
                        borderBottom: "1px solid var(--mrc-border)",
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: "13px", fontWeight: 600, color: "var(--mrc-text)" }}>
                          {cat.categoryName}
                        </div>
                        <div style={{ fontSize: "11px", color: "var(--mrc-text-muted)" }}>
                          {cat.count} {cat.count === 1 ? "tx" : "txs"}
                        </div>
                      </div>
                      <div style={{ fontSize: "13px", fontWeight: 700, color: "var(--mrc-text)", whiteSpace: "nowrap" }}>
                        {formatMoney(Math.round(cat.total))}
                      </div>
                      <select
                        value={selected}
                        aria-label={`Assign ${cat.categoryName} to rule`}
                        onChange={(e) => handleMappingChange(cat.categoryName, e.target.value)}
                        className="mrc-gold-purity-select"
                        style={{ minWidth: "120px" }}
                      >
                        <option value={1}>Essential</option>
                        <option value={2}>Guilt-Free</option>
                        <option value={0}>Ignore</option>
                      </select>
                    </div>
                  );
                })}
              </div>

              <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12px", color: "var(--mrc-text-muted)", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={replaceAll}
                  onChange={(e) => setReplaceAll(e.target.checked)}
                />
                Replace all existing items in Rule 1 &amp; Rule 2 (unchecked keeps your manual items)
              </label>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", paddingTop: "4px" }}>
                <span style={{ fontSize: "12px", color: "var(--mrc-text-muted)" }}>
                  {txCount} expense transaction{txCount === 1 ? "" : "s"} in {formatMonthLabel(activeMonth)}
                </span>
                <div style={{ display: "flex", gap: "8px" }}>
                  <button type="button" className="mrc-breakdown-toggle-btn" onClick={onClose}>
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="mrc-sync-popover-btn mrc-sync-popover-btn-primary"
                    style={{ flex: "none", padding: "7px 14px" }}
                    onClick={handleApply}
                    disabled={preview.rule1.length === 0 && preview.rule2.length === 0 && !replaceAll}
                  >
                    Apply to Rule 1 &amp; 2
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
