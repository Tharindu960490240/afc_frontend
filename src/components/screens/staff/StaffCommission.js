import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowBack } from "@mui/icons-material";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";

import "../../styles/adminPages.css";
import { FormDialog, formatDate, formatDateTime } from "../admin/shared";
import {
  approveInvoice, bonusFor, bonusHistory, bonusOverview, clawbackAction, clawbacks, commissionSettings, invoiceDetail, invoiceQueue, payInvoice, rejectInvoice,
  saveBonus, saveCommissionSettings, saveFacts,
} from "../../../services/phase78Service";
import { getHomeRoute } from "../../../const/roles";
import { ListTable } from "../admin/ListKit";
import { Badge, Btn, CheckField, DataTable, Field, Notice, TabbedPanel, TableCell, TableRow } from "../../ui";
import LoadingSpinner from "../LoadingSpinner";
import { RatesOverviewTab } from "./AgentRatesPanel";
import CustomSnackbar from "../CustomSnackbar";
import { CheckList, INVOICE_LABEL, INVOICE_TONE, money, todayIso } from "../phase78Shared";

const dateField = (props) => <Field type="date" InputLabelProps={{ shrink: true }} {...props} />;
const CLAW_TONE = { flagged: "warning", demanded: "danger", repaid: "success", waived: "neutral" };
const CLAW_LABEL = { flagged: "Needs a demand", demanded: "Demand sent", repaid: "Repaid", waived: "Waived" };
const FACT_ROLES = ["admin", "accounts", "director"];
const PAY_ROLES = ["admin", "accounts"];
const MANAGER_ROLES = ["admin", "director", "ceo"];

// Staff: commission invoices, clawbacks, bonus setup and the commission rules.
const StaffCommission = ({ role, user }) => {
  const [tab, setTab] = useState("invoices");
  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "success" });
  const showMessage = (message, severity = "success") => setSnackbar({ open: true, message, severity });
  const tabs = [
    { value: "invoices", label: "Invoices" },
    { value: "clawbacks", label: "Clawbacks" },
    { value: "rates", label: "Agent rates" },
    { value: "bonus", label: "Bonus" },
    ...(role === "admin" ? [{ value: "settings", label: "Rules and rates" }] : []),
  ];
  return (
    <div className="admin-page">
      <Link to={getHomeRoute(role)} className="admin-back"><ArrowBack fontSize="small" /> Dashboard</Link>
      <div className="admin-head">
        <h1>Commission</h1>
        <p>Check each agent invoice against the four eligibility rules, approve it, and record the payment after Accounts has paid it in Xero. The portal never pays anything by itself.</p>
      </div>
      <TabbedPanel label="Commission sections" value={tab} onChange={setTab} tabs={tabs}>
        <div style={{ marginTop: 16 }}>
          {tab === "invoices" && <InvoicesTab role={role} user={user} showMessage={showMessage} />}
          {tab === "clawbacks" && <ClawbacksTab role={role} showMessage={showMessage} />}
          {tab === "rates" && <RatesOverviewTab />}
          {tab === "bonus" && <BonusTab user={user} showMessage={showMessage} />}
          {tab === "settings" && <RulesTab showMessage={showMessage} />}
        </div>
      </TabbedPanel>
      <CustomSnackbar open={snackbar.open} message={snackbar.message} severity={snackbar.severity} onClose={() => setSnackbar((s) => ({ ...s, open: false }))} />
    </div>
  );
};

