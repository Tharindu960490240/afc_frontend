import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowBack } from "@mui/icons-material";

import "../../styles/adminPages.css";
import LoadingSpinner from "../LoadingSpinner";
import CustomSnackbar from "../CustomSnackbar";
import { ExportButton } from "../admin/shared";
import { applicationReport, downloadReportCsv } from "../../../services/studentApplicationService";
import { getHomeRoute } from "../../../const/roles";
import { Badge, DataTable, Field, Notice, TabbedPanel, TableCell, TableRow } from "../../ui";

const TABS = [
  { value: "agent", label: "By agent", head: "Agent" },
  { value: "course", label: "By course", head: "Course" },
  { value: "campus", label: "By campus", head: "Campus" },
  { value: "month", label: "By month", head: "Month" },
];

const Card = ({ label, value, hint, tone }) => (
  <div className="summary-card" style={{ padding: "12px 16px", border: "1px solid var(--border-color)", borderRadius: 8, background: "var(--card-color)" }}>
    <div style={{ fontSize: 12, opacity: 0.75 }}>{label}</div>
    <div style={{ fontSize: 26, fontWeight: 700, color: tone === "danger" ? "var(--error-color, #c62828)" : undefined }}>{value}</div>
    {hint && <div style={{ fontSize: 12, opacity: 0.7 }}>{hint}</div>}
  </div>
);

// How student applications are going: counts, time to decision and on-time rate, by agent, course, campus and month.
const StudentApplicationReport = ({ role }) => {
  const [range, setRange] = useState({ from: "", to: "" });
  const [data, setData] = useState(null);
  const [tab, setTab] = useState("agent");
  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "error" });

  const load = useCallback(async () => {
    const res = await applicationReport({ from: range.from, to: range.to });
    if (res.success) setData(res.data);
    else { setData({ total: {}, groups: { agent: [], course: [], campus: [], month: [] }, overdue_now: 0 }); setSnackbar({ open: true, message: res.message || "Could not load the report.", severity: "error" }); }
  }, [range.from, range.to]);
  useEffect(() => { load(); }, [load]);

  const t = (data && data.total) || {};
  const rows = data ? data.groups[tab] : [];
  const cur = TABS.find((x) => x.value === tab);
  const onTime = (r) => (r.on_time_pct === null || r.on_time_pct === undefined ? "-" : `${r.on_time_pct}%`);

  return (
    <div className="admin-page">
      <Link to={getHomeRoute(role)} className="admin-back"><ArrowBack fontSize="small" /> Dashboard</Link>
      <div className="admin-head">
        <h1>Student application report</h1>
        <p>How applications are going. Counts use the day the agent submitted. "On time" means the decision came within AFC's 5 working days.</p>
      </div>
      <div className="field-grid" style={{ maxWidth: 520, marginBottom: 12 }}>
        <Field label="From" type="date" value={range.from} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} />
        <Field label="To" type="date" value={range.to} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} />
      </div>
      {!data ? <LoadingSpinner /> : (
        <>
          {data.overdue_now > 0 && <Notice severity="warning" sx={{ mb: 1 }}>{data.overdue_now} application{data.overdue_now === 1 ? " is" : "s are"} past the 5-day assessment date right now.</Notice>}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12, marginBottom: 16 }}>
            <Card label="Submitted" value={t.submitted ?? 0} hint={`${t.open ?? 0} still open`} />
            <Card label="Offered" value={t.offered ?? 0} hint={`${t.not_offered ?? 0} not offered`} />
            <Card label="CoE or VoE issued" value={t.coe_issued ?? 0} hint={`${t.withdrawn ?? 0} withdrawn`} />
            <Card label="Average days to decision" value={t.avg_days ?? "-"} hint={`${t.decided ?? 0} decided`} />
            <Card label="Decided on time" value={onTime(t)} hint={`${t.on_time ?? 0} of ${t.decided ?? 0}`} />
            <Card label="Needs a closer look" value={(t.late_submissions ?? 0) + (t.duplicates ?? 0)} hint={`${t.late_submissions ?? 0} late, ${t.duplicates ?? 0} possible duplicates`} />
          </div>
          <TabbedPanel
            label="Report sections" value={tab} onChange={setTab} tabs={TABS.map((x) => ({ value: x.value, label: x.label }))}
            actions={<ExportButton run={() => downloadReportCsv({ group: tab, from: range.from, to: range.to })} onError={(message) => setSnackbar({ open: true, message, severity: "error" })} />}
          >
            <DataTable label={cur.label} head={[cur.head, "Submitted", "Offered", "Not offered", "CoE issued", "Open", "Avg days", "On time", "Flags"]} isEmpty={!rows.length} emptyText="Nothing in this period.">
              {rows.map((r) => (
                <TableRow key={r.key}>
                  <TableCell><span className="cell-main">{r.label}</span>{r.extra ? <div className="cell-sub">{r.extra}</div> : null}</TableCell>
                  <TableCell>{r.submitted}</TableCell>
                  <TableCell>{r.offered}</TableCell>
                  <TableCell>{r.not_offered}</TableCell>
                  <TableCell>{r.coe_issued}</TableCell>
                  <TableCell>{r.open}</TableCell>
                  <TableCell>{r.avg_days ?? "-"}</TableCell>
                  <TableCell>{onTime(r)}</TableCell>
                  <TableCell>
                    {r.late_submissions > 0 && <Badge tone="warning" label={`${r.late_submissions} late`} />}
                    {r.duplicates > 0 && <Badge tone="danger" label={`${r.duplicates} duplicate`} />}
                  </TableCell>
                </TableRow>
              ))}
            </DataTable>
          </TabbedPanel>
        </>
      )}
      <CustomSnackbar open={snackbar.open} message={snackbar.message} severity={snackbar.severity} onClose={() => setSnackbar((p) => ({ ...p, open: false }))} />
    </div>
  );
};

export default StudentApplicationReport;
