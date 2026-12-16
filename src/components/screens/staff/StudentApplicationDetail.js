import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowBack } from "@mui/icons-material";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";

import "../../styles/adminPages.css";
import LoadingSpinner from "../LoadingSpinner";
import CustomSnackbar from "../CustomSnackbar";
import { FormDialog, formatDate, formatDateTime } from "../admin/shared";
import { FilePick } from "./DueDiligencePanel";
import { MAX_FILE_MB, fileToPayload } from "../../../services/comsService";
import {
  acceptAllDocuments, addNote, confirmPayment, downloadApplicationDocument, listNotes, downloadLetterVersion, downloadOutput, letterHistory, issueLetter, issueVoe, prepareLetter, recordCoe, recordDecision, reviseLetter, saveLetter, requestInfo, reviewDocument, staffApplication, startReview, withdrawApplication,
} from "../../../services/studentApplicationService";
import { STATUS } from "../agent/StudentApplications";
import { STEPS, getIn } from "../agent/studentFormSteps";
import { dueLabel } from "./StudentApplicationQueue";
import { Badge, Btn, Field, Notice, Panel, TabBar } from "../../ui";

const DOC_TONE = { received: "warning", accepted: "success", needs_update: "danger", missing: "neutral" };
const DOC_LABEL = { received: "To check", accepted: "Accepted", needs_update: "Needs updating", missing: "Not uploaded" };

// What the agent answered, shown as plain question and answer lines.
const show = (fd, value, app) => {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (fd.type === "campus") return app.campus_name;
  if (fd.type === "course") return `${app.course_code || ""} ${app.course_name || ""}${app.course_specialisation ? ` (${app.course_specialisation})` : ""}`.trim();
  if (fd.type === "date") return formatDate(value);
  if (fd.type === "multi") { const o = fd.options || []; return (Array.isArray(value) ? value : []).map((v) => (o.find((x) => x.value === v) || { label: v }).label).join("; ") || null; }
  if (fd.type === "quals") return (Array.isArray(value) ? value : []).map((r) => [r.name, r.institution, r.year, r.country].filter(Boolean).join(", ")).filter(Boolean).join(" | ") || null;
  if (fd.type === "select") return ((fd.options || []).find((o) => String(o.value) === String(value)) || { label: value }).label;
  return String(value);
};

const Answers = ({ app }) => {
  const [part, setPart] = useState(STEPS[0].key);
  const tabs = [...STEPS.map((st) => ({ value: st.key, label: st.title })), { value: "declaration", label: "Declaration" }];
  const step = STEPS.find((st) => st.key === part);
  return (
    <>
      <TabBar label="Student details sections" value={part} onChange={setPart} tabs={tabs} />
      <div style={{ marginTop: 16 }}>
        {step && (
          <dl className="dd-answers">
            {step.fields.filter((f) => !f.h).map((f) => {
              const value = show(f, getIn(app.data[f.s] || {}, f.f), app);
              return value ? <div key={`${f.s}.${f.f}`}><dt>{f.label}</dt><dd>{value}</dd></div> : null;
            })}
          </dl>
        )}
        {part === "declaration" && (
          <dl className="dd-answers">
            <div><dt>Student's name on the declaration</dt><dd>{(app.data.declaration || {}).student_name || "-"}</dd></div>
            <div><dt>Date signed</dt><dd>{(app.data.declaration || {}).date ? formatDate(app.data.declaration.date) : "-"}</dd></div>
            <div><dt>Statements ticked</dt><dd>{((app.data.declaration || {}).items || []).filter(Boolean).length}</dd></div>
            <div><dt>Documents received by the agent on</dt><dd>{(app.data.confirmations || {}).docs_received_on ? formatDate(app.data.confirmations.docs_received_on) : "-"}</dd></div>
            <div><dt>Pre-enrolment pack sent</dt><dd>{(app.data.confirmations || {}).pre_enrolment_sent ? "Confirmed" : "No"}</dd></div>
            <div><dt>Agent did not sign for the student</dt><dd>{(app.data.confirmations || {}).agent_not_signed ? "Confirmed" : "No"}</dd></div>
          </dl>
        )}
      </div>
    </>
  );
};

