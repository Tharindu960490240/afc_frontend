import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowBack } from "@mui/icons-material";

import "../../styles/adminPages.css";
import LoadingSpinner from "../LoadingSpinner";
import CustomSnackbar from "../CustomSnackbar";
import { ExportButton, formatDate } from "./shared";
import { complianceReport, downloadReport, getDigest, pipelineReport, renewalsReport, sendDigestNow, setDigestEnabled } from "../../../services/reportService";
import { getHomeRoute } from "../../../const/roles";
import { Badge, Btn, CheckField, DataTable, Field, Notice, TabbedPanel, TableCell, TableRow } from "../../ui";

const TABS = [
  { value: "compliance", label: "Compliance" },
  { value: "pipeline", label: "Agent pipeline" },
  { value: "renewals", label: "Renewals" },
  { value: "digest", label: "Weekly email" },
];

const SEVERITY_TONE = { red: "danger", amber: "warning", info: "info", ok: "success" };
const SEVERITY_TEXT = { red: "Overdue", amber: "Watch", info: "For information", ok: "All good" };

const Card = ({ label, value, hint, tone }) => (
  <div className="summary-card" style={{ padding: "12px 16px", border: "1px solid var(--border-color)", borderRadius: 8, background: "var(--card-color)" }}>
    <div style={{ fontSize: 12, opacity: 0.75 }}>{label}</div>
    <div style={{ fontSize: 26, fontWeight: 700, color: tone === "danger" ? "var(--error-color, #c62828)" : undefined }}>{value}</div>
    {hint && <div style={{ fontSize: 12, opacity: 0.7 }}>{hint}</div>}
  </div>
);
const Cards = ({ children }) => (
  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12, marginBottom: 16 }}>{children}</div>
);
const pct = (v) => (v === null || v === undefined ? "-" : `${v}%`);

const Compliance = ({ data }) => (
  <>
    <Cards>
      <Card label="Overdue areas" value={data.red} tone={data.red ? "danger" : undefined} />
      <Card label="Areas to watch" value={data.amber} />
      <Card label="Staff with two-step sign-in" value={`${data.security.staff_with_mfa} of ${data.security.staff_total}`} />
      <Card label="Files scanned" value={`${data.security.files_scanned} of ${data.security.files_total}`} hint={data.security.files_unscanned ? `${data.security.files_unscanned} uploaded before scanning began` : undefined} />
    </Cards>
    <DataTable label="Compliance checks" head={["Check", "What needs attention", "Count", "Status"]} isEmpty={!data.checks.length} emptyText="No checks.">
      {data.checks.map((k) => (
        <TableRow key={k.key}>
          <TableCell data-label="Check">
            <div className="cell-main">{k.label}</div>
            <div className="cell-sub">{k.group}</div>
          </TableCell>
          <TableCell data-label="What needs attention">
            {k.count === 0 ? "-" : (
              <>
                {k.items.map((i) => (
                  <div key={`${k.key}-${i.id}`} className="cell-sub" style={{ marginBottom: 4 }}>
                    {i.link ? <Link className="admin-link" to={i.link}>{i.name}</Link> : i.name}
                    {i.detail ? ` · ${i.detail}` : ""}
                  </div>
                ))}
                {k.count > k.items.length && <div className="cell-sub">and {k.count - k.items.length} more (see the CSV)</div>}
              </>
            )}
          </TableCell>
          <TableCell data-label="Count"><span className="cell-main">{k.count}</span></TableCell>
          <TableCell data-label="Status"><Badge tone={k.count === 0 ? "success" : SEVERITY_TONE[k.severity] || "neutral"} label={k.count === 0 ? "All good" : SEVERITY_TEXT[k.severity] || k.severity} /></TableCell>
        </TableRow>
      ))}
    </DataTable>
  </>
);

const Breakdown = ({ title, rows, head }) => (
  <div style={{ marginTop: 20 }}>
    <h3 style={{ margin: "0 0 10px" }}>{title}</h3>
    <DataTable label={title} head={[head, "Applied", "Now active"]} isEmpty={!rows.length} emptyText="Nothing in this period.">
      {rows.map((r) => (
        <TableRow key={r.label}>
          <TableCell data-label={head}><span className="cell-main">{r.label}</span></TableCell>
          <TableCell data-label="Applied">{r.applied}</TableCell>
          <TableCell data-label="Now active">{r.active}</TableCell>
        </TableRow>
      ))}
    </DataTable>
  </div>
);

const Pipeline = ({ data, range, setRange }) => {
  const a = data.agents || {};
  const l = data.leads || {};
  return (
    <>
      <div className="field-grid" style={{ maxWidth: 520, marginBottom: 12 }}>
        <Field label="From" type="date" value={range.from} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} />
        <Field label="To" type="date" value={range.to} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} />
      </div>
      <Cards>
        <Card label="Applied" value={a.applied ?? 0} />
        <Card label="Approved" value={a.approved ?? 0} />
        <Card label="Rejected" value={a.rejected ?? 0} />
        <Card label="Active now" value={a.active_now ?? 0} />
        <Card label="In progress" value={a.in_progress ?? 0} />
        <Card label="Average days to decision" value={a.avg_days_to_decision ?? "-"} />
        <Card label="Decided on time" value={pct(a.on_time_pct)} />
        <Card label="Leads" value={l.total ?? 0} hint={`${l.became_application ?? 0} became applications`} />
        <Card label="Student applications" value={data.students?.total?.submitted ?? 0} hint={`${data.students?.overdue_now ?? 0} overdue now`} />
      </Cards>
      <Breakdown title="By source" head="Source" rows={data.by_source || []} />
      <Breakdown title="By country" head="Country" rows={data.by_country || []} />
      <Breakdown title="By month" head="Month" rows={data.by_month || []} />
    </>
  );
};

