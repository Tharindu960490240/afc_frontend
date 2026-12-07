import React, { useCallback, useEffect, useState } from "react";

import { ConfirmDialog, FormDialog, formatDate, formatDateTime } from "../admin/shared";
import {
  agentEnquiries, agentTerminations, approveTermination, giveNotice, sendEnquiry, setAxcelerateId, studentsAsAgent, terminationConfig, withdrawTermination,
} from "../../../services/phase78Service";
import { Badge, Btn, DataTable, Field, Notice, Panel, TableCell, TableRow } from "../../ui";
import LoadingSpinner from "../LoadingSpinner";
import { FlagBadge, todayIso } from "../phase78Shared";

const ENQUIRY_ROLES = ["admin", "director", "ceo", "marketing_officer", "compliance"];
const NOTICE_ROLES = ["admin", "ceo", "director", "marketing_officer"];
const IMMEDIATE_ROLES = ["admin", "ceo"];
const LIVE = ["onboarding", "active", "under_review"];

// What this agent sees on My students (so staff can answer "why is my student missing?").
export const StudentsPreviewPanel = ({ agent, role, showMessage }) => {
  const [data, setData] = useState(null);
  const [ref, setRef] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const r = await studentsAsAgent(agent.id);
    setData(r.success ? r.data : { students: [], error: r.message });
    if (r.success) setRef((r.data.agent && r.data.agent.axcelerate_agent_id) || "");
  }, [agent.id]);
  useEffect(() => { load(); }, [load]);
  const canSet = ["admin", "director", "coe_admin", "compliance"].includes(role);
  const save = async () => {
    setBusy(true);
    const res = await setAxcelerateId(agent.id, ref.trim());
    setBusy(false);
    if (res.success) { showMessage("Saved."); load(); } else showMessage(res.message || "Could not save.", "error");
  };
  if (!data) return <LoadingSpinner />;
  return (
    <>
      <Panel>
        <h2>Axcelerate agent ID</h2>
        <p className="admin-hint">The student list is matched to this agent by the ID Axcelerate uses for them.</p>
        <div style={{ display: "flex", gap: 12, alignItems: "flex-start", flexWrap: "wrap", marginTop: 12 }}>
          <Field label="Axcelerate agent ID" value={ref} onChange={(e) => setRef(e.target.value)} disabled={!canSet} fullWidth={false} sx={{ minWidth: 260 }} />
          {canSet && <Btn kind="primary" onClick={save} disabled={busy}>Save</Btn>}
        </div>
      </Panel>
      <Panel>
        <h2>Students shown to this agent</h2>
        <p className="admin-hint">This is exactly what {agent.legal_name} sees. Personal details are never shown to agents.</p>
        {data.error && <Notice severity="warning">{data.error}</Notice>}
        <DataTable label="Students shown to this agent" head={["Student", "Course", "Campus", "CoE", "Status", "Attendance"]} isEmpty={data.students.length === 0} emptyText="No students have been loaded for this agent.">
          {data.students.map((s) => (
            <TableRow key={s.id}>
              <TableCell><strong>{s.first_name} {s.last_name}</strong>{!s.is_current && <div className="cell-sub">Past student</div>}</TableCell>
              <TableCell>{s.course_name || "-"}</TableCell>
              <TableCell>{s.campus || "-"}</TableCell>
              <TableCell>{s.coe_start ? `${formatDate(s.coe_start)} to ${formatDate(s.coe_end)}` : "-"}</TableCell>
              <TableCell>{s.enrolment_status || "-"}</TableCell>
              <TableCell><FlagBadge flag={s.attendance_flag} /></TableCell>
            </TableRow>
          ))}
        </DataTable>
      </Panel>
    </>
  );
};

const TERM_TONE = { pending: "warning", completed: "danger", withdrawn: "neutral" };
const TERM_LABEL = { pending: "Pending", completed: "Ended", withdrawn: "Withdrawn" };

