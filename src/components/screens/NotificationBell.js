import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Badge as MuiBadge, IconButton } from "@mui/material";
import { Notifications } from "@mui/icons-material";

import { markNotificationRead, myNotifications } from "../../services/notificationService";
import { formatDateTime } from "./admin/shared";

// Bell in the header: alerts inside the portal (the emails still go out as well). Checks for new ones every minute.
const NotificationBell = () => {
  const navigate = useNavigate();
  const [data, setData] = useState({ items: [], unread: 0 });
  const [open, setOpen] = useState(false);
  const ref = useRef();
  const load = useCallback(async () => { const r = await myNotifications(); if (r.success) setData(r.data); }, []);
  useEffect(() => { load(); const t = setInterval(load, 60000); return () => clearInterval(t); }, [load]);
  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const openItem = async (n) => {
    setOpen(false);
    if (!n.read) { const r = await markNotificationRead(n.id); if (r.success) setData(r.data); }
    if (n.link) navigate(n.link);
  };
  const readAll = async () => { const r = await markNotificationRead("all"); if (r.success) setData(r.data); };

  return (
    <div className="bell-wrap" ref={ref}>
      <IconButton onClick={() => { setOpen((o) => !o); if (!open) load(); }} aria-label={`Alerts, ${data.unread} unread`} title="Alerts">
        <MuiBadge badgeContent={data.unread} color="error" max={99}><Notifications /></MuiBadge>
      </IconButton>
      {open && (
        <div className="bell-menu" role="dialog" aria-label="Alerts">
          <div className="bell-head"><strong>Alerts</strong>{data.unread > 0 && <button type="button" className="bell-link" onClick={readAll}>Mark all as read</button>}</div>
          {data.items.length === 0 && <p className="bell-empty">No alerts yet.</p>}
          <ul>
            {data.items.map((n) => (
              <li key={n.id}>
                <button type="button" className={`bell-item${n.read ? "" : " unread"}`} onClick={() => openItem(n)}>
                  <span className="bell-title">{n.title}</span>
                  {n.body && <span className="bell-body">{n.body}</span>}
                  <span className="bell-time">{formatDateTime(n.created_at)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