// ---------------------------------------------------------------- invoices
const InvoicesTab = ({ role, user, showMessage }) => {
  const [data, setData] = useState(null);
  const [detail, setDetail] = useState(null);
  const load = useCallback(async () => {
    const res = await invoiceQueue({});
    setData(res.success ? res.data : { invoices: [], totals: {}, error: res.message });
  }, []);
  useEffect(() => { load(); }, [load]);
  const rows = (data && data.invoices) || [];
  const totals = (data && data.totals) || {};
  const n = (f) => rows.filter(f).length;
  if (data === null) return <LoadingSpinner />;
  return (
    <>
      <p className="app-hint" style={{ margin: "0 0 12px" }}>{totals.open || 0} open ({money(totals.open_amount)}). {totals.overdue || 0} past the 42-day due date.</p>
      {data.error && <Notice severity="warning" style={{ marginBottom: 12 }}>{data.error}</Notice>}
      <ListTable bare label="Commission invoices" head={["Invoice", "Agent", "Student", "Amount", "Status", "Due", ""]} rows={rows} emptyText="No invoices yet."
        tabs={[
          { value: "open", label: `Open (${n((i) => ["submitted", "approved"].includes(i.status))})`, match: (i) => ["submitted", "approved"].includes(i.status) },
          { value: "paid", label: `Paid (${n((i) => i.status === "paid")})`, match: (i) => i.status === "paid" },
          { value: "closed", label: `Rejected or cancelled (${n((i) => ["rejected", "cancelled"].includes(i.status))})`, match: (i) => ["rejected", "cancelled"].includes(i.status) },
          { value: "all", label: "All" },
        ]}
        search={(i) => `${i.invoice_number} ${i.agent_name} ${i.student_name} ${i.coe_number || ""}`} searchPlaceholder="Agent, student, invoice or CoE number"
        filters={[{ key: "status", label: "Status", anyLabel: "Any status", options: Object.entries(INVOICE_LABEL).map(([value, label]) => ({ value, label })), match: (i, v) => i.status === v }]}
        renderRow={(i) => (
          <TableRow key={i.id}>
            <TableCell><strong>{i.invoice_number}</strong><div className="cell-sub">{formatDate(i.invoice_date)}</div></TableCell>
            <TableCell>{i.agent_name}</TableCell>
            <TableCell>{i.student_name}<div className="cell-sub">{i.course_type}</div></TableCell>
            <TableCell>{i.status === "submitted" ? `Claimed on ${money(i.tuition_claimed)}` : money(i.total_amount)}</TableCell>
            <TableCell><Badge tone={INVOICE_TONE[i.status]} label={INVOICE_LABEL[i.status] || i.status} />{i.overdue && <div className="cell-sub" style={{ color: "#c4161b" }}>Overdue</div>}</TableCell>
            <TableCell>{i.status === "paid" ? `Paid ${formatDate(i.paid_on)}` : formatDate(i.due_on)}</TableCell>
            <TableCell><Btn onClick={() => setDetail(i.id)}>Open</Btn></TableCell>
          </TableRow>
        )} />
      {detail && <InvoiceDialog id={detail} role={role} user={user} onClose={() => setDetail(null)} onChanged={load} showMessage={showMessage} />}
    </>
  );
};

