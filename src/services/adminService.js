import { API_ENDPOINTS } from "../const/const";
import { apiRequest, apiDownload, toQuery } from "./apiClient";

// ---------- invitations ----------
// params: { status?: "pending"|"accepted"|"expired"|"revoked", page, limit }
export const listInvitations = (params) =>
  apiRequest(`${API_ENDPOINTS.INVITATIONS.BASE}${toQuery(params)}`);

// payload: { email, role, first_name? }
export const createInvitation = (payload) =>
  apiRequest(API_ENDPOINTS.INVITATIONS.BASE, { method: "POST", body: payload });

export const resendInvitation = (id) =>
  apiRequest(API_ENDPOINTS.INVITATIONS.RESEND(id), { method: "POST" });

export const revokeInvitation = (id) =>
  apiRequest(API_ENDPOINTS.INVITATIONS.REVOKE(id), { method: "DELETE" });

// ---------- users ----------
// params: { role?, status?, search?, page, limit }
export const listUsers = (params) =>
  apiRequest(`${API_ENDPOINTS.USERS.BASE}${toQuery(params)}`);

export const resetUserMfa = (id) => apiRequest(API_ENDPOINTS.USERS.RESET_MFA(id), { method: "POST" });

export const setUserAuthorised = (id, authorised) =>
  apiRequest(API_ENDPOINTS.USERS.AUTHORISED(id), { method: "PATCH", body: { authorised } });

// status: "active" | "suspended"
export const setUserStatus = (id, status) =>
  apiRequest(API_ENDPOINTS.USERS.UPDATE_STATUS(id), {
    method: "PATCH",
    body: { status },
  });

export const exportUsers = (params) =>
  apiDownload(`${API_ENDPOINTS.USERS.EXPORT}${toQuery(params)}`, `users-${new Date().toLocaleDateString("en-CA")}.csv`);
