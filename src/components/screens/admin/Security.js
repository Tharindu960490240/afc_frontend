import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowBack } from "@mui/icons-material";

import "../../styles/adminPages.css";
import LoadingSpinner from "../LoadingSpinner";
import CustomSnackbar from "../CustomSnackbar";
import { getSecurity, setSecurityPolicy } from "../../../services/reportService";
import { getHomeRoute } from "../../../const/roles";
import { Badge, CheckField, Notice, Panel } from "../../ui";

const Row = ({ label, children }) => (
  <div style={{ display: "flex", justifyContent: "space-between", gap: 16, padding: "8px 0", borderBottom: "1px solid var(--border-color)", flexWrap: "wrap" }}>
    <span>{label}</span><strong>{children}</strong>
  </div>
);

// Admin only: upload scanning status, two-step sign-in policy and Microsoft sign-in.
const Security = ({ role }) => {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "success" });
  const showMessage = (message, severity = "success") => setSnackbar({ open: true, message, severity });

  const load = useCallback(async () => {
    const res = await getSecurity();
    if (res.success) setData(res.data);
    else { setData(false); showMessage(res.message || "Could not load the security settings.", "error"); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const change = (key) => async (e) => {
    const value = e.target.checked;
    setBusy(true);
    const res = await setSecurityPolicy({ [key]: value });
    setBusy(false);
    if (res.success) { showMessage("Saved."); load(); }
    else showMessage(res.message || "Could not save this change.", "error");
  };

  const v = data && data.virus;
  const m = data && data.mfa;
  const ms = data && data.microsoft;

  return (
    <div className="admin-page">
      <Link to={getHomeRoute(role)} className="admin-back"><ArrowBack fontSize="small" /> Dashboard</Link>
      <div className="admin-head">
        <h1>Security</h1>
        <p>How people sign in, and how uploaded files are checked.</p>
      </div>

      {data === null ? <LoadingSpinner /> : data === false ? <Notice severity="warning">The security settings could not be loaded.</Notice> : (
        <>
          <Panel>
            <h2>Two-step sign-in</h2>
            <p className="admin-hint">Staff enter a 6-digit code from an authenticator app after their password. Anyone can turn it on from My profile.</p>
            <div style={{ margin: "14px 0" }}>
              <Row label="Staff with two-step sign-in">{m.staff_with_mfa} of {m.staff_total}</Row>
              <Row label="Your own two-step sign-in">{m.you_enabled ? "On" : "Off"}</Row>
            </div>
            <CheckField label="Require two-step sign-in for all staff" checked={!!m.policy} onChange={change("mfa_required")} />
            {!m.you_enabled && !m.policy && (
              <p className="admin-hint" style={{ marginTop: 12 }}>To require it for everyone, first turn it on for yourself in <Link to="/account/profile">My profile</Link>.</p>
            )}
            <p className="admin-hint" style={{ marginTop: 12 }}>If a staff member loses their phone, use "Reset two-step" next to their name on the Users page.</p>
          </Panel>

          <Panel>
            <h2>Sign in with Microsoft</h2>
            <p className="admin-hint">Lets existing staff sign in with their college Microsoft 365 account. It never creates accounts. Microsoft's own sign-in checks (including its MFA) apply.</p>
            <div style={{ margin: "14px 0" }}>
              <Row label="Set up on the server">{ms.configured ? <Badge tone="success" label="Yes" /> : <Badge tone="warning" label="Not yet" />}</Row>
              <Row label="Switched on">{ms.enabled ? <Badge tone="success" label="On" /> : <Badge tone="neutral" label="Off" />}</Row>
            </div>
            <CheckField label="Allow staff to sign in with Microsoft" checked={!!ms.switched_on} onChange={change("microsoft_login")} disabled={!ms.configured} />
            {!ms.configured && (
              <Notice severity="info" sx={{ mt: 2 }}>This stays off until the college's Microsoft 365 administrator does the steps below and the developer adds the three values to the server.</Notice>
            )}
            <h3 style={{ marginTop: 20 }}>Steps for the Microsoft 365 administrator</h3>
            <ol style={{ paddingLeft: 20, display: "grid", gap: 8 }}>
              {ms.steps.map((s) => <li key={s}>{s}</li>)}
            </ol>
          </Panel>

          <Panel>
            <h2>Upload scanning</h2>
            <p className="admin-hint">Every file uploaded to the portal is checked before it is stored. Files that fail are rejected and logged in the audit log.</p>
            <div style={{ margin: "14px 0" }}>
              <Row label="Built-in checks">On (executables, macros, risky PDF content, zip bombs, EICAR test file)</Row>
              <Row label="ClamAV virus scanner">
                {!v.clamav_configured ? <Badge tone="neutral" label="Not connected" />
                  : v.clamav_reachable ? <Badge tone="success" label="Connected" />
                  : <Badge tone="danger" label="Unreachable" />}
              </Row>
              {v.clamav_version && <Row label="ClamAV version">{v.clamav_version}</Row>}
              <Row label="If the scanner is down">{v.fail_closed ? "Uploads are paused until it is back" : "Uploads continue unscanned"}</Row>
              <Row label="Files blocked in the last 30 days">{v.blocked_30_days}</Row>
              <Row label="Files checked">{v.files.checked} of {v.files.total}</Row>
              <Row label="Created by the portal">{v.files.made_here}</Row>
              <Row label="Uploaded before scanning began">{v.files.before_phase6}</Row>
            </div>
            {v.clamav_configured && !v.clamav_reachable && <Notice severity="error">The ClamAV scanner cannot be reached{v.error ? `: ${v.error}` : ""}.</Notice>}
          </Panel>
        </>
      )}
      <CustomSnackbar {...snackbar} onClose={() => setSnackbar((p) => ({ ...p, open: false }))} />
      <LoadingSpinner open={busy} />
    </div>
  );
};

export default Security;
