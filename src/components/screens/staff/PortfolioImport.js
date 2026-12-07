import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowBack } from "@mui/icons-material";

import "../../styles/adminPages.css";
import { formatDateTime } from "../admin/shared";
import { importStudents, syncLog } from "../../../services/phase78Service";
import { getHomeRoute } from "../../../const/roles";
import { Badge, Btn, DataTable, Notice, Panel, TableCell, TableRow } from "../../ui";
import LoadingSpinner from "../LoadingSpinner";
import CustomSnackbar from "../CustomSnackbar";

const COLUMNS = "Agent ID, Student ID, First name, Last name, Course, Campus, CoE number, CoE start, CoE end, Status, Attendance %, Date of birth, Passport, Visa, Address, Email, Phone";

// Staff: load the student list exported from Axcelerate. This stands in for the nightly sync until Axcelerate access is set up.
const PortfolioImport = ({ role }) => {
  const [csv, setCsv] = useState("");
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [log, setLog] = useState(null);
  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "success" });
  const showMessage = (message, severity = "success") => setSnackbar({ open: true, message, severity });

  const loadLog = useCallback(async () => { const res = await syncLog(); setLog(res.success ? res.data : []); }, []);
  useEffect(() => { loadLog(); }, [loadLog]);

  const pick = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => setCsv(String(reader.result || ""));
    reader.readAsText(file);
  };
  const run = async () => {
    if (!csv.trim()) return showMessage("Choose a CSV file first.", "error");
    setBusy(true);
    const res = await importStudents(csv);
    setBusy(false);
    if (res.success) { setResult(res.data); showMessage("The student list was loaded."); setCsv(""); setFileName(""); loadLog(); }
    else showMessage(res.message || "Could not load the file.", "error");
  };

  return (
    <div className="admin-page">
      <Link to={getHomeRoute(role)} className="admin-back"><ArrowBack fontSize="small" /> Dashboard</Link>
      <div className="admin-head">
        <h1>Student list import</h1>
        <p>Agents see their students on My students. Load the export from Axcelerate here. Nothing is ever sent back to Axcelerate. Each agent is matched by their Axcelerate agent ID, which you set on the agent record.</p>
      </div>
      <Panel>
        <h2>Load a file</h2>
        <p className="admin-hint">A CSV file with a header row. Columns: {COLUMNS}. Loading the same file again updates the students instead of adding them twice.</p>
        <div style={{ margin: "16px 0" }}>
          <input type="file" accept=".csv,text/csv" onChange={pick} aria-label="CSV file" />
          {fileName && <span className="app-hint" style={{ marginLeft: 12 }}>{fileName}</span>}
        </div>
        <div className="action-row"><Btn kind="primary" onClick={run} disabled={busy || !csv}>{busy ? "Loading..." : "Load students"}</Btn></div>
        {result && (
          <div style={{ marginTop: 20, display: "grid", gap: 12 }}>
            <Notice severity="success">{result.records} rows read: {result.inserted} added, {result.updated} updated, {result.skipped} skipped.</Notice>
            {result.unmatched && result.unmatched.length > 0 && (
              <Notice severity="warning" title="Agents we could not match">
                {result.unmatched.map((u) => `${u.agent_id} (${u.rows} rows)`).join(", ")}. Set the Axcelerate agent ID on the agent record, then load the file again.
              </Notice>
            )}
            {result.problems && result.problems.length > 0 && (
              <Notice severity="warning" title="Rows with a problem">{result.problems.map((p) => `Row ${p.row}: ${p.problem}`).join(". ")}</Notice>
            )}
          </div>
        )}
      </Panel>
      <Panel>
        <h2>Recent loads</h2>
        {log === null ? <LoadingSpinner /> : (
          <DataTable label="Recent loads" head={["When", "By", "Rows", "Added", "Updated", "Skipped", "Result"]} isEmpty={log.length === 0} emptyText="Nothing has been loaded yet.">
            {log.map((l) => (
              <TableRow key={l.id}>
                <TableCell>{formatDateTime(l.started_at)}</TableCell>
                <TableCell>{l.run_by_name || "Scheduled"}</TableCell>
                <TableCell>{l.records}</TableCell>
                <TableCell>{l.inserted}</TableCell>
                <TableCell>{l.updated}</TableCell>
                <TableCell>{l.skipped}</TableCell>
                <TableCell><Badge tone={l.status === "failed" ? "danger" : "success"} label={l.status === "failed" ? "Failed" : "Done"} />{l.error && <div className="cell-sub">{l.error}</div>}</TableCell>
              </TableRow>
            ))}
          </DataTable>
        )}
      </Panel>
      <CustomSnackbar open={snackbar.open} message={snackbar.message} severity={snackbar.severity} onClose={() => setSnackbar((s) => ({ ...s, open: false }))} />
    </div>
  );
};

export default PortfolioImport;
