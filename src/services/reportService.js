// ===============================
// Reports, weekly digest and security settings (admin only).
// ===============================
import { API_ENDPOINTS } from "../const/const";
import { apiDownload, apiRequest, toQuery } from "./apiClient";

const R = API_ENDPOINTS.REPORTS;

export const complianceReport = () => apiRequest(R.COMPLIANCE);
export const pipelineReport = ({ from, to } = {}) => apiRequest(`${R.PIPELINE}${toQuery({ from, to })}`);
export const renewalsReport = () => apiRequest(R.RENEWALS);

// type: compliance | pipeline | renewals
export const downloadReport = (type, { from, to } = {}) =>
  apiDownload(`${R[type.toUpperCase()]}${toQuery({ from, to, format: "csv" })}`, `afc-${type}-report.csv`);

export const getDigest = () => apiRequest(R.DIGEST);
export const sendDigestNow = () => apiRequest(R.DIGEST_SEND, { method: "POST" });
export const setDigestEnabled = (enabled) => apiRequest(R.DIGEST, { method: "PUT", body: { enabled } });

export const getSecurity = () => apiRequest(R.SECURITY);
export const setSecurityPolicy = (body) => apiRequest(R.SECURITY, { method: "PUT", body });
