import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowBack } from "@mui/icons-material";

import "../../styles/adminPages.css";
import { formatDate, formatDateTime } from "../admin/shared";
import { myStudents } from "../../../services/phase78Service";
import { getHomeRoute } from "../../../const/roles";
import { Badge, DataTable, Notice, Panel, TableCell, TableRow, TabBar } from "../../ui";
import LoadingSpinner from "../LoadingSpinner";
import { FlagBadge } from "../phase78Shared";

// The agent's students from the college's student system. Read only, and only the basics.
const MyStudents = ({ role }) => {
  const [tab, setTab] = useState("current");
  const [data, setData] = useState(null);
  const load = useCallback(async () => {
    setData(null);
    const res = await myStudents(tab);
    setData(res.success ? res.data : { students: [], error: res.message || "Could not load your students." });
  }, [tab]);
  useEffect(() => { load(); }, [load]);
  const rows = (data && data.students) || [];

  return (
    <div className="admin-page">
      <Link to={getHomeRoute(role)} className="admin-back"><ArrowBack fontSize="small" /> Dashboard</Link>
      <div className="admin-head">
        <h1>My students</h1>
        <p>The students you referred who have enrolled at AFC. You can see their course, campus, CoE dates, enrolment status and attendance. Personal details are never shown here.</p>
      </div>
      <Notice severity="info" style={{ marginBottom: 16 }}>
        Attendance colour: green is 90% or more, amber is 80 to 89%, red is below 80%. "No data" means AFC has not received an attendance figure yet.
        {data && data.last_synced ? ` Last updated ${formatDateTime(data.last_synced)}.` : " Nothing has been loaded from AFC's student system yet."}
      </Notice>
      <Panel className="record-tabs">
        <TabBar label="Student lists" value={tab} onChange={setTab} tabs={[{ value: "current", label: "Current students" }, { value: "historical", label: "Past students" }]} />
      </Panel>
      {data === null ? <LoadingSpinner /> : (
        <Panel>
          {data.error && <Notice severity="warning">{data.error}</Notice>}
          <DataTable label="My students" head={["Student", "Course", "Campus", "CoE dates", "Status", "Attendance"]} isEmpty={rows.length === 0}
            emptyText={tab === "current" ? "No current students yet. Students appear here after they enrol." : "No past students."}>
            {rows.map((s) => (
              <TableRow key={s.id}>
                <TableCell><strong>{s.first_name} {s.last_name}</strong></TableCell>
                <TableCell>{s.course_name || "-"}</TableCell>
                <TableCell>{s.campus || "-"}</TableCell>
                <TableCell>{s.coe_start ? `${formatDate(s.coe_start)} to ${formatDate(s.coe_end)}` : "-"}</TableCell>
                <TableCell>{s.enrolment_status ? <Badge tone="info" label={s.enrolment_status} /> : "-"}</TableCell>
                <TableCell><FlagBadge flag={s.attendance_flag} /></TableCell>
              </TableRow>
            ))}
          </DataTable>
        </Panel>
      )}
    </div>
  );
};

export default MyStudents;