// One submitted student application: the answers, the documents, and what staff can do about it.
const StudentApplicationDetail = ({ role }) => {
  const [tab, setTab] = useState(null);
  const { id } = useParams();
  const [app, setApp] = useState(null);
  const [dialog, setDialog] = useState(null); // info | decision | withdraw | doc
  const [form, setForm] = useState({});
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "success" });
  const showMessage = (message, severity = "success") => setSnackbar({ open: true, message, severity });

  const [versions, setVersions] = useState([]);
  const [notes, setNotes] = useState([]);
  const [noteText, setNoteText] = useState("");
  const load = useCallback(async () => {
    const res = await staffApplication(id);
    if (res.success) setApp(res.data); else showMessage(res.message || "Could not open the application.", "error");
  }, [id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { listNotes(id).then((r) => { if (r.success) setNotes(r.data); }); }, [id]);
  const letterId = app && app.letter ? app.letter.id : null;
  const letterState = app && app.letter ? app.letter.status : null;
  useEffect(() => {
    if (!letterId) { setVersions([]); return; }
    letterHistory(id).then((r) => { if (r.success) setVersions(r.data); });
  }, [id, letterId, letterState]);

  const close = () => { setDialog(null); setForm({}); setErrors({}); };
  const run = async (call, ok) => {
    setBusy(true);
    const res = await call();
    setBusy(false);
    if (res.success) { setApp(res.data); close(); showMessage(ok); return; }
    if (res.errors) setErrors(res.errors);
    showMessage(res.message || "Could not do that.", "error");
  };

  const act = async (call, ok) => {
    setBusy(true);
    const res = await call();
    setBusy(false);
    if (res.success) { setApp(res.data); showMessage(ok); } else showMessage((res.errors && Object.values(res.errors)[0]) || res.message || "Could not do that.", "error");
  };

  if (!app) return <div className="admin-page"><LoadingSpinner /></div>;
  const st = STATUS[app.status] || { label: app.status, tone: "neutral" };
  const due = dueLabel(app);
  const name = [app.student_given_names, app.student_surname].filter(Boolean).join(" ");
  const attention = [
    app.late_submission && "The agent submitted this more than 24 hours after receiving the documents (Education Agent Agreement).",
    app.needs_transfer_review && "The student may be inside 12 months of a principal course with another provider. Check release before offering (National Code Standard 7).",
    ...(app.english_check || []).map((m) => `English: ${m} Check the English Comparison Table and ask for other evidence if needed.`),
    app.wants_credit && "The student wants to apply for credit transfer or RPL. Ask the agent for the Credit Transfer / RPL form.",
  ].filter(Boolean);

  const det = form.details || {};
  const setDet = (patch) => setForm((f) => ({ ...f, details: { ...(f.details || {}), ...patch } }));
  const setRow = (i, patch) => setForm((f) => ({ ...f, schedule: f.schedule.map((r, n) => (n === i ? { ...r, ...patch } : r)) }));
  const addRow = () => setForm((f) => ({ ...f, schedule: [...(f.schedule || []), { due: "", tuition: "", material: 0 }] }));
  const money = (v) => `$${Number(v || 0).toLocaleString("en-AU")}`;
  const tuitionSum = (form.schedule || []).reduce((a, r) => a + Number(r.tuition || 0), 0);
  const splitEvenly = () => setForm((f) => {
    const rows = f.schedule || [];
    if (!rows.length) return f;
    const total = Math.round(Number(f.tuition_fee || 0) * 100);
    const each = Math.floor(total / rows.length);
    return { ...f, schedule: rows.map((r, i) => ({ ...r, tuition: (i === 0 ? total - each * (rows.length - 1) : each) / 100, material: i === 0 ? Number(f.material_fee || 0) : 0 })) };
  });

  const submitDialog = () => {
    if (dialog === "info") return run(() => requestInfo(id, (form.note || "").trim()), "The agent has been asked and emailed.");
    if (dialog === "decision") return run(() => recordDecision(id, { decision: form.decision, reason: (form.reason || "").trim() || undefined }), "Decision recorded and the agent emailed.");
    if (dialog === "withdraw") return run(() => withdrawApplication(id, (form.reason || "").trim()), "Application withdrawn.");
    if (dialog === "doc") return run(() => reviewDocument(id, form.doc.id, { status: "needs_update", note: (form.note || "").trim() }), "Marked as needing an update.");
    if (dialog === "letter") return run(() => saveLetter(id, { body: form.body, tuition_fee: form.tuition_fee, material_fee: form.material_fee, enrolment_fee: form.enrolment_fee, details: form.details, schedule: (form.schedule || []).length ? form.schedule.map((r, i) => ({ due: i === 0 ? null : r.due, tuition: r.tuition === "" ? 0 : r.tuition, material: r.material === "" ? 0 : r.material })) : undefined }), "Draft saved.");
    if (dialog === "revise") return run(() => reviseLetter(id, (form.reason || "").trim()), "The letter is back to a draft. The old version is kept in the history.");
    if (dialog === "payment") return run(() => confirmPayment(id, (form.note || "").trim()), "Payment confirmed. The CoE Administrator has been told.");
    if (dialog === "coe") return coe();
    if (dialog === "voe") return run(() => issueVoe(id, (form.student_id || "").trim()), "Verification of Enrolment issued and the agent told.");
    return null;
  };
  const coe = async () => {
    if (form.file && form.file.size > MAX_FILE_MB * 1024 * 1024) return setErrors({ file: `The file is too large. The limit is ${MAX_FILE_MB} MB.` });
    const payload = { coe_number: (form.coe_number || "").trim(), issued_on: form.issued_on };
    if (form.file) payload.file = await fileToPayload(form.file);
    return run(() => recordCoe(id, payload), "CoE recorded and the agent told.");
  };

  const hasLetterTab = !!(app.letter || app.can_prepare_letter || app.payment || app.coe);
  const curTab = tab || (hasLetterTab && ["decision_made", "coe_issued"].includes(app.status) ? "letter" : "documents");
  const tabShown = (k) => (k === "letter" && !hasLetterTab ? false : curTab === k || (curTab === "letter" && !hasLetterTab && k === "documents"));

  return (
    <div className="admin-page">
      <Link to="/coms/applications" className="admin-back"><ArrowBack fontSize="small" /> Student applications</Link>
      <div className="admin-head">
        <h1>{name}</h1>
        <div className="record-head">
          <Badge tone={st.tone} label={st.label} />
          {due && <Badge tone={due.tone} label={due.text} />}
          <span className="cell-sub">{app.ref_no} · {app.course_code} {app.course_name}{app.course_specialisation ? ` (${app.course_specialisation})` : ""} · {app.campus_name} · starts {app.commencement_date ? formatDate(app.commencement_date) : "-"}</span>
        </div>
        <p className="cell-sub" style={{ margin: "6px 0 0" }}>
          Submitted by {app.agent ? <Link to={`/coms/agents/${app.agent.id}`}>{app.agent.legal_name}</Link> : app.agent_name}{app.submitted_at ? ` on ${formatDateTime(app.submitted_at)}` : ""}.
          {app.assessment_due ? ` Assessment due ${formatDate(app.assessment_due)}.` : ""}
        </p>
      </div>

      {(app.duplicates || []).length > 0 && (
        <Notice severity="error" sx={{ mb: 1 }}>
          This student may already have an application. Check before going further:
          <ul style={{ margin: "4px 0 0 18px", padding: 0 }}>
            {app.duplicates.map((d) => (
              <li key={d.id}>
                <Link to={`/coms/applications/${d.id}`}>{d.ref_no || "Draft"}</Link> · {d.student} · {d.same_agent ? "same agent" : `from ${d.agent_name}`} · {(STATUS[d.status] || { label: d.status }).label} · same {d.matched_on === "passport" ? "passport number" : "name and date of birth"}
              </li>
            ))}
          </ul>
        </Notice>
      )}
      {attention.map((t) => <Notice key={t} severity="warning" sx={{ mb: 1 }}>{t}</Notice>)}
      {app.decision && <Notice severity={app.decision === "not_offered" ? "info" : "success"} sx={{ mb: 1 }}>{app.decision === "offer" ? "Decision: approved. An offer will be made." : app.decision === "alternate_offer" ? `Decision: alternate offer. ${app.decision_reason || ""}` : `Decision: rejected. ${app.decision_reason || ""}`}</Notice>}

      {app.can_assess && (
        <Panel>
          <h2>Actions</h2>
          <div className="action-row">
            {app.status === "received" && <Btn kind="primary" disabled={busy} onClick={() => run(() => startReview(id), "Review started.")}>Start review</Btn>}
            <Btn onClick={() => { setForm({}); setDialog("info"); }}>Ask the agent for more</Btn>
            <Btn kind="primary" onClick={() => { setForm({ decision: "offer" }); setDialog("decision"); }}>Record the decision</Btn>
            <Btn kind="danger" onClick={() => { setForm({}); setDialog("withdraw"); }}>Withdraw</Btn>
          </div>
        </Panel>
      )}
      {!app.can_assess && !["decision_made", "coe_issued", "withdrawn"].includes(app.status) && app.status !== "info_requested" && (
        <Notice severity="info" sx={{ mb: 2 }}>You can read this application. Only Admissions, the Director and the Administrator can assess it.</Notice>
      )}
      {app.status === "info_requested" && <Notice severity="info" sx={{ mb: 2 }}>Waiting for the agent to reply. It comes back to review when they submit again.</Notice>}


      {(() => {
        const hasLetter = !!(app.letter || app.can_prepare_letter || app.payment || app.coe);
        const docWait = (app.documents || []).filter((d) => d.status === "received").length;
        const tabs = [
          { value: "documents", label: `Documents${docWait ? ` (${docWait} to check)` : ""}` },
          ...(hasLetter ? [{ value: "letter", label: "Letter, payment and CoE" }] : []),
          { value: "answers", label: "Student details" },
          { value: "notes", label: `Notes${notes.length ? ` (${notes.length})` : ""}` },
          { value: "history", label: "History" },
        ];
        const first = hasLetter && ["decision_made", "coe_issued"].includes(app.status) ? "letter" : "documents";
        const cur = tabs.some((t) => t.value === tab) ? tab : first;
        return <Panel className="record-tabs"><TabBar label="Application sections" value={cur} onChange={setTab} tabs={tabs} /></Panel>;
      })()}

      {tabShown("letter") && (app.letter || app.can_prepare_letter || app.payment || app.coe) && (
        <Panel style={{ marginBottom: 16 }}>
          <h2 style={{ marginTop: 0 }}>Letter of Offer, payment and CoE</h2>
          {versions.length > 1 && (
            <details style={{ marginBottom: 8 }}>
              <summary style={{ cursor: "pointer" }}>Letter history ({versions.length} versions)</summary>
              <ul className="dd-list">
                {versions.map((v) => (
                  <li key={v.id}>
                    <span style={{ flex: 1 }}>
                      <strong>Version {v.version}</strong>
                      <small>
                        {v.status === "issued" ? `Issued ${formatDateTime(v.issued_at)} by ${v.issued_by_name}` : v.status === "draft" ? `Draft prepared by ${v.prepared_by_name}` : `Issued ${v.issued_at ? formatDateTime(v.issued_at) : "-"}, withdrawn ${formatDateTime(v.withdrawn_at)} by ${v.withdrawn_by_name || "staff"}${v.withdrawn_reason ? `: ${v.withdrawn_reason}` : ""}`}
                      </small>
                    </span>
                    <Badge tone={v.status === "issued" ? "success" : v.status === "draft" ? "neutral" : "warning"} label={v.status === "superseded" ? "Withdrawn" : v.status === "issued" ? "Issued" : "Draft"} />
                    {v.file_id && <Btn onClick={() => downloadLetterVersion(id, v.id, `Letter of Offer v${v.version}.pdf`)}>Open PDF</Btn>}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {app.letter && app.letter.status === "draft" && (app.letter_warnings || []).length > 0 && (
            <Notice severity="warning" sx={{ mb: 1 }}>
              Please check before issuing:
              <ul style={{ margin: "4px 0 0 18px", padding: 0 }}>{app.letter_warnings.map((w) => <li key={w}>{w}</li>)}</ul>
            </Notice>
          )}
          {!app.letters_confirmed && <Notice severity="warning" sx={{ mb: 1 }}>The letter wording has not been confirmed by an administrator yet, so nothing can be issued. It is on the Application settings screen.</Notice>}
          <ul className="dd-list">
            <li>
              <span style={{ flex: 1 }}>
                <strong>Letter of Offer</strong>
                <small>{app.letter ? `Version ${app.letter.version} · ${app.letter.status === "issued" ? `issued ${formatDateTime(app.letter.issued_at)} by ${app.letter.issued_by_name}` : `draft prepared by ${app.letter.prepared_by_name}`}` : "Not prepared yet"}</small>
              </span>
              <Badge tone={app.letter ? (app.letter.status === "issued" ? "success" : "warning") : "neutral"} label={app.letter ? (app.letter.status === "issued" ? "Issued" : "Draft") : "Not started"} />
              {app.can_prepare_letter && <Btn kind="primary" disabled={busy} onClick={() => act(() => prepareLetter(id), "Draft prepared.")}>Prepare the letter</Btn>}
              {app.can_edit_letter && <Btn onClick={() => { setErrors({}); setForm({ body: app.letter.body, tuition_fee: app.letter.tuition_fee ?? "", material_fee: app.letter.material_fee ?? "", enrolment_fee: app.letter.enrolment_fee ?? "", details: { ...(app.letter.details || {}) }, schedule: (app.letter.schedule || []).map((r) => ({ ...r, due: r.due || "" })) }); setDialog("letter"); }}>Edit the draft</Btn>}
              {app.can_issue_letter && <Btn kind="primary" disabled={busy} onClick={() => act(() => issueLetter(id), "Letter issued and the agent told.")}>Approve and issue</Btn>}
              {app.letter && app.letter.status === "issued" && <Btn onClick={() => downloadOutput(id, "letter", "Letter of Offer.pdf")}>Open PDF</Btn>}
              {app.can_revise_letter && <Btn kind="danger" disabled={busy} onClick={() => { setForm({}); setDialog("revise"); }}>Revise</Btn>}
            </li>
            <li>
              <span style={{ flex: 1 }}><strong>Payment</strong><small>{app.payment ? `Confirmed ${formatDateTime(app.payment.at)}${app.payment.note ? `: ${app.payment.note}` : ""}` : "Accounts confirm when the student's payment is received"}</small></span>
              <Badge tone={app.payment ? "success" : "neutral"} label={app.payment ? "Confirmed" : "Waiting"} />
              {app.can_confirm_payment && <Btn kind="primary" onClick={() => { setForm({}); setDialog("payment"); }}>Confirm payment</Btn>}
            </li>
            {app.document_rule && app.document_rule.document === "voe" && !app.coe && !app.voe && <li><Notice severity="info">{app.document_rule.reason}</Notice></li>}
            <li>
              <span style={{ flex: 1 }}><strong>Confirmation of Enrolment</strong><small>{app.coe ? `${app.coe.number}, issued ${formatDate(app.coe.issued_on)}` : "Issued in PRISMS by the CoE Administrator, then recorded here"}</small></span>
              <Badge tone={app.coe ? "success" : "neutral"} label={app.coe ? "Recorded" : "Waiting"} />
              {app.can_record_coe && <Btn kind="primary" onClick={() => { setForm({ issued_on: new Date().toLocaleDateString("en-CA") }); setDialog("coe"); }}>Record the CoE</Btn>}
              {app.coe && app.coe.has_file && <Btn onClick={() => downloadOutput(id, "coe", "CoE.pdf")}>Open file</Btn>}
            </li>
            <li>
              <span style={{ flex: 1 }}><strong>Verification of Enrolment</strong><small>{app.voe ? `Issued ${formatDateTime(app.voe.at)}` : "Issued instead of a CoE, for a student who does not need a CoE"}</small></span>
              <Badge tone={app.voe ? "success" : "neutral"} label={app.voe ? "Issued" : "Waiting"} />
              {app.can_issue_voe && <Btn kind="primary" disabled={busy} onClick={() => { setErrors({}); setForm({}); setDialog("voe"); }}>Issue a VoE instead</Btn>}
              {app.voe && <Btn onClick={() => downloadOutput(id, "voe", "Verification of Enrolment.pdf")}>Open PDF</Btn>}
            </li>
          </ul>
        </Panel>
      )}

      {tabShown("documents") && <Panel>
        <h2 style={{ marginTop: 0 }}>Documents</h2>
        {app.can_review_docs && app.documents.some((d) => d.status === "received") && (
          <div style={{ marginBottom: 8 }}>
            <Btn kind="primary" disabled={busy} onClick={() => act(() => acceptAllDocuments(id), "All waiting documents accepted.")}>Accept every document waiting to be checked</Btn>
          </div>
        )}
        <ul className="dd-list">
          {app.required_documents.map((r) => {
            const d = app.documents.filter((x) => x.kind === r.kind).pop();
            return (
              <li key={r.kind}>
                <span style={{ flex: 1 }}>
                  <strong>{r.label}</strong>
                  {d && <small>{d.original_name} · {formatDate(d.created_at)}</small>}
                  {d && d.review_note && <small>{d.review_note}</small>}
                </span>
                <Badge tone={DOC_TONE[r.status]} label={DOC_LABEL[r.status]} />
                {d && <Btn onClick={() => downloadApplicationDocument(id, d.id, d.original_name)}>Open</Btn>}
                {d && app.can_review_docs && d.status !== "accepted" && <Btn disabled={busy} onClick={() => run(() => reviewDocument(id, d.id, { status: "accepted" }), "Accepted.")}>Accept</Btn>}
                {d && app.can_review_docs && d.status !== "needs_update" && <Btn kind="danger" onClick={() => { setForm({ doc: d }); setDialog("doc"); }}>Needs update</Btn>}
              </li>
            );
          })}
          {app.documents.filter((d) => !app.required_documents.some((r) => r.kind === d.kind)).map((d) => (
            <li key={d.id}>
              <span style={{ flex: 1 }}><strong>{d.label || d.kind}</strong><small>{d.original_name} · {formatDate(d.created_at)}</small></span>
              <Badge tone={DOC_TONE[d.status]} label={DOC_LABEL[d.status]} />
              <Btn onClick={() => downloadApplicationDocument(id, d.id, d.original_name)}>Open</Btn>
            </li>
          ))}
        </ul>
      </Panel>}

      {tabShown("answers") && <Panel>
        <h2 style={{ marginTop: 0, marginBottom: 12 }}>What the agent entered</h2>
        <Answers app={app} />
      </Panel>}

      {tabShown("notes") && <Panel style={{ marginBottom: 16 }}>
        <h2 style={{ marginTop: 0 }}>Staff notes</h2>
        <p className="app-hint">Only AFC staff can see these. The agent never does.</p>
        <Field label="Add a note" multiline rows={2} value={noteText} inputProps={{ maxLength: 3000 }} onChange={(e) => setNoteText(e.target.value)} />
        <div style={{ display: "flex", justifyContent: "flex-end", margin: "6px 0 8px" }}>
          <Btn kind="primary" disabled={busy || noteText.trim().length < 2} onClick={async () => {
            setBusy(true);
            const res = await addNote(id, noteText.trim());
            setBusy(false);
            if (res.success) { setNotes(res.data); setNoteText(""); showMessage("Note added."); } else showMessage((res.errors && Object.values(res.errors)[0]) || res.message || "Could not add the note.", "error");
          }}>Add note</Btn>
        </div>
        {notes.length === 0 ? <p className="app-hint">No notes yet.</p> : (
          <ul className="dd-list">
            {notes.map((n) => (
              <li key={n.id}><span style={{ flex: 1 }}><strong>{n.author}</strong><small>{formatDateTime(n.created_at)}</small><span style={{ display: "block", whiteSpace: "pre-wrap" }}>{n.body}</span></span></li>
            ))}
          </ul>
        )}
      </Panel>}
      {tabShown("history") && <Panel>
        <h2 style={{ marginTop: 0 }}>History</h2>
        <ul className="dd-list">
          {app.history.map((h) => (
            <li key={h.id}>
              <span style={{ flex: 1 }}>
                <strong>{(STATUS[h.to_status] || { label: h.to_status }).label}</strong>
                <small>{h.actor_name || "System"}{h.note ? `: ${h.note}` : ""}</small>
              </span>
              <small>{formatDateTime(h.created_at)}</small>
            </li>
          ))}
        </ul>
      </Panel>}

      <FormDialog open={dialog === "info"} title="Ask the agent for more" intro="The agent is emailed and can change the application and submit it again. The 5-day clock keeps running from the original date." submitLabel={busy ? "Sending..." : "Send to the agent"} onSubmit={submitDialog} onCancel={close}>
        <Field label="What do you need?" multiline rows={4} value={form.note || ""} error={errors.note} inputProps={{ maxLength: 3000 }} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} />
      </FormDialog>
      <FormDialog open={dialog === "decision"} title="Record the decision" intro="The agent is emailed. If you offer a place, the Letter of Offer is prepared next." submitLabel={busy ? "Saving..." : "Record decision"} onSubmit={submitDialog} onCancel={close}>
        <Field label="Decision" value={form.decision || "offer"} options={[{ value: "offer", label: "Approve: offer a place" }, { value: "alternate_offer", label: "Alternate offer: a different course or campus" }, { value: "not_offered", label: "Reject: do not offer a place" }]} error={errors.decision} onChange={(e) => setForm((f) => ({ ...f, decision: e.target.value }))} />
        <Field label={form.decision === "not_offered" ? "Reason (the agent sees this)" : form.decision === "alternate_offer" ? "What is offered instead (the agent sees this)" : "Note (optional)"} multiline rows={3} value={form.reason || ""} error={errors.reason} inputProps={{ maxLength: 3000 }} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} />
      </FormDialog>
      <FormDialog open={dialog === "withdraw"} title="Withdraw the application" intro="Use this when the student or agent withdraws it. It cannot be undone." danger submitLabel="Withdraw" onSubmit={submitDialog} onCancel={close}>
        <Field label="Reason" multiline rows={3} value={form.reason || ""} error={errors.reason} inputProps={{ maxLength: 1000 }} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} />
      </FormDialog>
      <FormDialog open={dialog === "revise"} title="Withdraw the issued letter" intro="The issued letter is kept in the history and a new draft is made from it. The agent cannot open the old letter until a new one is issued." danger submitLabel="Withdraw and revise" onSubmit={submitDialog} onCancel={close}>
        <Field label="Why is it being revised?" multiline rows={3} value={form.reason || ""} error={errors.reason} inputProps={{ maxLength: 500 }} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} />
      </FormDialog>
      <FormDialog open={dialog === "doc"} title="This document needs updating" intro="Say what is wrong. The agent sees it when you ask for more information." submitLabel="Save" onSubmit={submitDialog} onCancel={close}>
        <Field label="What needs to change?" multiline rows={3} value={form.note || ""} error={errors.note} inputProps={{ maxLength: 1000 }} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} />
      </FormDialog>

      <Dialog open={dialog === "letter"} onClose={close} maxWidth="md" fullWidth>
        <form noValidate onSubmit={(e) => { e.preventDefault(); submitDialog(); }}>
          <DialogTitle>Edit the Letter of Offer</DialogTitle>
          <DialogContent>
            <div className="field-grid" style={{ paddingTop: 6 }}>
              <Field label="Tuition fee (AUD)" type="number" value={form.tuition_fee ?? ""} error={errors.tuition_fee} onChange={(e) => setForm((f) => ({ ...f, tuition_fee: e.target.value }))} />
              <Field label="Material and placement fee (AUD)" type="number" value={form.material_fee ?? ""} error={errors.material_fee} onChange={(e) => setForm((f) => ({ ...f, material_fee: e.target.value }))} />
              <Field label="Enrolment fee (AUD)" type="number" value={form.enrolment_fee ?? ""} error={errors.enrolment_fee} onChange={(e) => setForm((f) => ({ ...f, enrolment_fee: e.target.value }))} />
            </div>

            <h3 style={{ margin: "18px 0 6px" }}>Course details on the agreement</h3>
            <div className="field-grid">
              <Field label="Start date" type="date" InputLabelProps={{ shrink: true }} value={det.start_date || ""} error={errors["details.start_date"]} onChange={(e) => setDet({ start_date: e.target.value })} />
              <Field label="End date" type="date" InputLabelProps={{ shrink: true }} value={det.end_date || ""} error={errors["details.end_date"]} onChange={(e) => setDet({ end_date: e.target.value })} />
              <Field label="Total duration (weeks)" type="number" value={det.total_weeks ?? ""} onChange={(e) => setDet({ total_weeks: e.target.value })} />
              <Field label="Tuition weeks" type="number" value={det.tuition_weeks ?? ""} onChange={(e) => setDet({ tuition_weeks: e.target.value })} />
              <Field label="Holiday breaks (weeks)" type="number" value={det.holiday_weeks ?? ""} onChange={(e) => setDet({ holiday_weeks: e.target.value })} />
              <Field label="Scheduled weekly hours" type="number" value={det.weekly_hours ?? ""} onChange={(e) => setDet({ weekly_hours: e.target.value })} />
              <Field label="Study mode" value={det.study_mode || ""} inputProps={{ maxLength: 200 }} onChange={(e) => setDet({ study_mode: e.target.value })} />
              <Field label="Study location" value={det.study_location || ""} inputProps={{ maxLength: 300 }} onChange={(e) => setDet({ study_location: e.target.value })} />
              <Field label="Other special notes (one per line, for example the vocational placement)" wide multiline rows={3} value={det.notes || ""} inputProps={{ maxLength: 1500 }} onChange={(e) => setDet({ notes: e.target.value })} />
            </div>

            <h3 style={{ margin: "18px 0 6px" }}>Payment schedule</h3>
            <p className="app-hint" style={{ margin: "0 0 8px" }}>
              The first payment is due now and also carries the enrolment fee and the material fee. The tuition below must add up to the tuition fee ({money(tuitionSum)} of {money(form.tuition_fee)}).
            </p>
            {(form.schedule || []).map((r, i) => (
              <div key={i} style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr 1fr 90px", gap: 12, alignItems: "center", marginBottom: 10 }}>
                <Field label={i === 0 ? "Payment 1 (due now)" : `Payment ${i + 1} due`} type="date" InputLabelProps={{ shrink: true }} disabled={i === 0} value={i === 0 ? "" : r.due || ""} onChange={(e) => setRow(i, { due: e.target.value })} />
                <Field label="Tuition (AUD)" type="number" value={r.tuition ?? ""} onChange={(e) => setRow(i, { tuition: e.target.value })} />
                <Field label="Material (AUD)" type="number" value={r.material ?? ""} onChange={(e) => setRow(i, { material: e.target.value })} />
                <div>{i > 0 && <Btn kind="danger" onClick={() => setForm((f) => ({ ...f, schedule: f.schedule.filter((x, n) => n !== i) }))}>Remove</Btn>}</div>
              </div>
            ))}
            {errors.schedule && <div className="admin-hint" style={{ color: "#b3261e", marginBottom: 8 }}>{errors.schedule}</div>}
            <div className="action-row" style={{ marginTop: 4 }}>
              <Btn onClick={addRow}>Add a payment</Btn>
              <Btn onClick={splitEvenly}>Split the fees evenly</Btn>
            </div>

            <h3 style={{ margin: "18px 0 6px" }}>Covering letter</h3>
            <div className="field-grid">
              <Field label="Letter text" wide multiline rows={14} value={form.body || ""} error={errors.body} inputProps={{ maxLength: 10000 }} helper="The student's details, fees, schedule and terms are added to the PDF after this letter." onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))} />
            </div>
          </DialogContent>
          <DialogActions><Btn onClick={close}>Cancel</Btn><Btn type="submit" kind="primary">Save draft</Btn></DialogActions>
        </form>
      </Dialog>
      <FormDialog open={dialog === "payment"} title="Confirm payment" intro="Confirm that the student's payment has been received. The CoE Administrator is told to issue the CoE." submitLabel="Confirm payment" onSubmit={submitDialog} onCancel={close}>
        <Field label="Note (for example the receipt number)" value={form.note || ""} error={errors.note} inputProps={{ maxLength: 500 }} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} />
      </FormDialog>
      <FormDialog open={dialog === "coe"} title="Record the CoE" intro="Issue the CoE in PRISMS first, then record its number here. The agent is emailed." submitLabel="Record CoE" onSubmit={submitDialog} onCancel={close}>
        <Field label="CoE number" value={form.coe_number || ""} error={errors.coe_number} inputProps={{ maxLength: 20 }} onChange={(e) => setForm((f) => ({ ...f, coe_number: e.target.value }))} />
        <Field label="Date issued" type="date" InputLabelProps={{ shrink: true }} value={form.issued_on || ""} error={errors.issued_on} onChange={(e) => setForm((f) => ({ ...f, issued_on: e.target.value }))} />
        <FilePick id="coe-file" label="PRISMS confirmation (optional)" file={form.file} error={errors.file} onChange={(f) => setForm((x) => ({ ...x, file: f }))} />
      </FormDialog>
      <FormDialog open={dialog === "voe"} title="Issue a Verification of Enrolment" intro="Use this only for a student who is not required to have a CoE. It is issued instead of the CoE, so the CoE cannot be recorded afterwards. Enter AFC's student ID for this student." submitLabel="Issue VoE" onSubmit={submitDialog} onCancel={close}>
        <Field label="Student's ID" value={form.student_id || ""} error={errors.student_id} inputProps={{ maxLength: 30 }} onChange={(e) => setForm((f) => ({ ...f, student_id: e.target.value }))} />
      </FormDialog>
      <CustomSnackbar open={snackbar.open} message={snackbar.message} severity={snackbar.severity} onClose={() => setSnackbar((p) => ({ ...p, open: false }))} />
    </div>
  );
};

export default StudentApplicationDetail;
