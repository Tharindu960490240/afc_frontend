import { API_ENDPOINTS } from "../const/const";
import { apiRequest } from "./apiClient";

// The bell: in-portal alerts. Polling is silent so it never flashes the loading bar.
export const myNotifications = () => apiRequest(`${API_ENDPOINTS.NOTIFICATIONS}?limit=15`, { silent: true });
export const markNotificationRead = (id) => apiRequest(`${API_ENDPOINTS.NOTIFICATIONS}/${id}/read`, { method: "POST", body: {} });