const InvoiceDialog = ({ id, role, user, onClose, onChanged, showMessage }) => {
  const [inv, setInv] = useState(null);
  const [busy, setBusy] = useState(false);
  const [facts, setFacts] = useState({});
  const [override, setOverride] = useState("");
  const [reject, setReject] = useState(null);
  const [pay, setPay] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const res = await invoiceDetail(id);
    if (!res.success) { showMessage(res.message || "Could not open the invoice.", "error"); return onClose(); }
    setInv(res.data);
    const f = res.data.facts || {};
    setFacts({ attendance_confirmed: !!f.attendance_confirmed_on, tuition_received: f.tuition_received ?? "", tuition_received_on: f.tuition_received_on || "", refunded_amount: f.refunded_amount || 0, refunded_on: f.refunded_on || "", location_override: f.location_override || "" });
  }, [id, onClose, showMessage]);
  useEffect(() => { load(); }, [load]);

  const act = async (call, ok) => {
    setBusy(true); setError("");
    const res = await call();
    setBusy(false);
    if (res.success) { showMessage(ok); await load(); onChanged(); return true; }
    setError(res.message || "That did not work.");
    return false;
  };
  const canFacts = FACT_ROLES.includes(role);
  const saveF = () => act(() => saveFacts(inv.application_id, {
    attendance_confirmed: !!facts.attendance_confirmed,
    tuition_received: facts.tuition_received === "" ? null : Number(facts.tuition_received),
    tuition_received_on: facts.tuition_received_on || null,
    refunded_amount: Number(facts.refunded_amount || 0),
    refunded_on: facts.refunded_on || null,
    location_override: facts.location_override || null,
  }), "Saved.");

  const checks = (inv && ((inv.now && inv.now.checks) || inv.checks)) || [];
  const failing = checks.some((c) => c.result !== "pass");
  const transferBlock = checks.some((c) => c.key === "transfer" && c.result === "fail");
  const isManager = MANAGER_ROLES.includes(role);
  const ownBonus = inv && inv.bonus_authorised_by && user && Number(inv.bonus_authorised_by) === Number(user.id);
  const now = inv && inv.now;

  return (
    <Dialog open onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>{inv ? `Invoice ${inv.invoice_number}` : "Invoice"}</DialogTitle>
      <DialogContent>
        {!inv ? <LoadingSpinner /> : (
          <div style={{ display: "grid", gap: 20, paddingTop: 6 }}>
            <div>
              <Badge tone={INVOICE_TONE[inv.status]} label={INVOICE_LABEL[inv.status] || inv.status} /> {inv.agent_name}, {inv.student_name} ({inv.coe_number || "no CoE number"})
              <p className="app-hint" style={{ margin: "6px 0 0" }}>Claimed on {money(inv.tuition_claimed)} on {formatDate(inv.invoice_date)}. Payment due {formatDate(inv.due_on)}.</p>
            </div>
            {error && <Notice severity="error">{error}</Notice>}
            <div><strong>Eligibility checks</strong><div style={{ marginTop: 10 }}><CheckList checks={checks} /></div></div>
            {now && (
              <div><strong>Commission</strong>
                <p style={{ margin: "6px 0 0", fontSize: 14 }}>Base {money(now.base)}{Number(now.bonus) > 0 ? ` + bonus ${money(now.bonus)}` : ""} = <strong>{money(now.total)}</strong></p>
                {now.bonus_note && <p className="app-hint" style={{ margin: "4px 0 0" }}>{now.bonus_note}</p>}
              </div>
            )}
            {inv.status === "approved" || inv.status === "paid" ? (
              <p style={{ margin: 0, fontSize: 14 }}>Approved for <strong>{money(inv.total_amount)}</strong>.{inv.override_reason ? ` Manager override: ${inv.override_reason}` : ""}</p>
            ) : null}
            {canFacts && ["submitted", "approved", "paid"].includes(inv.status) && (
              <div>
                <strong>What AFC has confirmed for this student</strong>
                <p className="app-hint" style={{ margin: "4px 0 12px" }}>Until the student system is connected, enter these by hand from Axcelerate and Xero.</p>
                <div style={{ display: "grid", gap: 16 }}>
                  <CheckField label="4 weeks of satisfactory attendance confirmed" checked={!!facts.attendance_confirmed} onChange={(e) => setFacts((f) => ({ ...f, attendance_confirmed: e.target.checked }))} />
                  <Field label="Tuition fee received (AUD)" type="number" value={facts.tuition_received} onChange={(e) => setFacts((f) => ({ ...f, tuition_received: e.target.value }))} />
                  {dateField({ label: "Date received", value: facts.tuition_received_on, onChange: (e) => setFacts((f) => ({ ...f, tuition_received_on: e.target.value })) })}
                  <Field label="Refunded to the student (AUD)" type="number" value={facts.refunded_amount} onChange={(e) => setFacts((f) => ({ ...f, refunded_amount: e.target.value }))}
                    helper="If this is entered after commission was paid, a clawback is created." />
                  <Field label="Onshore or offshore (VET only)" options={[{ value: "", label: "Use what the application says" }, { value: "onshore", label: "Onshore" }, { value: "offshore", label: "Offshore" }]}
                    value={facts.location_override || ""} onChange={(e) => setFacts((f) => ({ ...f, location_override: e.target.value }))} helper="Decides which of the agent's rates applies." />
                  {dateField({ label: "Date refunded", value: facts.refunded_on, onChange: (e) => setFacts((f) => ({ ...f, refunded_on: e.target.value })) })}
                </div>
                <div className="action-row" style={{ marginTop: 16 }}><Btn onClick={saveF} disabled={busy}>Save confirmed facts</Btn></div>
              </div>
            )}
            {inv.clawbacks && inv.clawbacks.length > 0 && <Notice severity="warning">A refund after payment created a clawback. See the Clawbacks tab.</Notice>}
            {inv.status === "submitted" && (
              <div>
                {transferBlock && <Notice severity="error">This student started with another provider after the cut-off date. No commission is payable and this cannot be overridden. Reject the invoice.</Notice>}
                {ownBonus && <Notice severity="warning">You set this agent's bonus, so someone else must approve this invoice.</Notice>}
                {failing && !transferBlock && (
                  <div style={{ marginTop: 12 }}>
                    <Notice severity="warning" style={{ marginBottom: 12 }}>One or more checks are not met. {isManager ? "You can approve it as a manager if you give the reason." : "A Director, the CEO or an administrator must approve it."}</Notice>
                    {isManager && <Field label="Reason for approving anyway" multiline rows={2} value={override} onChange={(e) => setOverride(e.target.value)} />}
                  </div>
                )}
              </div>
            )}
            {inv.payments && inv.payments.length > 0 && (
              <div><strong>Payments</strong>{inv.payments.map((p, i) => <p key={i} style={{ margin: "6px 0 0", fontSize: 14 }}>{money(p.amount)} on {formatDate(p.paid_on)} {p.reference ? `(${p.reference})` : ""}</p>)}</div>
            )}
          </div>
        )}
      </DialogContent>
      <DialogActions>
        <Btn onClick={onClose}>Close</Btn>
        {inv && inv.status === "submitted" && <Btn kind="danger" disabled={busy} onClick={() => setReject({ reason: "" })}>Reject</Btn>}
        {inv && inv.status === "submitted" && !transferBlock && !ownBonus && (
          <Btn kind="primary" disabled={busy || (failing && !isManager)} onClick={() => act(() => approveInvoice(id, failing ? { override_reason: override } : {}), "Approved. Accounts has been told.")}>Approve</Btn>
        )}
        {inv && inv.status === "approved" && PAY_ROLES.includes(role) && <Btn kind="primary" disabled={busy} onClick={() => setPay({ paid_on: todayIso(), amount: inv.total_amount, reference: "" })}>Record payment</Btn>}
      </DialogActions>
      <FormDialog open={!!reject} title="Reject this invoice" submitLabel="Reject invoice" danger onCancel={() => setReject(null)}
        onSubmit={async () => { if (!reject.reason.trim()) return setReject({ ...reject, error: "Please give a reason" }); if (await act(() => rejectInvoice(id, reject.reason.trim()), "Rejected. The agent was told.")) setReject(null); }}
        intro="The agent will be told why and can send a new invoice.">
        <Field label="Reason" multiline rows={3} value={reject ? reject.reason : ""} error={reject && reject.error} onChange={(e) => setReject({ ...reject, reason: e.target.value, error: "" })} />
      </FormDialog>
      <FormDialog open={!!pay} title="Record payment" submitLabel="Save payment" onCancel={() => setPay(null)}
        onSubmit={async () => { if (await act(() => payInvoice(id, { paid_on: pay.paid_on, amount: Number(pay.amount), reference: pay.reference || undefined }), "Payment recorded.")) setPay(null); }}
        intro="Record this after Accounts has paid the agent in Xero. The portal does not send any money.">
        {pay && <>
          {dateField({ label: "Date paid", value: pay.paid_on, onChange: (e) => setPay({ ...pay, paid_on: e.target.value }) })}
          <Field label="Amount paid (AUD)" type="number" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} />
          <Field label="Xero reference (optional)" value={pay.reference} onChange={(e) => setPay({ ...pay, reference: e.target.value })} />
        </>}
      </FormDialog>
    </Dialog>
  );
};

