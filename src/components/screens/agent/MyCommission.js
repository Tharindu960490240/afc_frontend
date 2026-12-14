import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowBack } from "@mui/icons-material";

import "../../styles/adminPages.css";
import { FormDialog, formatDate } from "../admin/shared";
import { eligibleStudents, myInvoices, sendInvoice } from "../../../services/phase78Service";
import { getHomeRoute } from "../../../const/roles";
import { ListTable } from "../admin/ListKit";
import { Badge, Btn, Field, Notice, TabbedPanel, TableCell, TableRow } from "../../ui";
import LoadingSpinner from "../LoadingSpinner";
import CustomSnackbar from "../CustomSnackbar";
import { CheckList, INVOICE_LABEL, INVOICE_TONE, money, todayIso } from "../phase78Shared";
const rateText = (n) => (n === null || n === undefined ? "not set yet" : `${Number(n)}%`);

const dateField = (props) => <Field type="date" InputLabelProps={{ shrink: true }} {...props} />;

// Agent: claim commission for an enrolled student and follow the invoice.
const MyCommission = ({ role }) => {
  const [tab, setTab] = useState("claim");
  const [elig, setElig] = useState(null);
  const [mine, setMine] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [form, setForm] = useState({});
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "success" });
  const showMessage = (message, severity = "success") => setSnackbar({ open: true, message, severity });

  const load = useCallback(async () => {
    const [a, b] = await Promise.all([eligibleStudents(), myInvoices()]);
    setElig(a.success ? a.data : { students: [], error: a.message });
    setMine(b.success ? b.data : { invoices: [], clawbacks: [], error: b.message });
  }, []);
  useEffect(() => { load(); }, [load]);

  const open = (s) => { setDialog(s); setErrors({}); setForm({ invoice_number: "", invoice_date: todayIso(), tuition_claimed: "" }); };
  const setField = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));
  const submit = async () => {
    const errs = {};
    if (!form.invoice_number.trim()) errs.invoice_number = "Enter your invoice number";
    if (!form.invoice_date) errs.invoice_date = "Choose the invoice date";
    if (form.tuition_claimed === "" || Number(form.tuition_claimed) < 0) errs.tuition_claimed = "Enter the tuition amount you are claiming on";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    const res = await sendInvoice({ application_id: dialog.application_id, invoice_number: form.invoice_number.trim(), invoice_date: form.invoice_date, tuition_claimed: Number(form.tuition_claimed) });
    setBusy(false);
    if (res.success) { setDialog(null); showMessage("Your invoice was sent to AFC."); setTab("invoices"); load(); }
    else { setErrors(res.errors || {}); showMessage(res.message || "Could not send the invoice.", "error"); }
  };

  const students = (elig && elig.students) || [];
  const invoices = (mine && mine.invoices) || [];
  const claws = (mine && mine.clawbacks) || [];
  const owing = claws.filter((c) => c.status === "demanded");

  return (
    <div className="admin-page">
      <Link to={getHomeRoute(role)} className="admin-back"><ArrowBack fontSize="small" /> Dashboard</Link>
      <div className="admin-head">
        <h1>Commission</h1>
        <p>Claim commission for students who have enrolled, and follow each invoice until it is paid.</p>
      </div>
      {owing.map((c) => (
        <Notice key={c.id} severity="warning" title="A commission repayment is due" style={{ marginBottom: 16 }}>
          A student was refunded after commission was paid. Please repay {money(c.claw_amount)} by {formatDate(c.repay_by)}. {c.demand_text}
        </Notice>
      ))}
      {elig === null || mine === null ? <LoadingSpinner /> : (
        <TabbedPanel label="Commission sections" value={tab} onChange={setTab} tabs={[{ value: "claim", label: `Ready to claim (${students.length})` }, { value: "invoices", label: `My invoices (${invoices.length})` }]}>
          {tab === "claim" && (
            <>
              <Notice severity="info" style={{ margin: "16px 0" }}>
                Your rates today: {rateText(elig.rate_vet)} for onshore VET, {rateText(elig.rate_elicos)} for ELICOS and {rateText(elig.rate_offshore)} for offshore students, on the tuition AFC has received less any refunds. The rate for each student is the one that applied on their CoE date.
                You can send an invoice once the student has completed 4 weeks of satisfactory attendance and the CoE has been issued. AFC pays within 42 days of your invoice.
                {elig.invoice_note ? ` ${elig.invoice_note}` : ""}
              </Notice>
              {elig.error && <Notice severity="warning">{elig.error}</Notice>}
              <ListTable bare label="Students ready to claim" head={["Student", "Course", "Starts", "Your rate", "Checks", ""]} rows={students} emptyText="No students are waiting for a commission claim."
                search={(s) => `${s.student_name} ${s.coe_number || ""} ${s.course}`} searchPlaceholder="Student, CoE number or course" pageSize={5}
                renderRow={(s) => (
                  <TableRow key={s.application_id}>
                    <TableCell><strong>{s.student_name}</strong><div className="cell-sub">{s.coe_number}</div></TableCell>
                    <TableCell>{s.course}<div className="cell-sub">{s.course_type}</div></TableCell>
                    <TableCell>{formatDate(s.start_date)}</TableCell>
                    <TableCell>{rateText(s.rate_pct)}<div className="cell-sub">{s.rate_label}</div></TableCell>
                    <TableCell style={{ minWidth: 280 }}><CheckList checks={s.checks} /></TableCell>
                    <TableCell><Btn kind="primary" disabled={!s.can_submit} onClick={() => open(s)}>Send invoice</Btn></TableCell>
                  </TableRow>
                )} />
            </>
          )}
          {tab === "invoices" && (
            <>
              {mine.error && <Notice severity="warning" style={{ marginTop: 16 }}>{mine.error}</Notice>}
              <div style={{ marginTop: 16 }}>
                <ListTable bare label="My invoices" head={["Invoice", "Student", "Amount", "Status", "Payment due"]} rows={invoices} emptyText="You have not sent an invoice yet."
                  search={(i) => `${i.invoice_number} ${i.student_name}`} searchPlaceholder="Invoice number or student"
                  filters={[{ key: "status", label: "Status", anyLabel: "Any status", options: Object.entries(INVOICE_LABEL).map(([value, label]) => ({ value, label })), match: (i, v) => i.status === v }]}
                  renderRow={(i) => (
                    <TableRow key={i.id}>
                      <TableCell><strong>{i.invoice_number}</strong><div className="cell-sub">{formatDate(i.invoice_date)}</div></TableCell>
                      <TableCell>{i.student_name}</TableCell>
                      <TableCell>{i.status === "submitted" ? `Claimed on ${money(i.tuition_claimed)}` : money(i.total_amount)}{Number(i.bonus_amount) > 0 && <div className="cell-sub">Includes bonus {money(i.bonus_amount)}</div>}</TableCell>
                      <TableCell><Badge tone={INVOICE_TONE[i.status]} label={INVOICE_LABEL[i.status] || i.status} />{i.status === "rejected" && <div className="cell-sub">{i.rejection_reason}</div>}</TableCell>
                      <TableCell>{i.status === "paid" ? `Paid ${formatDate(i.paid_on)}` : i.status === "rejected" ? "-" : formatDate(i.due_on)}</TableCell>
                    </TableRow>
                  )} />
              </div>
            </>
          )}
        </TabbedPanel>
      )}
      <FormDialog open={!!dialog} title="Send commission invoice" submitLabel={busy ? "Sending..." : "Send invoice"} onSubmit={submit} onCancel={() => setDialog(null)}
        intro={dialog ? `Student: ${dialog.student_name} (${dialog.course}). AFC checks the amount against the tuition it has received.` : ""}>
        <Field label="Your invoice number" value={form.invoice_number || ""} onChange={setField("invoice_number")} error={errors.invoice_number} />
        {dateField({ label: "Invoice date", value: form.invoice_date || "", onChange: setField("invoice_date"), error: errors.invoice_date })}
        <Field label="Tuition amount you are claiming on (AUD)" type="number" value={form.tuition_claimed} onChange={setField("tuition_claimed")} error={errors.tuition_claimed} />
      </FormDialog>
      <CustomSnackbar open={snackbar.open} message={snackbar.message} severity={snackbar.severity} onClose={() => setSnackbar((s) => ({ ...s, open: false }))} />
    </div>
  );
};

export default MyCommission;