const BUCKETS = [["ended", "Already ended"], ["d30", "Within 30 days"], ["d60", "31 to 60 days"], ["d90", "61 to 90 days"], ["d120", "91 to 120 days"], ["later", "Later"]];

const Renewals = ({ data }) => (
  <>
    <Cards>
      <Card label="Active agreements" value={data.total} />
      {BUCKETS.map(([k, label]) => <Card key={k} label={label} value={data.buckets[k] || 0} tone={k === "ended" && data.buckets[k] ? "danger" : undefined} />)}
      <Card label="High-risk agents due" value={data.high_risk_due} />
      <Card label="Due without a renewal task" value={data.without_task} tone={data.without_task ? "danger" : undefined} />
    </Cards>
    <DataTable label="Renewals" head={["Agent", "Country", "Risk", "Expires", "Days left", "Renewal task"]} isEmpty={!data.rows.length} emptyText="No agreements to renew.">
      {data.rows.map((r) => (
        <TableRow key={r.agreement_id}>
          <TableCell data-label="Agent"><Link className="admin-link" to={`/coms/agents/${r.agent_id}`}><span className="cell-main">{r.legal_name}</span></Link></TableCell>
          <TableCell data-label="Country">{r.country || "-"}</TableCell>
          <TableCell data-label="Risk">{r.risk_rating || "-"}</TableCell>
          <TableCell data-label="Expires">{formatDate(r.expires_on)}</TableCell>
          <TableCell data-label="Days left">{r.days_left}</TableCell>
          <TableCell data-label="Renewal task">{r.renewal_task ? "Yes" : <Badge tone="warning" label="None" />}</TableCell>
        </TableRow>
      ))}
    </DataTable>
  </>
);

const Digest = ({ data, reload, showMessage, setBusy }) => {
  const toggle = async (e) => {
    setBusy(true);
    const res = await setDigestEnabled(e.target.checked);
    setBusy(false);
    if (res.success) { showMessage(e.target.checked ? "The weekly email is on." : "The weekly email is off."); reload(); }
    else showMessage(res.message || "Could not change this.", "error");
  };
  const send = async () => {
    setBusy(true);
    const res = await sendDigestNow();
    setBusy(false);
    if (res.success) showMessage(res.data?.subject ? `Sent: ${res.data.subject}` : "Sent.");
    else showMessage(res.message || "Could not send the email.", "error");
  };
  return (
    <div>
      <p className="admin-hint">Every Monday at 7:00am (Melbourne time) the administrators get a short email summarising what is overdue and what needs attention.</p>
      <div style={{ margin: "14px 0" }}>
        <CheckField label="Send the weekly email" checked={!!data.settings?.enabled} onChange={toggle} />
      </div>
      <p><strong>Goes to:</strong> {data.recipients.length ? data.recipients.join(", ") : "nobody (no active administrators)"}</p>
      <h3>This week's email</h3>
      <div style={{ padding: "14px 16px", border: "1px solid var(--border-color)", borderRadius: 8, background: "var(--card-color)", display: "grid", gap: 10 }}>
        <div><strong>{data.subject}</strong></div>
        {data.paragraphs.map((p, i) => (
          <div key={i} dangerouslySetInnerHTML={{ __html: String(p).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>") }} />
        ))}
      </div>
      <div className="action-row" style={{ marginTop: 16 }}>
        <Btn kind="primary" size="medium" onClick={send}>Send it now</Btn>
      </div>
    </div>
  );
};

// Admin reports: compliance dashboard, agent pipeline, renewals and the weekly email.
const Reports = ({ role }) => {
  const [tab, setTab] = useState("compliance");
  const [range, setRange] = useState({ from: "", to: "" });
  const [data, setData] = useState({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "success" });
  const showMessage = (message, severity = "success") => setSnackbar({ open: true, message, severity });

  const load = useCallback(async () => {
    setLoading(true);
    const res = tab === "compliance" ? await complianceReport()
      : tab === "pipeline" ? await pipelineReport(range)
      : tab === "renewals" ? await renewalsReport()
      : await getDigest();
    setLoading(false);
    if (res.success) setData((d) => ({ ...d, [tab]: res.data }));
    else showMessage(res.message || "Could not load this report.", "error");
  }, [tab, range]);
  useEffect(() => { load(); }, [load]);

  const d = data[tab];
  return (
    <div className="admin-page">
      <Link to={getHomeRoute(role)} className="admin-back"><ArrowBack fontSize="small" /> Dashboard</Link>
      <div className="admin-head">
        <h1>Reports</h1>
        <p>What is overdue, how the agent pipeline is going, and which agreements are coming up for renewal.</p>
      </div>
      <TabbedPanel
        label="Report" value={tab} onChange={setTab} tabs={TABS}
        actions={tab !== "digest" ? <ExportButton run={() => downloadReport(tab, range)} onError={(m) => showMessage(m, "error")} /> : null}
      >
        {!d ? null : tab === "compliance" ? <Compliance data={d} />
          : tab === "pipeline" ? <Pipeline data={d} range={range} setRange={setRange} />
          : tab === "renewals" ? <Renewals data={d} />
          : <Digest data={d} reload={load} showMessage={showMessage} setBusy={setBusy} />}
        {!d && !loading && <Notice severity="warning">This report could not be loaded.</Notice>}
      </TabbedPanel>
      <CustomSnackbar {...snackbar} onClose={() => setSnackbar((p) => ({ ...p, open: false }))} />
      <LoadingSpinner open={loading || busy} />
    </div>
  );
};

export default Reports;
