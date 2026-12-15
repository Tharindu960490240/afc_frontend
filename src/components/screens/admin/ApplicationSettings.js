import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowBack } from "@mui/icons-material";

import "../../styles/adminPages.css";
import LoadingSpinner from "../LoadingSpinner";
import CustomSnackbar from "../CustomSnackbar";
import { FilePick } from "../staff/DueDiligencePanel";
import { MAX_FILE_MB, fileToPayload } from "../../../services/comsService";
import {
  downloadStudentForm, getApplicationSettings, saveApplicationSettings, saveDocumentTypes, toggleStudentForm, uploadStudentForm,
} from "../../../services/studentApplicationService";
import { getHomeRoute } from "../../../const/roles";
import { Badge, Btn, CheckField, Field, Notice, Panel, TabBar } from "../../ui";

const FIELDS = ["student_name", "ref_no", "course", "cricos_code", "campus", "start_date", "duration_weeks", "tuition_fee", "material_fee", "enrolment_fee", "total_fee", "conditions", "signer_name", "signer_title", "first_name", "student_address", "date", "date_of_birth", "passport_number", "coe_number"];

// Wording and rules for student applications. AFC can change these without a developer.
const ApplicationSettings = ({ role }) => {
  const [tab, setTab] = useState("wording");
  const [data, setData] = useState(null);
  const [s, setS] = useState(null);
  const [locText, setLocText] = useState("");
  const [intakeText, setIntakeText] = useState("");
  const [mailKey, setMailKey] = useState("received_agent");
  const [types, setTypes] = useState([]);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [formLabel, setFormLabel] = useState("");
  const [formFile, setFormFile] = useState(null);
  const [pickKey, setPickKey] = useState(0);
  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "success" });
  const showMessage = (message, severity = "success") => setSnackbar({ open: true, message, severity });

  const apply = useCallback((d) => { setData(d); setS(d.settings); setLocText(Object.entries(d.settings.loo_campus_locations || {}).map(([k, v]) => `${k}: ${v}`).join("\n")); setIntakeText(Object.entries(d.settings.intake_dates || {}).map(([k, v]) => `${k}: ${(v || []).join(", ")}`).join("\n")); setTypes(d.doc_types.map((t) => ({ key: t.key, label: t.label, required: t.required, active: t.active }))); }, []);
  const load = useCallback(async () => {
    const res = await getApplicationSettings();
    if (res.success) apply(res.data); else showMessage(res.message || "Could not load the settings.", "error");
  }, [apply]);
  useEffect(() => { load(); }, [load]);

  const run = async (call, ok) => {
    setBusy(true); setErrors({});
    const res = await call();
    setBusy(false);
    if (res.success) { apply(res.data); showMessage(ok); return true; }
    if (res.errors) setErrors(res.errors);
    showMessage(res.message || "Could not save.", "error");
    return false;
  };
  const campusLocations = () => Object.fromEntries(locText.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => { const i = l.indexOf(":"); return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : [l, ""]; }).filter(([, v]) => v));
  const intakeDates = () => Object.fromEntries(intakeText.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => { const i = l.indexOf(":"); return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).split(/[,\s]+/).map((x) => x.trim()).filter(Boolean)] : [l, []]; }).filter(([k, v]) => k && v.length));
  const points = s ? s.loo_open_points || [] : [];
  const setPoint = (i, patch) => set({ loo_open_points: points.map((p, j) => (j === i ? { ...p, ...patch } : p)) });
  const defaults = (data && data.email_defaults) || {};
  const mailPart = (key, part) => { const c = ((s.email_text || {})[key] || {})[part]; return c === undefined ? (defaults[key] || {})[part] || "" : c; };
  const setMail = (key, part, value) => set({ email_text: { ...(s.email_text || {}), [key]: { ...((s.email_text || {})[key] || {}), [part]: value } } });
  // only what differs from the built-in wording is saved
  const mailsToSave = () => Object.fromEntries(Object.entries(s.email_text || {}).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).filter(([part, val]) => val.trim() && val.trim() !== ((defaults[k] || {})[part] || "").trim()).map(([part, val]) => [part, val.trim()]))]).filter(([, v]) => Object.keys(v).length));
  const eng = (s && s.english_requirements) || [];
  const setEng = (i, patch) => set({ english_requirements: eng.map((r, n) => (n === i ? { ...r, ...patch } : r)) });
  const numOrNull = (v) => (v === "" || v == null ? null : Number(v));
  const englishToSave = () => eng.filter((r) => (r.method || "").trim()).map((r) => {
    const out = { method: r.method.trim(), overall: (r.overall || "").trim(), individual: (r.individual || "").trim(), comments: (r.comments || "").trim() };
    if (r.test) Object.assign(out, { test: r.test, min_overall: numOrNull(r.min_overall), min_each: numOrNull(r.min_each), max_age_years: numOrNull(r.max_age_years) });
    return out;
  });
  const saveSettings = () => run(() => saveApplicationSettings({ ...s, english_requirements: englishToSave(), email_text: mailsToSave(), draft_reminder_days: Number(s.draft_reminder_days) || 0, loo_campus_locations: campusLocations(), intake_dates: intakeDates(), loo_open_points: points.map((p) => ({ ...p, text: p.text.trim() })).filter((p) => p.text), loo_instalments: { count: Number((s.loo_instalments || {}).count), every_weeks: Number((s.loo_instalments || {}).every_weeks) }, docs_deadline_hours: Number(s.docs_deadline_hours), assessment_working_days: Number(s.assessment_working_days), declaration_items: s.declaration_items.map((x) => x.trim()).filter(Boolean) }), "Settings saved.");
  const saveTypes = () => run(() => saveDocumentTypes(types.map((t) => ({ ...(t.key ? { key: t.key } : {}), label: t.label.trim(), required: t.required && t.active, active: t.active }))), "Document list saved.");
  const sendForm = async () => {
    if (formLabel.trim().length < 3) return setErrors({ label: "Name the form" });
    if (!formFile) return setErrors({ file: "Choose a file" });
    if (formFile.size > MAX_FILE_MB * 1024 * 1024) return setErrors({ file: `The file is too large. The limit is ${MAX_FILE_MB} MB.` });
    const payload = { label: formLabel.trim(), file: await fileToPayload(formFile) };
    const ok = await run(() => uploadStudentForm(payload), "Form added.");
    if (ok) { setFormLabel(""); setFormFile(null); setPickKey((k) => k + 1); }
  };

  if (!data || !s) return <div className="admin-page"><LoadingSpinner /></div>;
  const set = (patch) => setS((x) => ({ ...x, ...patch }));
  const setItem = (n, v) => set({ declaration_items: s.declaration_items.map((x, i) => (i === n ? v : x)) });
  const setType = (n, patch) => setTypes((list) => list.map((t, i) => (i === n ? { ...t, ...patch } : t)));

  return (
    <div className="admin-page">
      <Link to={getHomeRoute(role)} className="admin-back"><ArrowBack fontSize="small" /> Dashboard</Link>
      <div className="admin-head">
        <h1>Student application settings</h1>
        <p>The wording agents and students see, the documents an application needs, and the forms agents can download. Change them here when AFC updates its documents. Applications already submitted keep their answers.</p>
      </div>

      <div style={{ marginBottom: 16 }}>
        <TabBar label="Application settings sections" value={tab} onChange={setTab} tabs={[
          { value: "wording", label: "Wording and timing" }, { value: "emails", label: "Emails" }, { value: "letter", label: "Letter: details" }, { value: "covering", label: "Covering letter" }, { value: "accepting", label: "Accepting the offer" }, { value: "terms", label: "Terms" }, { value: "voe", label: "VoE" },
          { value: "english", label: "English evidence" }, { value: "points", label: "Points to confirm" }, { value: "documents", label: "Documents needed" }, { value: "forms", label: "Downloadable forms" },
        ]} />
      </div>

      {tab === "wording" && <Panel>
        <h2 style={{ marginTop: 0 }}>Wording and timing</h2>
        <div className="field-grid">
          <Field label="Alert email for new applications and day-4 warnings" type="email" wide value={s.alert_email || ""} error={errors.alert_email} onChange={(e) => set({ alert_email: e.target.value })} helper="Sent in addition to the Admissions staff. Leave empty to send to staff only." />
          <Field label="Hours to submit after receiving the documents" type="number" value={s.docs_deadline_hours} error={errors.docs_deadline_hours} helper="Applications sent later are flagged for staff" onChange={(e) => set({ docs_deadline_hours: e.target.value })} />
          <Field label="Remind agents about unfinished drafts after (days)" type="number" value={s.draft_reminder_days ?? 7} error={errors.draft_reminder_days} helper="An agent is emailed when a draft has not changed for this long, then again each time this many days pass. 0 turns it off." onChange={(e) => set({ draft_reminder_days: e.target.value })} />
          <Field label="Working days to assess an application" type="number" value={s.assessment_working_days} error={errors.assessment_working_days} onChange={(e) => set({ assessment_working_days: e.target.value })} />
          <Field label="Confirmation: pre-enrolment information sent" wide multiline rows={2} value={s.pre_enrolment_text} error={errors.pre_enrolment_text} onChange={(e) => set({ pre_enrolment_text: e.target.value })} />
          <Field label="Confirmation: agent did not sign for the student" wide multiline rows={2} value={s.agent_not_signed_text} error={errors.agent_not_signed_text} onChange={(e) => set({ agent_not_signed_text: e.target.value })} />
          <Field label="Privacy notice shown above the declaration" wide multiline rows={6} value={s.privacy_notice} error={errors.privacy_notice} onChange={(e) => set({ privacy_notice: e.target.value })} />
        </div>
        <h3>Student declaration</h3>
        <p className="app-hint">The student ticks every statement. These match the declaration on the AFC enrolment form.</p>
        {errors.declaration_items && <Notice severity="error" sx={{ mb: 1 }}>{errors.declaration_items}</Notice>}
        {s.declaration_items.map((t, n) => (
          <div key={n} style={{ display: "flex", gap: 8, marginBottom: 18, alignItems: "flex-start" }}>
            <div style={{ flex: 1 }}><Field label={`Statement ${n + 1}`} multiline rows={2} value={t} onChange={(e) => setItem(n, e.target.value)} /></div>
            <Btn kind="danger" disabled={s.declaration_items.length < 2} onClick={() => set({ declaration_items: s.declaration_items.filter((_, i) => i !== n) })}>Remove</Btn>
          </div>
        ))}
        <div style={{ display: "flex", gap: 8, justifyContent: "space-between", marginTop: 8 }}>
          <Btn onClick={() => set({ declaration_items: [...s.declaration_items, ""] })} disabled={s.declaration_items.length >= 12}>Add a statement</Btn>
          <Btn kind="primary" size="medium" disabled={busy} onClick={saveSettings}>{busy ? "Saving..." : "Save wording and timing"}</Btn>
        </div>
      </Panel>}

      {tab === "emails" && <Panel>
        <h2 style={{ marginTop: 0 }}>Emails about student applications</h2>
        <p className="app-hint">Choose an email to change its wording. Fields in double curly brackets are filled in when it is sent. **Words between stars** print in bold, and a blank line starts a new paragraph. Anything you have not changed keeps the built-in wording.</p>
        <div className="field-grid">
          <Field label="Email" wide value={mailKey} onChange={(e) => setMailKey(e.target.value)} options={Object.entries(defaults).map(([k, d]) => ({ value: k, label: d.label }))} />
          {defaults[mailKey] && (
            <>
              <Field label="Heading" value={mailPart(mailKey, "title")} onChange={(e) => setMail(mailKey, "title", e.target.value)} />
              <Field label="Subject" value={mailPart(mailKey, "subject")} onChange={(e) => setMail(mailKey, "subject", e.target.value)} />
              <Field label="Message" wide multiline rows={8} error={errors.email_text} value={mailPart(mailKey, "body")} onChange={(e) => setMail(mailKey, "body", e.target.value)}
                helper={`Fields you can use: ${defaults[mailKey].vars.map((v) => `{{${v}}}`).join(", ")}`} />
            </>
          )}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginTop: 8 }}>
          <Btn onClick={() => { const rest = { ...(s.email_text || {}) }; delete rest[mailKey]; set({ email_text: rest }); }}>Use the built-in wording for this email</Btn>
          <Btn kind="primary" size="medium" disabled={busy} onClick={saveSettings}>{busy ? "Saving..." : "Save emails"}</Btn>
        </div>
      </Panel>}

      {["letter", "covering", "accepting", "terms", "voe", "english", "points"].includes(tab) && <Panel>
        <h2 style={{ marginTop: 0 }}>{tab === "letter" ? "Letter of Offer: signer, payments and dates" : tab === "covering" ? "Covering letter" : tab === "accepting" ? "Accepting this offer" : tab === "terms" ? "Terms and conditions" : tab === "voe" ? "Verification of Enrolment" : tab === "english" ? "English language evidence" : "Points for AFC to confirm"}</h2>
        {["letter", "covering"].includes(tab) && <p className="app-hint">
          This is AFC's Letter of Offer and Student Agreement (Onshore V3.2). The covering letter, the "accepting this offer" page with the bank details, and the terms are printed as written here.
          The student's details, the course and fee tables and the payment schedule are filled in for each student. Letters cannot be issued until you tick "confirmed".
          Fields in double curly brackets in the covering letter are filled in for each student: {FIELDS.map((f) => `{{${f}}}`).join(", ")}.
        </p>}
        <div className="field-grid">
          {tab === "letter" && <>
          <Field label="Signed by (name)" value={s.loo_signer_name || ""} error={errors.loo_signer_name} onChange={(e) => set({ loo_signer_name: e.target.value })} />
          <Field label="Signed by (position)" value={s.loo_signer_title || ""} error={errors.loo_signer_title} onChange={(e) => set({ loo_signer_title: e.target.value })} />
          <Field label="Number of payments" type="number" value={(s.loo_instalments || {}).count ?? ""} error={errors.loo_instalments} onChange={(e) => set({ loo_instalments: { ...(s.loo_instalments || {}), count: e.target.value } })} helper="Tuition is split evenly. Courses of 25 weeks or less are one payment." />
          <Field label="Weeks between payments" type="number" value={(s.loo_instalments || {}).every_weeks ?? ""} onChange={(e) => set({ loo_instalments: { ...(s.loo_instalments || {}), every_weeks: e.target.value } })} helper="The first payment is due now. Staff can change every date on each letter." />
          <Field label="Study location for each campus (one per line, Campus: address)" wide multiline rows={3} value={locText} error={errors.loo_campus_locations} onChange={(e) => setLocText(e.target.value)} />
          <Field label="Intake dates for each campus (one per line, Campus: date, date). Leave empty for rolling intake" wide multiline rows={3} value={intakeText} error={errors.intake_dates} onChange={(e) => setIntakeText(e.target.value)}
            placeholder="Melbourne: 2027-02-01, 2027-05-03" helper="Use the year-month-day format. When a campus has dates here, agents must pick one of them as the start date. Leave a campus out to let agents type any date." />
          <Field label="Conditions of entry (printed in the special notes)" wide multiline rows={4} value={s.loo_conditions || ""} error={errors.loo_conditions} onChange={(e) => set({ loo_conditions: e.target.value })} />
</>}
          {tab === "covering" && <Field label="Covering letter" wide multiline rows={16} value={s.loo_template || ""} error={errors.loo_template} onChange={(e) => set({ loo_template: e.target.value })} />}
          {tab === "letter" && <>
</>}
          {tab === "accepting" && <Field label="Accepting this offer, and the bank details" wide multiline rows={14} value={s.loo_accepting || ""} error={errors.loo_accepting} onChange={(e) => set({ loo_accepting: e.target.value })}
            helper='A line starting "# " is a heading, "- " a bullet, "|| a | b" a table row, and a blank line starts a new paragraph.' />}
          {tab === "letter" && <>
</>}
          {tab === "terms" && <Field label="Terms and conditions (everything after the payment schedule)" wide multiline rows={24} value={s.loo_terms || ""} error={errors.loo_terms} onChange={(e) => set({ loo_terms: e.target.value })}
            helper='"# " heading, "## " bold line, "- " bullet, "| a | b" table row (the first row is the header), blank line between paragraphs. The signature boxes are added after this text.' />}
          {tab === "letter" && <>
</>}
          {tab === "voe" && <Field label="Verification of Enrolment text" wide multiline rows={10} value={s.voe_template || ""} error={errors.voe_template} onChange={(e) => set({ voe_template: e.target.value })}
            helper="Keep {{details}} on its own line: the student and course tables go there. Other fields: {{date_short}}, {{college_name}}, {{college_phone}}, {{college_email}}, {{his_her}}, {{signer_name}}, {{signer_title}}." />}
          {tab === "letter" && <>
          </>}
          {tab === "english" && <div className="is-wide">
            <p className="app-hint">The English evidence AFC accepts. Staff see this table and are warned when a student's IELTS, PTE or TOEFL score is below the minimum or the result is too old. The warning does not stop the application.</p>
            {eng.map((r, i) => (
              <div key={i} style={{ border: "1px solid #d5d7ee", borderRadius: 8, padding: 14, marginBottom: 14 }}>
                <div className="field-grid" style={{ marginBottom: 12 }}>
                  <Field label="Method" value={r.method || ""} onChange={(e) => setEng(i, { method: e.target.value })} />
                  <Field label="Overall score" value={r.overall || ""} onChange={(e) => setEng(i, { overall: e.target.value })} />
                  <Field label="Individual score" value={r.individual || ""} onChange={(e) => setEng(i, { individual: e.target.value })} />
                  <Field label="Comments" wide multiline rows={2} value={r.comments || ""} onChange={(e) => setEng(i, { comments: e.target.value })} />
                  {r.test && <Field label={`Minimum overall (${r.test})`} type="number" value={r.min_overall ?? ""} onChange={(e) => setEng(i, { min_overall: e.target.value })} />}
                  {r.test && <Field label="Minimum for each part (blank for none)" type="number" value={r.min_each ?? ""} onChange={(e) => setEng(i, { min_each: e.target.value })} />}
                  {r.test && <Field label="Result valid for (years)" type="number" value={r.max_age_years ?? ""} onChange={(e) => setEng(i, { max_age_years: e.target.value })} />}
                </div>
                <Btn size="small" kind="danger" onClick={() => set({ english_requirements: eng.filter((_, j) => j !== i) })}>Remove this row</Btn>
              </div>
            ))}
            <div style={{ margin: "6px 0 22px" }}>
              <Btn size="small" onClick={() => set({ english_requirements: [...eng, { method: "", overall: "", individual: "", comments: "" }] })}>Add a row</Btn>
            </div>
            <Field label="Note under the table" wide multiline rows={2} value={s.english_note || ""} onChange={(e) => set({ english_note: e.target.value })} />
          </div>}
          {tab === "points" && <div className="is-wide">
            <p className="app-hint">AFC marked these parts of its Letter of Offer for checking. Tick each one when AFC has confirmed it. Staff see how many are still open when they issue a letter.</p>
            {points.map((p, i) => (
              <div key={i} style={{ display: "grid", gridTemplateColumns: "auto 1fr auto", gap: 8, alignItems: "center", marginBottom: 16 }}>
                <CheckField label="" checked={Boolean(p.done)} onChange={(on) => setPoint(i, { done: on })} />
                <Field label={`Point ${i + 1}`} value={p.text} onChange={(e) => setPoint(i, { text: e.target.value })} />
                <Btn size="small" kind="danger" onClick={() => set({ loo_open_points: points.filter((_, j) => j !== i) })}>Remove</Btn>
              </div>
            ))}
            {errors.loo_open_points && <Notice severity="error">{errors.loo_open_points}</Notice>}
            <div style={{ margin: "6px 0 16px" }}>
              <Btn size="small" kind="outline" onClick={() => set({ loo_open_points: [...points, { text: "", done: false }] })}>Add a point</Btn>
            </div>
          </div>}
          {tab === "letter" && <CheckField wide label="AFC has confirmed this wording. Letters can now be issued." checked={Boolean(s.letters_confirmed)} onChange={(on) => set({ letters_confirmed: on })} />}
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
          <Btn kind="primary" size="medium" disabled={busy} onClick={saveSettings}>{busy ? "Saving..." : tab === "letter" ? "Save letter wording" : "Save"}</Btn>
        </div>
      </Panel>}

      {tab === "documents" && <Panel>
        <h2 style={{ marginTop: 0 }}>Documents an application needs</h2>
        <p className="app-hint">Tick Required for the documents an agent must upload before submitting. A document type is switched off, never deleted. The signed enrolment form must stay required.</p>
        {errors.items && <Notice severity="error" sx={{ mb: 1 }}>{errors.items}</Notice>}
        {types.map((t, n) => (
          <div key={t.key || `new${n}`} style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginBottom: 16 }}>
            <div style={{ flex: "1 1 280px" }}><Field label="Document" value={t.label} error={errors[`items.${n}.label`]} onChange={(e) => setType(n, { label: e.target.value })} /></div>
            <CheckField label="Required" checked={t.required && t.active} disabled={!t.active} onChange={(on) => setType(n, { required: on })} />
            <CheckField label="In use" checked={t.active} onChange={(on) => setType(n, { active: on })} />
          </div>
        ))}
        <div style={{ display: "flex", gap: 8, justifyContent: "space-between", marginTop: 8 }}>
          <Btn onClick={() => setTypes((l) => [...l, { key: "", label: "", required: false, active: true }])}>Add a document</Btn>
          <Btn kind="primary" size="medium" disabled={busy} onClick={saveTypes}>{busy ? "Saving..." : "Save document list"}</Btn>
        </div>
      </Panel>}

      {tab === "forms" && <Panel>
        <h2 style={{ marginTop: 0 }}>Forms agents can download</h2>
        <p className="app-hint">For example the Genuine Student form or the Credit Transfer and RPL form. Agents see these on the last step of an application.</p>
        <ul className="dd-list">
          {data.forms.length === 0 && <li>No forms added yet.</li>}
          {data.forms.map((f) => (
            <li key={f.id}>
              <span style={{ flex: 1 }}><strong>{f.label}</strong><small>{f.original_name}</small></span>
              <Badge tone={f.active ? "success" : "neutral"} label={f.active ? "Shown" : "Hidden"} />
              <Btn onClick={() => downloadStudentForm(f.id, f.label)}>Download</Btn>
              <Btn disabled={busy} onClick={() => run(() => toggleStudentForm(f.id, !f.active), f.active ? "Form hidden." : "Form shown.")}>{f.active ? "Hide" : "Show"}</Btn>
            </li>
          ))}
        </ul>
        <div className="app-card" style={{ marginTop: 12 }}>
          <div className="field-grid" style={{ marginBottom: 14 }}>
            <Field label="Form name" value={formLabel} error={errors.label} inputProps={{ maxLength: 160 }} onChange={(e) => setFormLabel(e.target.value)} />
          </div>
          <FilePick key={pickKey} id="sf-file" label="File" file={formFile} error={errors.file} onChange={setFormFile} />
          <div style={{ marginTop: 10 }}><Btn kind="primary" size="medium" disabled={busy} onClick={sendForm}>Add the form</Btn></div>
        </div>
      </Panel>}
      <CustomSnackbar open={snackbar.open} message={snackbar.message} severity={snackbar.severity} onClose={() => setSnackbar((p) => ({ ...p, open: false }))} />
    </div>
  );
};

export default ApplicationSettings;
