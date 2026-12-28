import { useMemo } from "react";
import { formatMoney } from "../utils/formatters";
import { formatMonthLabel } from "../utils/storage";

/**
 * Total Net Worth progression across months using the app's native bar chart layout.
 * Uses max(fireCorpus, emergencyFund) since Rule 8 auto-syncs Rule 7.
 */
export default function NetWorthTrendCard({ filteredBreakdowns = [], selectedYear }) {
  const points = useMemo(
    () =>
      filteredBreakdowns.map((row) => ({
        monthKey: row.monthKey,
        label: formatMonthLabel(row.monthKey),
        value: Math.max(Number(row.fireCorpus) || 0, Number(row.emergencyFund) || 0),
      })),
    [filteredBreakdowns]
  );

  if (points.length === 0) return null;

  const latest = points[points.length - 1];
  const prev = points.length > 1 ? points[points.length - 2] : null;
  const delta = prev ? latest.value - prev.value : 0;
  const chartMax = Math.max(...points.map((p) => p.value), 1000);

  return (
    <div className="mrc-report-section-card">
      <div className="mrc-wealth-report-head">
        <div>
          <h2>Net Worth Trend</h2>
          <p className="mrc-report-subtext">
            Total wealth progression across {selectedYear === "ALL" ? "all tracked months" : selectedYear} (Rule 8 corpus incl. Emergency Fund).
          </p>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: "18px", fontWeight: 700, color: "var(--mrc-text)" }}>
            {formatMoney(latest.value)}
          </div>
          {prev && (
            <div style={{ fontSize: "12px", fontWeight: 600, color: delta >= 0 ? "#16a34a" : "#dc2626" }}>
              {delta >= 0 ? "+" : ""}{formatMoney(delta)} vs {prev.label}
            </div>
          )}
        </div>
      </div>

      <div className="mrc-chart-card">
        <div className="mrc-chart-legend">
          <span className="mrc-legend-item">
            <span className="mrc-legend-dot" style={{ backgroundColor: "#059669" }} />
            Total Wealth (incl. Emergency Fund)
          </span>
        </div>

        <div className="mrc-chart-bars-wrap">
          {points.map((p, idx) => {
            const pct = Math.min(100, Math.max(0, (p.value / chartMax) * 100));
            const prevPt = idx > 0 ? points[idx - 1] : null;
            const diff = prevPt ? p.value - prevPt.value : null;

            let badgeText = "Base";
            let badgeColor = "var(--mrc-text-muted)";
            if (diff !== null) {
              const momPct = prevPt.value > 0 ? Math.round((diff / prevPt.value) * 100) : (p.value > 0 ? 100 : 0);
              if (diff > 0) {
                badgeText = `+${momPct}%`;
                badgeColor = "#16a34a";
              } else if (diff < 0) {
                badgeText = `${momPct}%`;
                badgeColor = "#dc2626";
              } else {
                badgeText = "0% (Same)";
              }
            }

            return (
              <div key={p.monthKey} className="mrc-chart-col">
                <div className="mrc-chart-val-bubble">
                  {formatMoney(p.value)}
                </div>
                <div className="mrc-chart-track">
                  <div
                    className="mrc-chart-bar"
                    style={{
                      height: `${Math.max(pct, p.value > 0 ? 6 : 2)}%`,
                      backgroundColor: p.value > 0 ? "#059669" : "var(--mrc-border)",
                      opacity: p.value > 0 ? 1 : 0.4,
                    }}
                    title={`${p.label}: ${formatMoney(p.value)}`}
                  />
                </div>
                <div className="mrc-chart-month-label">
                  <strong>{p.label}</strong>
                  <span className="mrc-chart-adherence-tag" style={{ color: badgeColor }}>
                    {badgeText}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
