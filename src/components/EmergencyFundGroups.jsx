import { useMemo, useState } from "react";
import { EMERGENCY_FUND_GROUPS } from "../rules";
import { CURRENCY, formatMoney } from "../utils/formatters";
import { groupEmergencyItems, normalizeEmergencyGroup } from "../utils/emergencyFund";

const GROUP_COLORS = {
  fd: "#be185d",
  savings: "#2563eb",
  others: "#d97706",
};

export default function EmergencyFundGroups({
  items,
  ruleId,
  isLocked,
  onUpdateBreakdownItem,
  onAddBreakdownItem,
  onRemoveBreakdownItem,
  onAmountBlur,
}) {
  const [draggedId, setDraggedId] = useState(null);
  const [dragOverGroup, setDragOverGroup] = useState(null);

  const groups = useMemo(() => groupEmergencyItems(items), [items]);
  const grandTotal = useMemo(() => groups.reduce((sum, g) => sum + g.total, 0), [groups]);

  const handleDragStart = (e, itemId) => {
    if (isLocked) return;
    setDraggedId(itemId);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", itemId);
  };

  const handleDragEnd = () => {
    setDraggedId(null);
    setDragOverGroup(null);
  };

  const handleDragOver = (e, groupKey) => {
    if (isLocked) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverGroup !== groupKey) {
      setDragOverGroup(groupKey);
    }
  };

  const handleDragLeave = (e, groupKey) => {
    // Only clear highlight when actually leaving the group container
    if (!e.currentTarget.contains(e.relatedTarget) && dragOverGroup === groupKey) {
      setDragOverGroup(null);
    }
  };

  const handleDrop = (e, targetGroupKey) => {
    if (isLocked) return;
    e.preventDefault();
    const itemId = e.dataTransfer.getData("text/plain") || draggedId;
    setDraggedId(null);
    setDragOverGroup(null);
    if (!itemId) return;

    const existing = (items || []).find((it) => it.id === itemId);
    if (!existing) return;
    if (normalizeEmergencyGroup(existing.group) === targetGroupKey) return;

    onUpdateBreakdownItem(ruleId, itemId, "group", targetGroupKey);
  };

  return (
    <div className="mrc-ef-groups">
      {grandTotal > 0 && (
        <div className="mrc-ef-split-wrap" aria-label="Emergency fund liquidity split">
          <div className="mrc-ef-split-bar">
            {groups.map((g) => {
              const pct = (g.total / grandTotal) * 100;
              if (pct <= 0) return null;
              return (
                <div
                  key={g.key}
                  className="mrc-ef-split-seg"
                  style={{ width: `${pct.toFixed(1)}%`, backgroundColor: GROUP_COLORS[g.key] }}
                  title={`${g.label}: ${formatMoney(g.total)} (${Math.round(pct)}%)`}
                />
              );
            })}
          </div>
          <div className="mrc-ef-split-legend">
            {groups.map((g) => {
              const pct = Math.round((g.total / grandTotal) * 100);
              return (
                <span key={g.key} className="mrc-ef-split-item">
                  <span className="mrc-ef-split-dot" style={{ backgroundColor: GROUP_COLORS[g.key] }} />
                  {g.label} {pct}%
                </span>
              );
            })}
          </div>
        </div>
      )}

      {groups.map((group) => {
        const isDropActive = dragOverGroup === group.key;
        return (
          <div
            key={group.key}
            className={`mrc-ef-group ${isDropActive ? "mrc-ef-group-drop-active" : ""}`}
            onDragOver={(e) => handleDragOver(e, group.key)}
            onDragLeave={(e) => handleDragLeave(e, group.key)}
            onDrop={(e) => handleDrop(e, group.key)}
          >
            <div className="mrc-ef-group-header">
              <div className="mrc-ef-group-title-wrap">
                <span className="mrc-ef-group-title">{group.label}</span>
                <span className="mrc-ef-group-count">({group.items.length})</span>
              </div>
              <div className="mrc-ef-group-header-right">
                <div
                  className="mrc-ef-group-total"
                  aria-label={`${group.label} total`}
                  title="Read-only section total"
                >
                  {group.total > 0 ? formatMoney(group.total) : "₹0"}
                </div>
                {!isLocked && typeof onAddBreakdownItem === "function" && (
                  <button
                    type="button"
                    className="mrc-ef-add-btn"
                    onClick={() => onAddBreakdownItem(ruleId, group.key)}
                    title={`Add item to ${group.label}`}
                    aria-label={`Add item to ${group.label}`}
                  >
                    +
                  </button>
                )}
              </div>
            </div>

            {group.items.length === 0 ? (
              <div className="mrc-ef-empty-drop">
                {isLocked ? "No items in this section" : "Drag items here"}
              </div>
            ) : (
              <div className="mrc-breakdown-list">
                {group.items.map((subItem) => {
                  const isDragging = draggedId === subItem.id;
                  const currentGroup = normalizeEmergencyGroup(subItem.group);
                  return (
                    <div
                      key={subItem.id}
                      className={`mrc-breakdown-row mrc-ef-row ${isDragging ? "mrc-ef-row-dragging" : ""}`}
                      draggable={!isLocked}
                      onDragStart={(e) => handleDragStart(e, subItem.id)}
                      onDragEnd={handleDragEnd}
                    >
                      {!isLocked && (
                        <span
                          className="mrc-ef-drag-handle"
                          title="Drag to move between sections"
                          aria-hidden="true"
                        >
                          ⋮⋮
                        </span>
                      )}
                      <input
                        type="text"
                        className="mrc-breakdown-name-input"
                        value={subItem.name}
                        placeholder="Item name (e.g. SBI FD)"
                        disabled={isLocked}
                        onChange={(e) => onUpdateBreakdownItem(ruleId, subItem.id, "name", e.target.value)}
                        onBlur={onAmountBlur}
                      />
                      <div className="mrc-breakdown-amount-wrap">
                        <span className="mrc-actual-prefix">{CURRENCY}</span>
                        <input
                          type="text"
                          inputMode="decimal"
                          className="mrc-breakdown-amount-input"
                          value={subItem.amount === "" ? "" : String(subItem.amount)}
                          placeholder="0"
                          disabled={isLocked}
                          onChange={(e) => onUpdateBreakdownItem(ruleId, subItem.id, "amount", e.target.value)}
                          onBlur={onAmountBlur}
                        />
                      </div>
                      {!isLocked && (
                        <select
                          className="mrc-ef-move-select"
                          value={currentGroup}
                          aria-label={`Move ${subItem.name || "item"} to section`}
                          onChange={(e) => onUpdateBreakdownItem(ruleId, subItem.id, "group", e.target.value)}
                        >
                          {EMERGENCY_FUND_GROUPS.map((g) => (
                            <option key={g.key} value={g.key}>
                              {g.label}
                            </option>
                          ))}
                        </select>
                      )}
                      {!isLocked && (
                        <button
                          type="button"
                          className="mrc-breakdown-del-btn"
                          onClick={() => onRemoveBreakdownItem(ruleId, subItem.id)}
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
          </div>
        );
      })}
    </div>
  );
}
