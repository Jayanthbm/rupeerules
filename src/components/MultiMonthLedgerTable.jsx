import { useMemo, useState } from "react";
import { formatMoney } from "../utils/formatters";
import { formatMonthLabel } from "../utils/storage";

export default function MultiMonthLedgerTable({ filteredBreakdowns }) {
  const [query, setQuery] = useState("");
  const [sortDir, setSortDir] = useState("asc"); // 'asc' | 'desc'

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = q
      ? filteredBreakdowns.filter((row) => {
          const label = formatMonthLabel(row.monthKey).toLowerCase();
          return row.monthKey.toLowerCase().includes(q) || label.includes(q);
        })
      : filteredBreakdowns;
    return sortDir === "desc" ? [...matched].reverse() : matched;
  }, [filteredBreakdowns, query, sortDir]);

  return (
    <div className="mrc-report-section-card">
      <div className="mrc-ledger-card-header" style={{ flexWrap: "wrap", gap: "8px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <h2>Multi-Month Ledger History</h2>
          <span className="mrc-ledger-count">
            Showing {rows.length} {rows.length === 1 ? "month" : "months"}
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <input
            type="search"
            className="mrc-breakdown-name-input"
            style={{ minWidth: "170px", padding: "5px 10px" }}
            placeholder="Filter month (e.g. Oct, 2026-09)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Filter ledger by month"
          />
          <button
            type="button"
            className="mrc-breakdown-toggle-btn"
            onClick={() => setSortDir((prev) => (prev === "asc" ? "desc" : "asc"))}
            title="Toggle chronological sort order"
          >
            {sortDir === "asc" ? "Oldest first ↑" : "Newest first ↓"}
          </button>
        </div>
      </div>
      <div className="mrc-report-table-wrap">
        <table className="mrc-report-table">
          <thead>
            <tr>
              <th>Month</th>
              <th>Salary</th>
              <th>Essentials (55%)</th>
              <th>Guilt-Free (5%)</th>
              <th>Debt (10%)</th>
              <th>Goals (15%)</th>
              <th>Investments (15%)</th>
              <th>Total EMI</th>
              <th>Emergency</th>
              <th>FIRE</th>
              <th>Savings Rate</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={11} style={{ textAlign: "center", color: "var(--mrc-text-muted)", padding: "16px" }}>
                  No months match “{query}”.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.monthKey}>
                  <td className="mrc-tbl-month"><strong>{formatMonthLabel(row.monthKey)}</strong></td>
                  <td>{formatMoney(row.salary)}</td>
                  <td>{formatMoney(row.essentials)}</td>
                  <td>{formatMoney(row.guiltFree)}</td>
                  <td>{formatMoney(row.debt)}</td>
                  <td>{formatMoney(row.goals)}</td>
                  <td>{formatMoney(row.wealth)}</td>
                  <td>
                    <span style={{ color: row.maxEmi > row.targetMaxEmi && row.targetMaxEmi > 0 ? "#dc2626" : "inherit" }}>
                      {formatMoney(row.maxEmi)}
                    </span>
                  </td>
                  <td>{formatMoney(row.emergencyFund)}</td>
                  <td>{formatMoney(row.fireCorpus)}</td>
                  <td>
                    <span className="mrc-rate-badge" style={{ color: row.savingsRate >= 30 ? "#16a34a" : "#ca8a04" }}>
                      {row.savingsRate}%
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
