import { useMemo } from "react";
import { formatMoney } from "../utils/formatters";
import { formatMonthLabel } from "../utils/storage";

/**
 * Compact SVG line chart showing month-over-month total wealth trend.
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

  const minVal = Math.min(...points.map((p) => p.value));
  const maxVal = Math.max(...points.map((p) => p.value));
  const range = Math.max(maxVal - minVal, 1);

  const width = 640;
  const height = 160;
  const padX = 28;
  const padY = 20;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const coords = points.map((p, i) => {
    const x = points.length === 1 ? width / 2 : padX + (i / (points.length - 1)) * innerW;
    const y = padY + innerH - ((p.value - minVal) / range) * innerH;
    return { ...p, x, y };
  });

  const polylinePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const areaPoints = `${coords[0].x.toFixed(1)},${(height - padY).toFixed(1)} ${polylinePoints} ${coords[coords.length - 1].x.toFixed(1)},${(height - padY).toFixed(1)}`;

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

      <div className="mrc-chart-card" style={{ padding: "12px 16px" }}>
        <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="160" role="img" aria-label="Net worth trend line">
          <defs>
            <linearGradient id="mrcNwFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#059669" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#059669" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          <polygon points={areaPoints} fill="url(#mrcNwFill)" />
          {coords.length > 1 && (
            <polyline
              points={polylinePoints}
              fill="none"
              stroke="#059669"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          {coords.map((c) => (
            <g key={c.monthKey}>
              <circle cx={c.x} cy={c.y} r="4" fill="#059669">
                <title>{`${c.label}: ${formatMoney(c.value)}`}</title>
              </circle>
            </g>
          ))}
        </svg>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "var(--mrc-text-muted)", marginTop: "4px" }}>
          <span>{points[0].label} ({formatMoney(points[0].value)})</span>
          <span>{latest.label} ({formatMoney(latest.value)})</span>
        </div>
      </div>
    </div>
  );
}