// ---------------------------------------------------------------- clawbacks
const ClawbacksTab = ({ role, showMessage }) => {
    const [rows, setRows] = useState(null);
  const [dialog, setDialog] = useState(null); // { kind, row, form }
  const load = useCallback(async () => { const res = await clawbacks(); setRows(res.success ? res.data : []); }, []);
  useEffect(() => { load(); }, [load]);
  const canAct = ["admin", "accounts", "director", "ceo"].includes(role);
  const canWaive = ["admin", "director", "ceo"].includes(role);
  const run = async () => {
    const { kind, row, form } = dialog;
    const body = kind === "demand" ? { claw_amount: form.amount ? Number(form.amount) : undefined, text: form.text || undefined }
      : kind === "repaid" ? { repaid_on: form.date, repaid_amount: Number(form.amount) } : { reason: form.reason };
    const res = await clawbackAction(row.id, kind, body);
    if (res.success) { showMessage("Saved."); setDialog(null); load(); } else showMessage(res.message || "Could not save.", "error");
  };
  const set = (k) => (e) => setDialog((d) => ({ ...d, form: { ...d.form, [k]: e.target.value } }));
  const n = (st) => (rows || []).filter((c) => st.includes(c.status)).length;
  return (
    <>
      <Notice severity="info" style={{ marginBottom: 16 }}>When a student is refunded after commission was paid, the amount is flagged here. Send the demand letter: the agent has 10 business days to repay.</Notice>
      {rows === null ? <LoadingSpinner /> : (
        <ListTable bare label="Clawbacks" head={["Agent", "Student and invoice", "Refund", "To repay", "Status", ""]} rows={rows} emptyText="No clawbacks."
          tabs={[
            { value: "todo", label: `Needs action (${n(["flagged", "demanded"])})`, match: (c) => ["flagged", "demanded"].includes(c.status) },
            { value: "done", label: `Repaid or waived (${n(["repaid", "waived"])})`, match: (c) => ["repaid", "waived"].includes(c.status) },
            { value: "all", label: "All" },
          ]}
          search={(c) => `${c.agent_name} ${c.student_name} ${c.invoice_number}`} searchPlaceholder="Agent, student or invoice"
          renderRow={(c) => (
            <TableRow key={c.id}>
              <TableCell>{c.agent_name}</TableCell>
              <TableCell>{c.student_name}<div className="cell-sub">{c.invoice_number}, paid {money(c.total_amount)}</div></TableCell>
              <TableCell>{money(c.refund_amount)}<div className="cell-sub">{formatDate(c.refund_on)}</div></TableCell>
              <TableCell>{money(c.claw_amount)}{c.repay_by && <div className="cell-sub">Repay by {formatDate(c.repay_by)}</div>}</TableCell>
              <TableCell><Badge tone={CLAW_TONE[c.status]} label={CLAW_LABEL[c.status]} /></TableCell>
              <TableCell>
                {canAct && c.status === "flagged" && <Btn kind="primary" onClick={() => setDialog({ kind: "demand", row: c, form: { amount: c.claw_amount, text: "" } })}>Send demand</Btn>}
                {canAct && c.status === "demanded" && <Btn onClick={() => setDialog({ kind: "repaid", row: c, form: { date: todayIso(), amount: c.claw_amount } })}>Record repayment</Btn>}
                {canWaive && ["flagged", "demanded"].includes(c.status) && <Btn kind="ghost" onClick={() => setDialog({ kind: "waive", row: c, form: { reason: "" } })}>Waive</Btn>}
              </TableCell>
            </TableRow>
          )} />
      )}
      <FormDialog open={!!dialog} title={dialog ? { demand: "Send demand letter", repaid: "Record repayment", waive: "Waive this clawback" }[dialog.kind] : ""} submitLabel="Save" danger={dialog && dialog.kind === "waive"}
        onCancel={() => setDialog(null)} onSubmit={run} intro={dialog && dialog.kind === "demand" ? "The agent is emailed the demand and the repayment date." : ""}>
        {dialog && dialog.kind === "demand" && <>
          <Field label="Amount to repay (AUD)" type="number" value={dialog.form.amount} onChange={set("amount")} />
          <Field label="Extra wording for the letter (optional)" multiline rows={3} value={dialog.form.text} onChange={set("text")} />
        </>}
        {dialog && dialog.kind === "repaid" && <>
          {dateField({ label: "Date repaid", value: dialog.form.date, onChange: set("date") })}
          <Field label="Amount repaid (AUD)" type="number" value={dialog.form.amount} onChange={set("amount")} />
        </>}
        {dialog && dialog.kind === "waive" && <Field label="Reason" multiline rows={3} value={dialog.form.reason} onChange={set("reason")} />}
      </FormDialog>
    </>
  );
};

