export const SPENDING_RULES = [
  {
    id: 1,
    title: "Essential expenses (max)",
    subtitle: "rent / EMI · groceries · transport",
    multiplier: 0.55,
    note: "Max you should spend on essentials.",
    color: "#2563eb",
    bg: "rgba(37,99,235,0.12)",
    defaultItems: [
      { id: "s1_rent", name: "Rent / Home EMI", amount: "" },
      { id: "s1_groceries", name: "Groceries & Food", amount: "" },
      { id: "s1_bills", name: "Utilities & Bills", amount: "" },
      { id: "s1_transport", name: "Transport & Fuel", amount: "" },
      { id: "s1_maint", name: "Maintenance & Misc", amount: "" },
    ],
  },
  {
    id: 2,
    title: "Guilt-free money",
    subtitle: "spend it any way you want",
    multiplier: 0.05,
    note: "Spend it however you want — no guilt allowed.",
    color: "#7c3aed",
    bg: "rgba(124,58,237,0.12)",
    defaultItems: [
      { id: "s2_dining", name: "Dining out & Cafes", amount: "" },
      { id: "s2_shopping", name: "Shopping & Fashion", amount: "" },
      { id: "s2_ott", name: "OTT & Subscriptions", amount: "" },
      { id: "s2_hobbies", name: "Hobbies & Entertainment", amount: "" },
    ],
  },
  {
    id: 3,
    title: "Debt payoff / investing",
    subtitle: "debt first · then invest",
    multiplier: 0.10,
    note: "If you have debt, target this to pay it off. If debt-free, invest it.",
    color: "#dc2626",
    bg: "rgba(220,38,38,0.12)",
    defaultItems: [
      { id: "s3_extra_debt", name: "Credit Card / Personal Loan Prepayment", amount: "" },
      { id: "s3_extra_emi", name: "Extra Home/Car Loan Prepayment", amount: "" },
      { id: "s3_invest_equity", name: "Extra Index / Mutual Funds (if debt-free)", amount: "" },
      { id: "s3_invest_debt", name: "Short-term Debt Funds / Arbitrage", amount: "" },
    ],
  },
  {
    id: 4,
    title: "Short-term goals",
    subtitle: "bike · wedding · vacation",
    multiplier: 0.15,
    note: "Save for a new bike, a wedding, a vacation — anything you're working towards.",
    color: "#d97706",
    bg: "rgba(217,119,6,0.12)",
    defaultItems: [
      { id: "s4_travel", name: "Vacation / Travel", amount: "" },
      { id: "s4_gadget", name: "Gadgets / Electronics", amount: "" },
      { id: "s4_festive", name: "Festivals & Gifts", amount: "" },
      { id: "s4_other", name: "Special Milestones", amount: "" },
    ],
  },
  {
    id: 5,
    title: "Long-term wealth",
    subtitle: "invest every month",
    multiplier: 0.15,
    note: "Invest this every month to build lasting wealth. Put it to work.",
    color: "#059669",
    bg: "rgba(5,150,105,0.12)",
    defaultItems: [
      { id: "s5_sip", name: "Index / Mutual Fund SIPs", amount: "" },
      { id: "s5_stocks", name: "Direct Stocks", amount: "" },
      { id: "s5_ppf", name: "PPF / NPS / VPF", amount: "" },
      { id: "s5_gold", name: "Gold / SGB / Digital Gold", amount: "" },
    ],
  },
];

export const WEALTH_RULES = [
  {
    id: 6,
    title: "Max total EMI",
    subtitle: "home + car + personal loans · 40% cap",
    multiplier: 0.4,
    note: "Calculated as Monthly salary × 0.40. Maximum ceiling across all combined monthly loan EMIs to avoid debt stress.",
    color: "#6b21a8",
    bg: "rgba(107,33,168,0.12)",
    defaultItems: [
      { id: "w1_home", name: "Home Loan EMI", amount: "" },
      { id: "w1_car", name: "Car / Two-wheeler EMI", amount: "" },
      { id: "w1_personal", name: "Personal Loan / Credit Card EMI", amount: "" },
      { id: "w1_edu", name: "Education / Other Loan EMI", amount: "" },
    ],
  },
  {
    id: 7,
    title: "Emergency fund",
    subtitle: "6 months safety buffer · FDs / liquid funds",
    multiplier: 6,
    note: "Calculated as Monthly salary × 6. Parked in high-liquidity assets (FDs, liquid mutual funds) for medical emergencies or job loss.",
    color: "#be185d",
    bg: "rgba(190,24,93,0.12)",
    defaultItems: [
      { id: "w2_bank", name: "Bank Savings / FDs", amount: "" },
      { id: "w2_liquid", name: "Liquid Mutual Funds", amount: "" },
      { id: "w2_cash", name: "Cash / Short-term Buffer", amount: "" },
    ],
  },
  {
    id: 8,
    title: "Corpus to replace income (FIRE number)",
    subtitle: "MFs · Stocks · EPF/PPF/NPS · FDs · Gold",
    inputLabel: "Total invested (MFs + Stocks + PF + FDs):",
    multiplier: 120,
    note: "Calculated as Monthly salary × 120. Enter your total portfolio: Mutual Funds, Stocks, EPF, PPF, NPS, FDs, and Gold (exclude primary home).",
    color: "#ca8a04",
    bg: "rgba(202,138,4,0.12)",
    alwaysBreakdown: true,
    defaultItems: [
      { id: "w3_emergency", name: "Emergency Fund (Liquid Reserves)", amount: "", isLinked: true, isFixed: true },
      { id: "w3_epf", name: "EPF", amount: 0, isFixed: true },
      { id: "w3_stocks", name: "Stocks", amount: 0, isFixed: true },
      { id: "w3_mf", name: "Mutual Funds", amount: 0, isFixed: true },
      { id: "w3_digital_gold", name: "Digital Gold", amount: 0, isFixed: true, kind: "gold" },
      { id: "w3_physical_gold", name: "Physical Gold", amount: 0, isFixed: true, kind: "gold" },
    ],
  },
];

export const EMERGENCY_FUND_GROUPS = [
  { key: "fd", label: "Fixed Deposits" },
  { key: "savings", label: "Savings" },
  { key: "others", label: "Others" },
];

export const DEFAULT_EMERGENCY_GROUP = "others";

export const ALL_RULES = [...SPENDING_RULES, ...WEALTH_RULES];