// Monitoring enquiry and ending the agreement.
export const LifecyclePanel = ({ agent, role, user, showMessage, onChanged }) => {
  const [enq, setEnq] = useState(null);
  const [terms, setTerms] = useState(null);
  const [cfg, setCfg] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [form, setForm] = useState({});
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [a, b, c] = await Promise.all([agentEnquiries(agent.id), agentTerminations(agent.id), terminationConfig()]);
    setEnq(a.success ? a.data : []); setTerms(b.success ? b.data : []); setCfg(c.success ? c.data : {});
  }, [agent.id]);
  useEffect(() => { load(); }, [load]);

  const open = (name, initial = {}) => { setForm(initial); setErrors({}); setDialog(name); };
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const run = async (call, ok) => {
    setBusy(true);
    const res = await call();
    setBusy(false);
    if (res.success) { setDialog(null); showMessage(ok); await load(); if (onChanged) onChanged(); }
    else { setErrors(res.errors || {}); showMessage(res.message || "That did not work.", "error"); }
  };

  const pending = (terms || []).find((t) => t.status === "pending");
  const waiting = (enq || []).find((e) => !e.responded_at);
  const live = LIVE.includes(agent.status);
  const noticeDays = (cfg && cfg.notice_working_days) || 10;
  const grounds = (cfg && cfg.grounds) || {};
  const submitNotice = () => {
    if (!form.reason || !form.reason.trim()) return setErrors({ reason: "Please give a reason" });
    if (form.kind === "immediate" && !form.grounds) return setErrors({ grounds: "Choose the ground" });
    run(() => giveNotice(agent.id, { kind: form.kind, given_by: form.given_by, reason: form.reason.trim(), grounds: form.kind === "immediate" ? form.grounds : undefined, notice_given_on: form.notice_given_on || undefined }),
      form.kind === "immediate" ? (IMMEDIATE_ROLES.includes(role) ? "The agreement was ended and the agent's access stopped." : "Sent to the CEO for approval.") : "Notice recorded. The agent was told.");
  };

  if (enq === null || terms === null) return <LoadingSpinner />;
  return (
    <>
      <Panel>
        <h2>Monitoring enquiry</h2>
        <p className="admin-hint">AFC monitors each agent every 6 months. Send the standard questions here and the agent answers in the portal.</p>
        {waiting && <Notice severity="info" style={{ margin: "12px 0" }}>An enquiry sent {formatDateTime(waiting.sent_at)} is waiting for an answer (due {formatDate(waiting.due_on)}).</Notice>}
        {ENQUIRY_ROLES.includes(role) && live && !waiting && <div className="action-row"><Btn kind="primary" disabled={busy} onClick={() => run(() => sendEnquiry(agent.id), "Enquiry sent to the agent.")}>Send monitoring enquiry</Btn></div>}
        {enq.filter((e) => e.responded_at).map((e) => (
          <div key={e.id} style={{ marginTop: 16 }}>
            <strong>Answered {formatDateTime(e.responded_at)}</strong>
            {(e.answers || []).map((a) => <p key={a.id} style={{ margin: "8px 0 0", fontSize: 14 }}>{a.text}<br /><span className="app-hint">{a.answer}</span></p>)}
          </div>
        ))}
      </Panel>

      <Panel>
        <h2>Ending the agreement</h2>
        <p className="admin-hint">A standard termination gives {noticeDays} working days' written notice, and the agent keeps access until then. An immediate termination needs the CEO and stops the agent's sign-in at once. Records are kept for 7 years.</p>
        {pending && (
          <Notice severity="warning" style={{ margin: "12px 0" }} title={pending.kind === "immediate" ? "Immediate termination waiting for the CEO" : `Notice given. The agreement ends on ${formatDate(pending.notice_ends_on)}`}>
            {pending.kind === "immediate" && !pending.approved_by ? "It takes effect as soon as the CEO or an administrator approves it." : `${Math.max(0, Number(pending.days_left || 0))} days left. `}Reason: {pending.reason}
            <div className="action-row">
              {IMMEDIATE_ROLES.includes(role) && pending.kind === "immediate" && !pending.approved_by && String(pending.requested_by) !== String(user && user.id) &&
                <Btn kind="dangerSolid" disabled={busy} onClick={() => open("approve", { id: pending.id })}>Approve and end now</Btn>}
              {NOTICE_ROLES.includes(role) && <Btn disabled={busy} onClick={() => open("withdraw", { id: pending.id, reason: "" })}>Withdraw</Btn>}
            </div>
          </Notice>
        )}
        {!pending && live && NOTICE_ROLES.includes(role) && (
          <div className="action-row">
            <Btn kind="danger" onClick={() => open("notice", { kind: "standard", given_by: "afc", reason: "", notice_given_on: todayIso() })}>Give notice</Btn>
            <Btn kind="dangerSolid" onClick={() => open("notice", { kind: "immediate", given_by: "afc", reason: "", grounds: "" })}>Immediate termination</Btn>
          </div>
        )}
        {!live && !pending && <p className="app-hint">This agent's status is {agent.status}, so there is nothing to end.</p>}
        {terms.filter((t) => t.status !== "pending").length > 0 && (
          <div style={{ marginTop: 16 }}>
            <DataTable label="Past notices" head={["Date", "Kind", "Given by", "Reason", "Status"]} isEmpty={false}>
              {terms.filter((t) => t.status !== "pending").map((t) => (
                <TableRow key={t.id}>
                  <TableCell>{formatDate(t.notice_given_on)}</TableCell>
                  <TableCell>{t.kind === "immediate" ? "Immediate" : "Standard notice"}{t.grounds && <div className="cell-sub">{grounds[t.grounds] || t.grounds}</div>}</TableCell>
                  <TableCell>{t.given_by === "agent" ? "The agent" : "AFC"}</TableCell>
                  <TableCell>{t.reason}</TableCell>
                  <TableCell><Badge tone={TERM_TONE[t.status]} label={TERM_LABEL[t.status]} /></TableCell>
                </TableRow>
              ))}
            </DataTable>
          </div>
        )}
      </Panel>

      <FormDialog open={dialog === "notice"} danger title={form.kind === "immediate" ? "Immediate termination" : "Give notice of termination"} submitLabel={busy ? "Saving..." : form.kind === "immediate" ? "End the agreement" : "Give notice"}
        onCancel={() => setDialog(null)} onSubmit={submitNotice}
        intro={form.kind === "immediate"
          ? (IMMEDIATE_ROLES.includes(role) ? "This stops the agent's sign-in straight away and cannot be undone." : "This will be sent to the CEO. It only takes effect when the CEO approves it.")
          : `The agent is emailed a letter and keeps access for ${noticeDays} working days.`}>
        <Field label="Who is ending the agreement?" value={form.given_by || "afc"} onChange={set("given_by")} options={[{ value: "afc", label: "AFC" }, { value: "agent", label: "The agent" }]} />
        {form.kind === "immediate" && <Field label="Ground" value={form.grounds || ""} onChange={set("grounds")} error={errors.grounds} options={[{ value: "", label: "Choose a ground" }, ...Object.entries(grounds).map(([value, label]) => ({ value, label }))]} />}
        {form.kind === "standard" && <Field label="Notice given on" type="date" InputLabelProps={{ shrink: true }} value={form.notice_given_on || ""} onChange={set("notice_given_on")} />}
        <Field label="Reason" multiline rows={3} value={form.reason || ""} onChange={set("reason")} error={errors.reason} />
      </FormDialog>
      <ConfirmDialog open={dialog === "approve"} danger title="End this agreement now?" text="The agent's sign-in stops at once, PRISMS and ASQAnet update tasks are created, and the agent is emailed. This cannot be undone."
        confirmLabel="Approve and end now" onCancel={() => setDialog(null)} onConfirm={() => run(() => approveTermination(form.id), "The agreement was ended.")} />
      <FormDialog open={dialog === "withdraw"} title="Withdraw this notice" submitLabel="Withdraw notice" onCancel={() => setDialog(null)}
        onSubmit={() => (form.reason || "").trim() ? run(() => withdrawTermination(form.id, form.reason.trim()), "The notice was withdrawn.") : setErrors({ reason: "Please give a reason" })}>
        <Field label="Reason" multiline rows={3} value={form.reason || ""} onChange={set("reason")} error={errors.reason} />
      </FormDialog>
    </>
  );
};
