import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowBack } from "@mui/icons-material";

import "../styles/adminPages.css";
import CustomSnackbar from "./CustomSnackbar";
import LoadingSpinner from "./LoadingSpinner";
import { StatusBadge, formatDate, formatDateTime } from "./admin/shared";
import { getHomeRoute, ROLE_LABELS, normalizeRole } from "../../const/roles";
import { confirmMyMfa, disableMyMfa, getMyMfa, getMyProfile, newMyRecoveryCodes, startMyMfa, updateMyProfile } from "../../services/authService";
import { RecoveryCodes, SetupKey } from "./TwoStepParts";
import { listAgreements } from "../../services/agreementService";
import { Field, Btn, Notice, Panel } from "../ui";

const PHONE_OK = (v) => /^\+?[\d\s()-]+$/.test(v) && v.replace(/\D/g, "").length >= 8 && v.replace(/\D/g, "").length <= 15;

const Item = ({ label, children }) => (
  <div className="summary-item">
    <span>{label}</span>
    <strong>{children || "-"}</strong>
  </div>
);

// Turn two-step sign-in on or off, and get new recovery codes.
const TwoStepPanel = ({ showMessage, setBusy }) => {
  const token = () => localStorage.getItem("Token");
  const [status, setStatus] = useState(null);
  const [setup, setSetup] = useState(null);
  const [codes, setCodes] = useState(null);
  const [mode, setMode] = useState(""); // "" | "disable" | "recovery"
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");

  const load = useCallback(async () => {
    const res = await getMyMfa(token());
    if (res.success) setStatus(res.data);
  }, []);
  useEffect(() => { load(); }, [load]);

  const run = async (fn, onOk) => {
    setBusy(true);
    const res = await fn();
    setBusy(false);
    if (res.success) onOk(res.data); else showMessage(res.message || "That did not work. Check the code and try again.", "error");
  };
  const reset = () => { setMode(""); setCode(""); setPassword(""); setSetup(null); };

  const begin = () => run(() => startMyMfa(token()), (d) => { setSetup(d); setCode(""); });
  const confirm = (e) => { e.preventDefault(); run(() => confirmMyMfa(token(), code.trim()), (d) => { setCodes(d.recovery_codes); reset(); load(); showMessage("Two-step sign-in is on."); }); };
  const disable = (e) => { e.preventDefault(); run(() => disableMyMfa(token(), password, code.trim()), () => { reset(); setCodes(null); load(); showMessage("Two-step sign-in is off."); }); };
  const recovery = (e) => { e.preventDefault(); run(() => newMyRecoveryCodes(token(), code.trim()), (d) => { setCodes(d.recovery_codes); reset(); load(); }); };

  if (!status) return null;
  return (
    <Panel>
      <h2>Two-step sign-in</h2>
      <p className="admin-hint">
        {status.enabled
          ? `On${status.recovery_left !== undefined ? `. ${status.recovery_left} recovery code${status.recovery_left === 1 ? "" : "s"} left.` : "."}`
          : status.required ? "The college requires this for your account. Turn it on now." : "Add a 6-digit code from an authenticator app to your password for extra protection."}
      </p>
      {codes && <RecoveryCodes codes={codes} />}

      {!status.enabled && !setup && <div className="action-row" style={{ marginTop: 14 }}><Btn kind="primary" size="medium" onClick={begin}>Set up two-step sign-in</Btn></div>}
      {!status.enabled && setup && (
        <form noValidate onSubmit={confirm} className="dialog-form">
          <SetupKey setup={setup} />
          <Field id="mfa-code" label="6-digit code" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} />
          <div className="action-row">
            <Btn kind="primary" size="medium" type="submit" disabled={!code.trim()}>Turn on</Btn>
            <Btn onClick={reset}>Cancel</Btn>
          </div>
        </form>
      )}

      {status.enabled && !mode && (
        <div className="action-row" style={{ marginTop: 14 }}>
          <Btn onClick={() => setMode("recovery")}>New recovery codes</Btn>
          {!status.required && <Btn kind="danger" onClick={() => setMode("disable")}>Turn off</Btn>}
        </div>
      )}
      {status.enabled && status.required && !mode && <p className="admin-hint" style={{ marginTop: 12 }}>The college requires two-step sign-in for staff, so it cannot be turned off.</p>}
      {mode === "recovery" && (
        <form noValidate onSubmit={recovery} className="dialog-form">
          <Notice severity="info">Making new codes stops the old ones from working.</Notice>
          <Field id="mfa-code2" label="Code from your app" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} />
          <div className="action-row"><Btn kind="primary" size="medium" type="submit" disabled={!code.trim()}>Make new codes</Btn><Btn onClick={reset}>Cancel</Btn></div>
        </form>
      )}
      {mode === "disable" && (
        <form noValidate onSubmit={disable} className="dialog-form">
          <Field id="mfa-pw" label="Your password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <Field id="mfa-code3" label="Code from your app" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} />
          <div className="action-row"><Btn kind="danger" size="medium" type="submit" disabled={!code.trim() || !password}>Turn off</Btn><Btn onClick={reset}>Cancel</Btn></div>
        </form>
      )}
    </Panel>
  );
};

