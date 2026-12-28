import { useMemo } from "react";
import { formatMonthLabel } from "../utils/storage";
import { getHealthStatus } from "../utils/healthScore";

/**
 * Financial Health Score (0-100) across months using the app's native bar chart layout.
 */
export default function HealthScoreTrendCard({ filteredBreakdowns = [], selectedYear }) {
  const points = useMemo(
    () =>
      filteredBreakdowns.map((row) => {
        const score = Number(row.healthScore) || 0;
        const status = row.healthStatus || getHealthStatus(score);
        return {
          monthKey: row.monthKey,
          label: formatMonthLabel(row.monthKey),
          score,
          status,
        };
      }),
    [filteredBreakdowns]
  );

  if (points.length === 0) return null;

  const latest = points[points.length - 1];
  const prev = points.length > 1 ? points[points.length - 2] : null;
  const delta = prev ? latest.score - prev.score : 0;

  return (
    <div className="mrc-report-section-card">
      <div className="mrc-wealth-report-head">
        <div>
          <h2>Financial Health Score Trend</h2>
          <p className="mrc-report-subtext">
            Weighted score (0–100) across {selectedYear === "ALL" ? "all tracked months" : selectedYear}.
          </p>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: "18px", fontWeight: 700, color: latest.status.color }}>
            {latest.score}{" "}
            <span style={{ fontSize: "13px", fontWeight: 600 }}>
              {latest.status.emoji} {latest.status.label}
            </span>
          </div>
          {prev && (
            <div style={{ fontSize: "12px", fontWeight: 600, color: delta >= 0 ? "#16a34a" : "#dc2626" }}>
              {delta >= 0 ? "+" : ""}{delta} pts vs {prev.label}
            </div>
          )}
        </div>
      </div>

      <div className="mrc-chart-card">
        <div className="mrc-chart-legend">
          <span className="mrc-legend-item">
            <span className="mrc-legend-dot" style={{ backgroundColor: "#22c55e" }} />
            90+ Excellent
          </span>
          <span className="mrc-legend-item">
            <span className="mrc-legend-dot" style={{ backgroundColor: "#059669" }} />
            75–89 Good
          </span>
          <span className="mrc-legend-item">
            <span className="mrc-legend-dot" style={{ backgroundColor: "#d97706" }} />
            50–74 Fair
          </span>
          <span className="mrc-legend-item">
            <span className="mrc-legend-line" />
            Target: <strong>90 (Excellent)</strong>
          </span>
        </div>

        <div className="mrc-chart-bars-wrap">
          {points.map((p, idx) => {
            const prevPt = idx > 0 ? points[idx - 1] : null;
            const diff = prevPt ? p.score - prevPt.score : null;
            let badgeText = "Base";
            let badgeColor = "var(--mrc-text-muted)";
            if (diff !== null) {
              if (diff > 0) {
                badgeText = `+${diff} pts`;
                badgeColor = "#16a34a";
              } else if (diff < 0) {
                badgeText = `${diff} pts`;
                badgeColor = "#dc2626";
              } else {
                badgeText = "0 (Same)";
              }
            }

            return (
              <div key={p.monthKey} className="mrc-chart-col">
                <div className="mrc-chart-val-bubble">
                  {p.score}
                </div>
                <div className="mrc-chart-track">
                  <div
                    className="mrc-chart-benchmark-marker"
                    style={{ bottom: "90%" }}
                    title="Excellent threshold: 90"
                  />
                  <div
                    className="mrc-chart-bar"
                    style={{
                      height: `${Math.max(p.score, p.score > 0 ? 6 : 2)}%`,
                      backgroundColor: p.score > 0 ? p.status.color : "var(--mrc-border)",
                      opacity: p.score > 0 ? 1 : 0.4,
                    }}
                    title={`${p.label}: ${p.score} (${p.status.label})`}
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
