import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { FormDialog, formatDate } from "../admin/shared";
import { addAgentRate, agentRates, cancelAgentRate, ratesOverview } from "../../../services/phase78Service";
import { Badge, Btn, DataTable, Field, Notice, Panel, TableCell, TableRow } from "../../ui";
import { ListTable } from "../admin/ListKit";
import LoadingSpinner from "../LoadingSpinner";
import { todayIso } from "../phase78Shared";

export const RATE_LABEL = { onshore_vet: "Onshore VET", elicos: "ELICOS", offshore: "Offshore" };
const SOURCE = { agent: "Agent's own rate", agreement: "Recorded with the agreement", standard: "AFC standard rate", none: "Not set" };
export const pct = (n) => (n === null || n === undefined ? "Not set" : `${Number(n)}%`);

// One agent's commission rates: what applies today, what is booked for later, and every rate there has ever been.
// Staff who may set rates: Director, CEO, administrator. Everyone else on staff can read.
const AgentRatesPanel = ({ agent, showMessage }) => {
  const [data, setData] = useState(null);
  const [today, setToday] = useState(null);
  const [form, setForm] = useState(null);
  const [cancel, setCancel] = useState(null);
  const [errors, setErrors] = useState({});
  const load = useCallback(async () => {
    const [list, ov] = await Promise.all([agentRates(agent.id), ratesOverview()]);
    setData(list.success ? list.data : { rates: [], categories: [], error: list.message });
    const row = ov.success ? ov.data.find((x) => x.agent_id === agent.id) : null;
    setToday(row ? row.rates : null);
  }, [agent.id]);
  useEffect(() => { load(); }, [load]);

  const openAdd = (category) => { setErrors({}); setForm({ category: category || "onshore_vet", rate_pct: "", effective_from: todayIso(), effective_to: "", agreement_ref: "", notes: "" }); };
  const saveAdd = async () => {
    setErrors({});
    const res = await addAgentRate(agent.id, { ...form, rate_pct: form.rate_pct === "" ? "" : Number(form.rate_pct), effective_to: form.effective_to || null });
    if (res.success) { showMessage("Rate saved."); setForm(null); load(); } else { setErrors((res.data && res.data.errors) || res.errors || {}); showMessage(res.message || "Could not save.", "error"); }
  };
  const doCancel = async () => {
    const res = await cancelAgentRate(agent.id, cancel.id, cancel.reason || "");
    if (res.success) { showMessage("Rate cancelled."); setCancel(null); load(); } else { setErrors({ reason: res.message }); showMessage(res.message || "Could not cancel.", "error"); }
  };

  if (!data) return <LoadingSpinner />;
  const canEdit = data.can_edit;
  const rows = data.rates || [];
  const status = (r) => (r.cancelled_at ? "cancelled" : r.effective_from > todayIso() ? "upcoming" : !r.effective_to || r.effective_to >= todayIso() ? "current" : "ended");
  const TONE = { current: "success", upcoming: "info", ended: "neutral", cancelled: "danger" };
  const LABEL = { current: "In force", upcoming: "Starts later", ended: "Ended", cancelled: "Cancelled" };
  return (
    <>
      <Panel>
        <h2>Commission rates today</h2>
        <p className="admin-hint">Schedule 1 of the Education Agent Agreement has three rates. Each agent can have different rates, and AFC can change them over time. A new rate applies to students enrolled (CoE date) from its start date. It never changes an invoice that was already sent.</p>
        {data.error && <Notice severity="warning" style={{ margin: "12px 0" }}>{data.error}</Notice>}
        {!today ? <LoadingSpinner /> : (
          <div style={{ marginTop: 12 }}>
            <DataTable label="Rates in force today" paginate={false} head={["Rate", "Today", "Where it comes from", "Next change", ""]} isEmpty={false}>
              {Object.entries(today).map(([key, r]) => (
                <TableRow key={key}>
                  <TableCell><strong>{RATE_LABEL[key]}</strong></TableCell>
                  <TableCell>{r.rate === null ? <Badge tone="warning" label="Not set" /> : <strong>{pct(r.rate)}</strong>}</TableCell>
                  <TableCell>{SOURCE[r.source]}{r.from ? <div className="cell-sub">From {formatDate(r.from)}{r.to ? ` to ${formatDate(r.to)}` : ""}</div> : null}</TableCell>
                  <TableCell>{r.next ? `${pct(r.next.rate)} from ${formatDate(r.next.from)}` : "None booked"}</TableCell>
                  <TableCell>{canEdit && <Btn onClick={() => openAdd(key)}>Change</Btn>}</TableCell>
                </TableRow>
              ))}
            </DataTable>
          </div>
        )}
        <div className="action-row" style={{ marginTop: 16 }}>
          {canEdit ? <Btn kind="primary" onClick={() => openAdd()}>Add a rate</Btn> : <span className="admin-hint">Only the Director, the CEO or an administrator can change rates.</span>}
        </div>
      </Panel>
      <Panel style={{ marginTop: 16 }}>
        <h2>Rate history</h2>
        <p className="admin-hint">Rates are never edited or deleted. A new rate closes the one before it. A rate entered by mistake can be cancelled with a reason, unless an invoice already used it.</p>
        <div style={{ marginTop: 12 }}>
          <DataTable label="Rate history" head={["Rate", "Percent", "Dates", "Set by", "Status", ""]} isEmpty={rows.length === 0} emptyText="No rate has been set for this agent. AFC's standard rates apply.">
            {rows.map((r) => {
              const st = status(r);
              return (
                <TableRow key={r.id}>
                  <TableCell>{RATE_LABEL[r.category]}{r.agreement_ref ? <div className="cell-sub">{r.agreement_ref}</div> : null}</TableCell>
                  <TableCell><strong>{pct(r.rate_pct)}</strong></TableCell>
                  <TableCell>{formatDate(r.effective_from)} to {r.effective_to ? formatDate(r.effective_to) : "no end date"}{r.notes ? <div className="cell-sub">{r.notes}</div> : null}</TableCell>
                  <TableCell>{r.created_by_name || "System"}<div className="cell-sub">{formatDate(r.created_at)}</div></TableCell>
                  <TableCell><Badge tone={TONE[st]} label={LABEL[st]} />{r.cancel_reason ? <div className="cell-sub">{r.cancel_reason}</div> : null}</TableCell>
                  <TableCell>{canEdit && !r.cancelled_at && <Btn onClick={() => { setErrors({}); setCancel({ id: r.id, reason: "", label: `${RATE_LABEL[r.category]} ${pct(r.rate_pct)}` }); }}>Cancel</Btn>}</TableCell>
                </TableRow>
              );
            })}
          </DataTable>
        </div>
      </Panel>

      <FormDialog open={!!form} title="Set a commission rate" submitLabel="Save rate" onSubmit={saveAdd} onCancel={() => setForm(null)}
        intro="The rate applies to students enrolled from the start date. The rate running at that time ends the day before.">
        {form && (
          <>
            <Field label="Rate type" options={Object.entries(RATE_LABEL).map(([value, label]) => ({ value, label }))} value={form.category} error={errors.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
            <Field label="Commission (% of tuition fee)" type="number" value={form.rate_pct} error={errors.rate_pct} onChange={(e) => setForm({ ...form, rate_pct: e.target.value })} />
            <Field label="Starts on" type="date" value={form.effective_from} error={errors.effective_from} onChange={(e) => setForm({ ...form, effective_from: e.target.value })} />
            <Field label="Ends on (leave empty if it has no end date)" type="date" value={form.effective_to} error={errors.effective_to} onChange={(e) => setForm({ ...form, effective_to: e.target.value })} />
            <Field label="Agreement or letter reference (optional)" value={form.agreement_ref} onChange={(e) => setForm({ ...form, agreement_ref: e.target.value })} helper="For example the agreement the rate comes from, or the date AFC told the agent in writing." />
            <Field label="Notes (optional)" multiline rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </>
        )}
      </FormDialog>
      <FormDialog open={!!cancel} title="Cancel this rate" submitLabel="Cancel the rate" danger onSubmit={doCancel} onCancel={() => setCancel(null)}
        intro={cancel ? `${cancel.label} will stop applying. Use this only for a rate that was entered by mistake. To change a rate, add a new one instead.` : ""}>
        {cancel && <Field label="Reason" multiline rows={2} value={cancel.reason} error={errors.reason} onChange={(e) => setCancel({ ...cancel, reason: e.target.value })} />}
      </FormDialog>
    </>
  );
};

// All agents with the rates they have today (Commission > Agent rates).
export const RatesOverviewTab = () => {
  const [rows, setRows] = useState(null);
  useEffect(() => { ratesOverview().then((r) => setRows(r.success ? r.data : [])); }, []);
  if (!rows) return <LoadingSpinner />;
  const cell = (r) => (r.rate === null ? <Badge tone="warning" label="Not set" /> : <span>{pct(r.rate)}{r.source === "agent" ? "" : <div className="cell-sub">{SOURCE[r.source]}</div>}{r.next ? <div className="cell-sub">{pct(r.next.rate)} from {formatDate(r.next.from)}</div> : null}</span>);
  return (
    <>
      <Notice severity="info" style={{ marginBottom: 16 }}>Each agent can have their own rates for Onshore VET, ELICOS and Offshore, and they can change over time. Open an agent to set or change them. Agents without their own rate use AFC's standard rates (Rules and rates).</Notice>
      <ListTable bare label="Agent commission rates" head={["Agent", "Onshore VET", "ELICOS", "Offshore", ""]} rows={rows} emptyText="No agents yet."
        search={(a) => a.legal_name} searchPlaceholder="Agent name"
        renderRow={(a) => (
          <TableRow key={a.agent_id}>
            <TableCell><strong>{a.legal_name}</strong></TableCell>
            <TableCell>{cell(a.rates.onshore_vet)}</TableCell>
            <TableCell>{cell(a.rates.elicos)}</TableCell>
            <TableCell>{cell(a.rates.offshore)}</TableCell>
            <TableCell><Btn component={Link} to={`/coms/agents/${a.agent_id}?tab=commission_rates`}>Open</Btn></TableCell>
          </TableRow>
        )} />
    </>
  );
};

export default AgentRatesPanel;
