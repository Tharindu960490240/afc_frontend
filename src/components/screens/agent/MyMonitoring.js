import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowBack } from "@mui/icons-material";

import "../../styles/adminPages.css";
import { formatDate, formatDateTime } from "../admin/shared";
import { answerEnquiry, myEnquiries } from "../../../services/phase78Service";
import { getHomeRoute } from "../../../const/roles";
import { Badge, Btn, Field, Notice, Panel } from "../../ui";
import LoadingSpinner from "../LoadingSpinner";
import CustomSnackbar from "../CustomSnackbar";

// Agent: answer AFC's 6-monthly monitoring enquiry in the portal.
const MyMonitoring = ({ role }) => {
  const [list, setList] = useState(null);
  const [answers, setAnswers] = useState({});
  const [busy, setBusy] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "success" });
  const showMessage = (message, severity = "success") => setSnackbar({ open: true, message, severity });

  const load = useCallback(async () => {
    const res = await myEnquiries();
    setList(res.success ? res.data : []);
    if (!res.success) showMessage(res.message || "Could not load your enquiries.", "error");
  }, []);
  useEffect(() => { load(); }, [load]);

  const submit = async (enq) => {
    const given = enq.questions.map((q) => ({ id: q.id, answer: String((answers[enq.id] || {})[q.id] || "").trim() }));
    if (given.some((a) => !a.answer)) return showMessage("Please answer every question.", "error");
    setBusy(true);
    const res = await answerEnquiry(enq.id, given);
    setBusy(false);
    if (res.success) { showMessage("Thank you. Your answers were sent to AFC."); load(); }
    else showMessage(res.message || "Could not send your answers.", "error");
  };

  const open = (list || []).filter((e) => !e.responded_at);
  const done = (list || []).filter((e) => e.responded_at);

  return (
    <div className="admin-page">
      <Link to={getHomeRoute(role)} className="admin-back"><ArrowBack fontSize="small" /> Dashboard</Link>
      <div className="admin-head">
        <h1>Monitoring enquiry</h1>
        <p>AFC reviews every agent every 6 months. When AFC sends you an enquiry, answer it here.</p>
      </div>
      {list === null ? <LoadingSpinner /> : (
        <>
          {open.length === 0 && <Notice severity="success" style={{ marginBottom: 16 }}>You have no enquiry waiting for an answer.</Notice>}
          {open.map((e) => (
            <Panel key={e.id}>
              <h2>Enquiry from AFC <Badge tone={Number(e.days_left) < 0 ? "danger" : "warning"} label={Number(e.days_left) < 0 ? "Overdue" : `Please answer by ${formatDate(e.due_on)}`} /></h2>
              <div style={{ display: "grid", gap: 16, marginTop: 14 }}>
                {e.questions.map((q) => (
                  <Field key={q.id} label={q.text} multiline rows={3} value={(answers[e.id] || {})[q.id] || ""}
                    onChange={(ev) => setAnswers((a) => ({ ...a, [e.id]: { ...(a[e.id] || {}), [q.id]: ev.target.value } }))} />
                ))}
              </div>
              <div className="action-row"><Btn kind="primary" disabled={busy} onClick={() => submit(e)}>{busy ? "Sending..." : "Send answers"}</Btn></div>
            </Panel>
          ))}
          {done.length > 0 && (
            <Panel>
              <h2>Answered</h2>
              {done.map((e) => (
                <div key={e.id} style={{ marginTop: 14 }}>
                  <strong>Sent {formatDateTime(e.responded_at)}</strong>
                  {e.questions.map((q) => {
                    const a = (e.answers || []).find((x) => x.id === q.id);
                    return <p key={q.id} style={{ margin: "8px 0 0", fontSize: 14 }}>{q.text}<br /><span className="app-hint">{a ? a.answer : "-"}</span></p>;
                  })}
                </div>
              ))}
            </Panel>
          )}
        </>
      )}
      <CustomSnackbar open={snackbar.open} message={snackbar.message} severity={snackbar.severity} onClose={() => setSnackbar((s) => ({ ...s, open: false }))} />
    </div>
  );
};

export default MyMonitoring;