// Every signed-in user can see their own details here. Agents also see their agency and agreement.
const MyProfile = ({ role }) => {
  const [data, setData] = useState(null);
  const [agreement, setAgreement] = useState(null);
  const [form, setForm] = useState({ first_name: "", last_name: "", phone: "" });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "success" });
  const showMessage = (message, severity = "success") => setSnackbar({ open: true, message, severity });
  const handleClose = () => setSnackbar((prev) => ({ ...prev, open: false }));

  const load = useCallback(async () => {
    const res = await getMyProfile(localStorage.getItem("Token"));
    setLoading(false);
    if (!res.success) return showMessage(res.message || "Could not load your details.", "error");
    setData(res.data);
    const u = res.data.user;
    setForm({ first_name: u.first_name || "", last_name: u.last_name || "", phone: u.phone || "" });
    if (res.data.user.role === "agent") {
      const ag = await listAgreements({ limit: 1 });
      if (ag.success && Array.isArray(ag.data)) setAgreement(ag.data[0] || null);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const set = (key) => (e) => {
    setForm({ ...form, [key]: e.target.value });
    setErrors({ ...errors, [key]: undefined });
  };

  const save = async (e) => {
    e.preventDefault();
    const problems = {};
    if (!form.first_name.trim()) problems.first_name = "Enter your first name";
    if (!form.last_name.trim()) problems.last_name = "Enter your last name";
    if (form.phone.trim() && !PHONE_OK(form.phone.trim())) problems.phone = "Enter a valid phone number";
    if (Object.keys(problems).length) return setErrors(problems);

    const body = { first_name: form.first_name.trim(), last_name: form.last_name.trim() };
    if (form.phone.trim()) body.phone = form.phone.trim();

    setBusy(true);
    const res = await updateMyProfile(localStorage.getItem("Token"), body);
    setBusy(false);
    if (res.success) {
      showMessage("Your details have been saved.");
      window.dispatchEvent(new Event("profileUpdated")); // refreshes the name in the header
      load();
    } else {
      showMessage(res.message || "Could not save your details.", "error");
    }
  };

  const u = data?.user;
  const agent = data?.agent;
  const changed = u && (form.first_name !== (u.first_name || "") || form.last_name !== (u.last_name || "") || form.phone !== (u.phone || ""));

  return (
    <div className="admin-page">
      <Link to={getHomeRoute(role)} className="admin-back">
        <ArrowBack fontSize="small" /> Dashboard
      </Link>

      <div className="admin-head">
        <h1>My profile</h1>
        <p>{u ? `${ROLE_LABELS[normalizeRole(u.role)] || u.role} account` : " "}</p>
      </div>

      {!u ? (
        <div className="admin-panel admin-empty">{loading ? "Loading your details..." : "Your details could not be loaded."}</div>
      ) : (
        <div>
          <Panel>
            <h2>Account</h2>
            <div className="summary-grid">
              <Item label="Email">{u.email}</Item>
              <Item label="Member since">{formatDate(u.created_at)}</Item>
              <Item label="Last sign-in">{formatDateTime(u.last_login_at)}</Item>
            </div>
          </Panel>

          {agent && (
            <Panel>
              <h2>Agency</h2>
              <div className="summary-grid">
                <Item label="Agency">{agent.agency_name}</Item>
                <Item label="Business number">{agent.business_number}</Item>
                <Item label="Country">{agent.country}</Item>
                <Item label="Agreement">
                  {agreement ? <StatusBadge status={agreement.status} view="agent" /> : <StatusBadge status="none" view="agent" />}
                  {agreement?.expires_at && agreement.status === "active" && ` until ${formatDate(agreement.expires_at)}`}
                </Item>
              </div>
              <p className="admin-hint" style={{ marginTop: 12 }}>
                To change your agency details, please contact the college.
              </p>
              <div className="action-row" style={{ marginTop: 14 }}>
                <Btn component={Link}  to="/agent/agreement">My agreement</Btn>
              </div>
            </Panel>
          )}

          <Panel>
            <h2>Your details</h2>
            <form noValidate onSubmit={save} className="dialog-form">
              <Field id="pf-first" label="First name" autoComplete="given-name" value={form.first_name}
                inputProps={{ maxLength: 50 }} onChange={set("first_name")} error={errors.first_name} />
              <Field id="pf-last" label="Last name" autoComplete="family-name" value={form.last_name}
                inputProps={{ maxLength: 50 }} onChange={set("last_name")} error={errors.last_name} />
              <Field id="pf-phone" label="Phone" type="tel" autoComplete="tel" value={form.phone}
                onChange={set("phone")} error={errors.phone} />
              <div className="action-row">
                <Btn kind="primary" size="medium" type="submit"  disabled={busy || !changed}>Save changes</Btn>
              </div>
            </form>
          </Panel>

          <Panel>
            <h2>Password</h2>
            <p className="admin-hint">Change your password at any time. You will stay signed in on this device.</p>
            <div className="action-row" style={{ marginTop: 14 }}>
              <Btn component={Link}  to="/account/password">Change password</Btn>
            </div>
          </Panel>

          <TwoStepPanel showMessage={showMessage} setBusy={setBusy} />
        </div>
      )}

      <CustomSnackbar {...snackbar} onClose={handleClose} />
      <LoadingSpinner open={busy || loading} />
    </div>
  );
};

export default MyProfile;