// ---------------------------------------------------------------- bonus
const BonusTab = ({ user, showMessage }) => {
  const [rows, setRows] = useState(null);
  const [edit, setEdit] = useState(null);
  const [history, setHistory] = useState(null);
  const authorised = !!(user && user.is_authorised_staff);
  const load = useCallback(async () => { const res = await bonusOverview(); setRows(res.success ? res.data : []); }, []);
  useEffect(() => { load(); }, [load]);
  const openEdit = async (r) => {
    const res = await bonusFor(r.agent_id);
    const b = res.success ? res.data : {};
    setEdit({ agent: r, errors: {}, form: { enabled: !!b.enabled, bonus_type: b.bonus_type || "percentage", bonus_value: b.bonus_value ?? "", effective_date: b.effective_date || todayIso(), expiry_date: b.expiry_date || "", notes: b.notes || "" } });
  };
  const openHistory = async (r) => { const res = await bonusHistory(r.agent_id); setHistory({ agent: r, rows: res.success ? res.data : [] }); };
  const set = (k) => (e) => setEdit((d) => ({ ...d, form: { ...d.form, [k]: e.target.value } }));
  const save = async () => {
    const f = edit.form;
    const errors = {};
    if (f.enabled) {
      if (!(Number(f.bonus_value) > 0)) errors.bonus_value = "Enter an amount above zero";
      if (f.bonus_type === "percentage" && Number(f.bonus_value) > 100) errors.bonus_value = "A percentage cannot be above 100";
      if (!f.effective_date) errors.effective_date = "Choose a start date";
      if (!f.expiry_date) errors.expiry_date = "Choose an end date. A bonus is always temporary.";
    }
    if (Object.keys(errors).length) return setEdit({ ...edit, errors });
    const res = await saveBonus(edit.agent.agent_id, { enabled: !!f.enabled, bonus_type: f.bonus_type, bonus_value: Number(f.bonus_value || 0), effective_date: f.effective_date || null, expiry_date: f.expiry_date || null, notes: f.notes || undefined });
    if (res.success) { showMessage("Bonus saved and logged."); setEdit(null); load(); } else showMessage(res.message || "Could not save the bonus.", "error");
  };
  return (
    <>
      <Notice severity={authorised ? "info" : "warning"} style={{ marginBottom: 16 }}>
        {authorised
          ? "A bonus is off by default. It is temporary, and applies only to a newly enrolled student on a course of 12 months or longer, once per student. Every change is logged and cannot be edited."
          : "Only AFC Authorised Staff can set or change a bonus. You can see what is set. Ask the CEO or an administrator if you need this permission."}
      </Notice>
      {rows === null ? <LoadingSpinner /> : (
        <ListTable bare label="Agent bonuses" head={["Agent", "Bonus", "Dates", ""]} rows={rows} emptyText="No current agents."
          tabs={[{ value: "all", label: `All agents (${rows.length})` }, { value: "on", label: `Bonus on (${rows.filter((r) => r.enabled).length})`, match: (r) => r.enabled }]}
          search={(r) => r.legal_name} searchPlaceholder="Agent name"
          renderRow={(r) => (
            <TableRow key={r.agent_id}>
              <TableCell><strong>{r.legal_name}</strong></TableCell>
              <TableCell>{r.enabled ? <><Badge tone="success" label="On" /> {r.bonus_type === "percentage" ? `${Number(r.bonus_value)}%` : money(r.bonus_value)}</> : <Badge tone="neutral" label="Off" />}</TableCell>
              <TableCell>{r.enabled ? `${formatDate(r.effective_date)} to ${formatDate(r.expiry_date)}` : "-"}</TableCell>
              <TableCell>
                {authorised && <Btn onClick={() => openEdit(r)}>Set bonus</Btn>}
                <Btn kind="ghost" onClick={() => openHistory(r)}>History</Btn>
              </TableCell>
            </TableRow>
          )} />
      )}
      <FormDialog open={!!edit} title={edit ? `Bonus for ${edit.agent.legal_name}` : ""} submitLabel="Save bonus" onCancel={() => setEdit(null)} onSubmit={save}>
        {edit && <>
          <CheckField label="Bonus is on for this agent" checked={!!edit.form.enabled} onChange={(e) => setEdit((d) => ({ ...d, form: { ...d.form, enabled: e.target.checked } }))} />
          <Field label="Type" value={edit.form.bonus_type} onChange={set("bonus_type")} options={[{ value: "percentage", label: "Percentage of tuition received" }, { value: "flat", label: "Flat amount per student" }]} />
          <Field label={edit.form.bonus_type === "percentage" ? "Percentage" : "Amount (AUD)"} type="number" value={edit.form.bonus_value} onChange={set("bonus_value")} error={edit.errors.bonus_value} />
          {dateField({ label: "Starts", value: edit.form.effective_date, onChange: set("effective_date"), error: edit.errors.effective_date })}
          {dateField({ label: "Ends", value: edit.form.expiry_date, onChange: set("expiry_date"), error: edit.errors.expiry_date })}
          <Field label="Note (optional)" multiline rows={2} value={edit.form.notes} onChange={set("notes")} />
        </>}
      </FormDialog>
      <Dialog open={!!history} onClose={() => setHistory(null)} maxWidth="md" fullWidth>
        <DialogTitle>{history ? `Bonus history: ${history.agent.legal_name}` : ""}</DialogTitle>
        <DialogContent>
          {history && <DataTable label="Bonus history" head={["When", "Who", "Change"]} isEmpty={history.rows.length === 0} emptyText="Nothing has been set for this agent.">
            {history.rows.map((h) => (
              <TableRow key={h.id}>
                <TableCell>{formatDateTime(h.changed_at)}</TableCell>
                <TableCell>{h.changed_by_name || "-"}</TableCell>
                <TableCell>{h.after && h.after.enabled ? `On: ${h.after.bonus_type === "percentage" ? `${Number(h.after.bonus_value)}%` : money(h.after.bonus_value)}, ${formatDate(h.after.effective_date)} to ${formatDate(h.after.expiry_date)}` : "Turned off"}{h.after && h.after.notes ? ` (${h.after.notes})` : ""}</TableCell>
              </TableRow>
            ))}
          </DataTable>}
        </DialogContent>
        <DialogActions><Btn onClick={() => setHistory(null)}>Close</Btn></DialogActions>
      </Dialog>
    </>
  );
};
// ---------------------------------------------------------------- rules and rates (admin)
const FIELDS = [
  ["vet_pct", "Standard onshore VET rate (%)", "number"], ["elicos_pct", "Standard ELICOS rate (%)", "number"], ["offshore_pct", "Standard offshore rate (%), leave empty until AFC decides", "number"], ["min_attendance_pct", "Satisfactory attendance (%)", "number"],
  ["attendance_weeks", "Weeks of attendance before commission", "number"], ["pay_within_days", "Days AFC has to pay", "number"], ["accounts_alert_day", "Day to alert Accounts", "number"],
  ["clawback_business_days", "Business days to repay a clawback", "number"], ["bonus_min_weeks", "Bonus: minimum course length (weeks)", "number"], ["transfer_cutoff", "Transfer cut-off date", "date"],
];
const RulesTab = ({ showMessage }) => {
  const [form, setForm] = useState(null);
  useEffect(() => { commissionSettings().then((r) => setForm(r.success ? r.data : {})); }, []);
  const save = async () => {
    const body = {};
    FIELDS.forEach(([k, , type]) => { if (form[k] !== undefined && form[k] !== "" && form[k] !== null) body[k] = type === "number" ? Number(form[k]) : form[k]; });
    if (form.offshore_pct === "" || form.offshore_pct === null || form.offshore_pct === undefined) body.offshore_pct = null;
    body.invoice_note = form.invoice_note || ""; body.clawback_text = form.clawback_text || "";
    const res = await saveCommissionSettings(body);
    if (res.success) { showMessage("Saved."); setForm(res.data); } else showMessage(res.message || "Could not save.", "error");
  };
  if (!form) return <LoadingSpinner />;
  return (
    <>
      <Notice severity="info" style={{ marginBottom: 16 }}>The three rates here are AFC's standard rates. They are used for an agent who has no rate of their own for that type of student. Set an agent's own rates, which can change over time, under Agent rates or on the agent record (Commission rates tab). Changing a standard rate affects only invoices sent after the change.</Notice>
      <div style={{ display: "grid", gap: 16, maxWidth: 560 }}>
        {FIELDS.map(([k, label, type]) => <Field key={k} label={label} type={type} InputLabelProps={type === "date" ? { shrink: true } : undefined} value={form[k] ?? ""} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />)}
        <Field label="Note shown to agents on the invoice page" multiline rows={2} value={form.invoice_note || ""} onChange={(e) => setForm({ ...form, invoice_note: e.target.value })} />
        <Field label="Wording added to a clawback demand letter" multiline rows={3} value={form.clawback_text || ""} onChange={(e) => setForm({ ...form, clawback_text: e.target.value })} />
      </div>
      <div className="action-row"><Btn kind="primary" onClick={save}>Save rules</Btn></div>
    </>
  );
};

export default StaffCommission;
