import React from "react";
import { Badge } from "../ui";

export const money = (n) => (n === null || n === undefined || n === "" ? "-" : Number(n).toLocaleString("en-AU", { style: "currency", currency: "AUD" }));
export const todayIso = () => new Date().toLocaleDateString("en-CA");

export const CHECK_TONE = { pass: "success", fail: "danger", review: "warning" };
export const CHECK_LABEL = { pass: "Met", fail: "Not met", review: "Staff to check" };

// The four commission eligibility checks, one line each.
export const CheckList = ({ checks = [] }) => (
  <div style={{ display: "grid", gap: 8 }}>
    {checks.map((c) => (
      <div key={c.key} style={{ display: "flex", gap: 10, alignItems: "flex-start", flexWrap: "wrap" }}>
        <Badge tone={CHECK_TONE[c.result] || "neutral"} label={CHECK_LABEL[c.result] || c.result} />
        <div style={{ flex: 1, minWidth: 200, fontSize: 14 }}>
          <strong>{c.label}</strong>
          <div className="app-hint" style={{ margin: "2px 0 0" }}>{c.detail}</div>
        </div>
      </div>
    ))}
  </div>
);

export const INVOICE_TONE = { submitted: "warning", approved: "info", paid: "success", rejected: "danger", cancelled: "neutral" };
export const INVOICE_LABEL = { submitted: "Waiting for approval", approved: "Approved", paid: "Paid", rejected: "Rejected", cancelled: "Cancelled" };

export const FLAG = {
  green: { tone: "success", label: "Green (90% or more)" },
  amber: { tone: "warning", label: "Amber (80 to 89%)" },
  red: { tone: "danger", label: "Red (below 80%)" },
  no_data: { tone: "neutral", label: "No data" },
};
export const FlagBadge = ({ flag }) => <Badge tone={(FLAG[flag] || FLAG.no_data).tone} label={(FLAG[flag] || FLAG.no_data).label} />;
