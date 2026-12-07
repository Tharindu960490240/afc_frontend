import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowBack } from "@mui/icons-material";

import "../../styles/adminPages.css";
import { formatDate, formatDateTime } from "../admin/shared";
import { myStudents } from "../../../services/phase78Service";
import { getHomeRoute } from "../../../const/roles";
import { ListTable } from "../admin/ListKit";
import { Badge, Notice, TableCell, TableRow } from "../../ui";
import LoadingSpinner from "../LoadingSpinner";
import { FlagBadge } from "../phase78Shared";

// The agent's students from the college's student system. Read only, and only the basics.
const MyStudents = ({ role }) => {
  const [data, setData] = useState(null);
  const load = useCallback(async () => {
    const [cur, past] = await Promise.all([myStudents("current"), myStudents("historical")]);
    if (!cur.success && !past.success) return setData({ students: [], error: cur.message || "Could not load your students." });
    const rows = [...((cur.data && cur.data.students) || []), ...((past.data && past.data.students) || [])];
    setData({ students: rows, last_synced: (cur.data && cur.data.last_synced) || (past.data && past.data.last_synced) });
  }, []);
  useEffect(() => { load(); }, [load]);
  const rows = (data && data.students) || [];
  const count = (f) => rows.filter(f).length;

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
      {data === null ? <LoadingSpinner /> : (
        <>
          {data.error && <Notice severity="warning" style={{ marginBottom: 16 }}>{data.error}</Notice>}
          <ListTable
            label="My students"
            head={["Student", "Course", "Campus", "CoE dates", "Status", "Attendance"]}
            rows={rows}
            emptyText="No students yet. Students appear here after they enrol."
            tabs={[
              { value: "current", label: `Current students (${count((s) => s.is_current)})`, match: (s) => s.is_current },
              { value: "past", label: `Past students (${count((s) => !s.is_current)})`, match: (s) => !s.is_current },
            ]}
            search={(s) => `${s.first_name} ${s.last_name} ${s.course_name || ""} ${s.campus || ""}`}
            searchPlaceholder="Student, course or campus"
            filters={[{ key: "flag", label: "Attendance", anyLabel: "Any attendance", options: [{ value: "green", label: "Green" }, { value: "amber", label: "Amber" }, { value: "red", label: "Red" }, { value: "no_data", label: "No data" }], match: (s, v) => s.attendance_flag === v }]}
            renderRow={(s) => (
              <TableRow key={s.id}>
                <TableCell><strong>{s.first_name} {s.last_name}</strong></TableCell>
                <TableCell>{s.course_name || "-"}</TableCell>
                <TableCell>{s.campus || "-"}</TableCell>
                <TableCell>{s.coe_start ? `${formatDate(s.coe_start)} to ${formatDate(s.coe_end)}` : "-"}</TableCell>
                <TableCell>{s.enrolment_status ? <Badge tone="info" label={s.enrolment_status} /> : "-"}</TableCell>
                <TableCell><FlagBadge flag={s.attendance_flag} /></TableCell>
              </TableRow>
            )}
          />
        </>
      )}
    </div>
  );
};

export default MyStudents;
