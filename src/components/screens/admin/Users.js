import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowBack } from "@mui/icons-material";

import "../../styles/adminPages.css";
import LoadingSpinner from "../LoadingSpinner";
import CustomSnackbar from "../CustomSnackbar";
import { ConfirmDialog, ExportButton, Pager, formatDate, formatDateTime } from "./shared";
import { Badge, Btn, DataTable, FilterField, Panel, TONE_BY_STATUS, TabBar, TableCell, TableRow } from "../../ui";
import { exportUsers, listUsers, resetUserMfa, setUserAuthorised, setUserStatus } from "../../../services/adminService";
import { ROLES, ROLE_LABELS, STAFF_ROLES, getHomeRoute } from "../../../const/roles";

const PAGE_SIZE = 10;

const STATUS_TEXT = {
  active: "Active",
  suspended: "Suspended",
  pending_approval: "Waiting for approval",
  unverified: "Email not confirmed",
  rejected: "Rejected",
};

const Users = ({ role, user }) => {
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loadingList, setLoadingList] = useState(true);
  const [working, setWorking] = useState(false);
  const [confirm, setConfirm] = useState(null); // { user, status }

  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "success",
  });
  const showMessage = (message, severity = "success") =>
    setSnackbar({ open: true, message, severity });
  const toggleAuthorised = async (u) => {
    setWorking(true);
    const res = await setUserAuthorised(u.id, !u.is_authorised_staff);
    setWorking(false);
    if (res.success) { showMessage(res.data.is_authorised_staff ? `${u.first_name} is now authorised staff.` : `${u.first_name} is no longer authorised staff.`); load(); }
    else showMessage(res.message || "Could not update this user.", "error");
  };
  const resetMfa = async (u) => {
    setWorking(true);
    const res = await resetUserMfa(u.id);
    setWorking(false);
    if (res.success) { showMessage(`Two-step sign-in was reset for ${u.first_name}. They will set it up again at their next sign-in.`); load(); }
    else showMessage(res.message || "Could not reset two-step sign-in.", "error");
  };
  const handleClose = () => setSnackbar((prev) => ({ ...prev, open: false }));

  // wait until the person stops typing before searching
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchText.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchText]);

  const latest = useRef(0);
  const load = useCallback(async () => {
    const id = ++latest.current;
    setLoadingList(true);
    const res = await listUsers({
      role: roleFilter,
      status: statusFilter,
      search,
      page,
      limit: PAGE_SIZE,
    });
    if (id !== latest.current) return;
    setLoadingList(false);
    if (res.success) {
      setRows(res.data || []);
      setTotal(res.pagination?.total || 0);
    } else {
      showMessage(res.message || "Could not load users.", "error");
    }
  }, [roleFilter, statusFilter, search, page]);

  useEffect(() => {
    load();
  }, [load]);

  const handleConfirm = async () => {
    const { user: target, status } = confirm;
    setConfirm(null);
    setWorking(true);
    const res = await setUserStatus(target.id, status);
    setWorking(false);
    if (res.success) {
      showMessage(
        status === "suspended"
          ? `${target.first_name} ${target.last_name} was suspended`
          : `${target.first_name} ${target.last_name} was reactivated`,
      );
      load();
    } else {
      showMessage(res.message || "Could not update this user.", "error");
    }
  };

  const suspending = confirm?.status === "suspended";

  return (
    <div className="admin-page">
      <Link to={getHomeRoute(role)} className="admin-back">
        <ArrowBack fontSize="small" /> Dashboard
      </Link>

      <div className="admin-head">
        <h1>Users</h1>
        <p>Everyone who has an account. Suspended people cannot sign in.</p>
      </div>

      <Panel>
        <div className="admin-toolbar">
          <TabBar
            label="Status"
            value={statusFilter || "all"}
            onChange={(v) => { setStatusFilter(v === "all" ? "" : v); setPage(1); }}
            tabs={[
              { value: "all", label: "All" },
              { value: "active", label: "Active" },
              { value: "pending_approval", label: "Waiting for approval" },
              { value: "suspended", label: "Suspended" },
              { value: "unverified", label: "Email not confirmed" },
              { value: "rejected", label: "Rejected" },
            ]}
          />
          <div className="action-row" style={{ marginTop: 0 }}>
            <ExportButton
              run={() => exportUsers({ role: roleFilter, status: statusFilter, search })}
              onError={(m) => showMessage(m, "error")}
            />
          </div>
        </div>
        <div className="filter-controls" style={{ marginBottom: 14 }}>
          <FilterField
            type="search"
            label="Search"
            placeholder="Name or email"
            sx={{ minWidth: 240 }}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
          <FilterField
            label="Role"
            value={roleFilter}
            onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
            options={[{ value: "", label: "All roles" }, ...Object.values(ROLES).map((r) => ({ value: r, label: ROLE_LABELS[r] }))]}
          />
        </div>

        <DataTable paginate={false}
          label="Users"
          head={["Name", "Role", "Status", "Last sign-in", "Joined", { label: "Actions" }]}
          isEmpty={!rows.length}
          emptyText={loadingList ? "" : "No users match these filters."}
        >
          {rows.map((u) => {
            const isSelf = user && u.id === user.id;
            const isActive = u.status === "active";
            return (
              <TableRow key={u.id}>
                <TableCell data-label="Name">
                  <div className="cell-main">
                    {u.first_name} {u.last_name}
                    {isSelf ? " (you)" : ""}
                  </div>
                  <div className="cell-sub">{u.email}</div>
                </TableCell>
                <TableCell data-label="Role">
                  {ROLE_LABELS[u.role] || u.role}
                  {u.is_authorised_staff && <div className="cell-sub">Authorised staff</div>}
                  {STAFF_ROLES.includes(u.role) && <div className="cell-sub">Two-step: {u.mfa_enabled ? "on" : "off"}</div>}
                </TableCell>
                <TableCell data-label="Status">
                  <Badge tone={TONE_BY_STATUS[u.status] || "neutral"} label={STATUS_TEXT[u.status] || u.status} />
                </TableCell>
                <TableCell data-label="Last sign-in">{formatDateTime(u.last_login_at)}</TableCell>
                <TableCell data-label="Joined">{formatDate(u.created_at)}</TableCell>
                <TableCell data-label="">
                  <div className="cell-actions">
                    {STAFF_ROLES.includes(u.role) && u.status === "active" && (
                      <Btn kind="outline" disabled={working} onClick={() => toggleAuthorised(u)}>
                        {u.is_authorised_staff ? "Remove authorised" : "Make authorised"}
                      </Btn>
                    )}
                    {u.mfa_enabled && !isSelf && (
                      <Btn kind="outline" disabled={working} onClick={() => resetMfa(u)}>Reset two-step</Btn>
                    )}
                    {["pending_approval", "unverified", "rejected"].includes(u.status) ? (
                      <Btn component={Link} to="/coms/agents">
                        Agent register
                      </Btn>
                    ) : (
                      <Btn
                        kind={isActive ? "danger" : "outline"}
                        disabled={isSelf || working}
                        title={isSelf ? "You cannot change your own status" : ""}
                        onClick={() =>
                          setConfirm({
                            user: u,
                            status: isActive ? "suspended" : "active",
                          })
                        }
                      >
                        {isActive ? "Suspend" : "Reactivate"}
                      </Btn>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </DataTable>

        <Pager
          page={page}
          limit={PAGE_SIZE}
          total={total}
          disabled={loadingList}
          onChange={setPage}
        />
      </Panel>

      <ConfirmDialog
        open={Boolean(confirm)}
        title={suspending ? "Suspend this user?" : "Reactivate this user?"}
        text={
          confirm
            ? suspending
              ? `${confirm.user.first_name} ${confirm.user.last_name} will be signed out everywhere and will not be able to sign in until you reactivate them.`
              : `${confirm.user.first_name} ${confirm.user.last_name} will be able to sign in again.`
            : ""
        }
        confirmLabel={suspending ? "Suspend" : "Reactivate"}
        danger={suspending}
        onConfirm={handleConfirm}
        onCancel={() => setConfirm(null)}
      />

      <CustomSnackbar {...snackbar} onClose={handleClose} />
      <LoadingSpinner open={working || loadingList} />
    </div>
  );
};

export default Users;
